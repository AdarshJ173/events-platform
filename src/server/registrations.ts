import "server-only";
import type { RegistrationInput } from "@/lib/validation";
import { db, isUniqueViolation } from "./db";
import { AppError } from "./errors";

/**
 * Takes a seat and records the registration in one transaction. The seat is
 * claimed by a single conditional update, so two people cannot both get the
 * last one; a duplicate email rolls the claim back.
 */
export async function registerForEvent(
  slug: string,
  input: RegistrationInput,
  now = new Date(),
): Promise<void> {
  const event = await db.event.findUnique({
    where: { slug },
    select: { id: true, status: true, startsAt: true },
  });
  if (!event || event.status !== "published") {
    throw new AppError("not_found", "This event is no longer available.");
  }
  if (event.startsAt <= now) {
    throw new AppError("closed", "Registration has closed for this event.");
  }

  const duplicate = () =>
    new AppError("duplicate", "You are already registered.", {
      email: "This email is already registered for this event.",
    });

  // Checked first so that someone already in a full event is told so.
  const existing = await db.registration.findUnique({
    where: { eventId_email: { eventId: event.id, email: input.email } },
    select: { id: true },
  });
  if (existing) throw duplicate();

  try {
    await db.$transaction(async (tx) => {
      const claimed = await tx.event.updateMany({
        where: {
          id: event.id,
          status: "published",
          startsAt: { gt: now },
          OR: [
            { capacity: null },
            { registeredCount: { lt: tx.event.fields.capacity } },
          ],
        },
        data: { registeredCount: { increment: 1 } },
      });
      if (claimed.count === 0) {
        throw new AppError("full", "This event is full.");
      }
      await tx.registration.create({ data: { ...input, eventId: event.id } });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw duplicate();
    throw error;
  }
}
