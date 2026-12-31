import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import {
  canEdit,
  canManage,
  nextStatus,
  statusAfterEdit,
  type Actor,
  type EventAction,
  type EventStatus,
} from "@/lib/event-policy";
import { slugify } from "@/lib/slug";
import type { EventInput } from "@/lib/validation";
import { db, isUniqueViolation } from "./db";
import { AppError } from "./errors";
import { removeImages, saveImages, type ImageUploads } from "./images";

/**
 * Every change to an event goes through this file. Each function takes the
 * acting user and checks permission itself, so no caller can forget to.
 */

const withOwner = {
  owner: { select: { id: true, name: true, email: true, role: true } },
} satisfies Prisma.EventInclude;

export type ManagedEvent = Prisma.EventGetPayload<{ include: typeof withOwner }>;

export const policyView = (event: ManagedEvent) => ({
  ownerId: event.ownerId,
  ownerRole: event.owner.role,
  status: event.status,
  startsAt: event.startsAt,
});

const notFoundError = () => new AppError("not_found", "Event not found.");
const conflictError = () =>
  new AppError(
    "conflict",
    "This event changed after you opened it. Reload the page to see the latest version.",
  );

/** Null both for missing events and for those the actor may not see. */
export async function findManagedEvent(
  actor: Actor,
  id: string,
): Promise<ManagedEvent | null> {
  const event = await db.event.findUnique({ where: { id }, include: withOwner });
  return event && canManage(actor, policyView(event)) ? event : null;
}

/** Reuses the spelling already on record, so "pune" and "Pune" stay one filter. */
async function canonicalCity(city: string): Promise<string> {
  const rows = await db.event.findMany({
    distinct: ["city"],
    select: { city: true },
  });
  const match = rows.find(
    (row) => row.city.toLowerCase() === city.toLowerCase(),
  );
  return (
    match?.city ??
    city.replace(/(^|[\s-])(\p{Ll})/gu, (_, gap, letter) => gap + letter.toUpperCase())
  );
}

/** Runs a write with the plain slug, then with -2, -3… while it is taken. */
async function withFreeSlug<T>(
  title: string,
  write: (slug: string) => Promise<T>,
): Promise<T> {
  const base = slugify(title);
  for (let attempt = 1; attempt <= 50; attempt++) {
    const slug = attempt === 1 ? base : `${base}-${attempt}`;
    const taken = await db.event.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (taken) continue;
    try {
      return await write(slug);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  return write(`${base}-${crypto.randomUUID().slice(0, 8)}`);
}

const pastStartError = () =>
  new AppError("invalid", "Check the highlighted fields.", {
    startsAt: "The start must be in the future.",
  });

export async function createEvent(
  actor: Actor,
  input: EventInput,
  uploads: ImageUploads,
  options: { submit: boolean },
  now = new Date(),
): Promise<{ id: string; status: EventStatus }> {
  if (input.startsAt <= now) throw pastStartError();

  const status = statusAfterEdit(actor, "draft", options.submit);
  const city = await canonicalCity(input.city);
  const images = await saveImages(uploads, true);
  try {
    return await withFreeSlug(input.title, (slug) =>
      db.event.create({
        data: {
          ...input,
          city,
          slug,
          status,
          bannerKey: images.bannerKey!,
          thumbnailKey: images.thumbnailKey!,
          ownerId: actor.id,
          submittedAt: status === "pending_review" ? now : null,
          publishedAt: status === "published" ? now : null,
        },
        select: { id: true, status: true },
      }),
    );
  } catch (error) {
    await removeImages([images.bannerKey, images.thumbnailKey]);
    throw error;
  }
}

function hasChanges(event: ManagedEvent, input: EventInput): boolean {
  return (Object.keys(input) as (keyof EventInput)[]).some((key) => {
    const before = event[key];
    const after = input[key];
    return before instanceof Date && after instanceof Date
      ? before.getTime() !== after.getTime()
      : before !== after;
  });
}

export async function updateEvent(
  actor: Actor,
  id: string,
  version: number,
  rawInput: EventInput,
  uploads: ImageUploads,
  options: { submit: boolean },
  now = new Date(),
): Promise<{ id: string; status: EventStatus }> {
  const event = await findManagedEvent(actor, id);
  if (!event) throw notFoundError();
  if (!canEdit(actor, policyView(event), now)) {
    throw new AppError(
      "forbidden",
      "This event has started, so it can no longer be edited.",
    );
  }
  if (event.version !== version) throw conflictError();

  const input = { ...rawInput, city: await canonicalCity(rawInput.city) };
  const status = statusAfterEdit(actor, event.status, options.submit);

  // An unchanged start may be in the past, so an admin can still fix a typo later.
  const startMoved = input.startsAt.getTime() !== event.startsAt.getTime();
  const goesForward = status !== event.status && status !== "draft";
  if (
    input.startsAt <= now &&
    (startMoved || (goesForward && !event.publishedAt))
  ) {
    throw pastStartError();
  }
  if (input.capacity !== null && input.capacity < event.registeredCount) {
    throw new AppError("invalid", "Check the highlighted fields.", {
      capacity: `${event.registeredCount} people have already registered. Capacity cannot be lower.`,
    });
  }

  // Saving a live event without changing it must not send it back to review.
  if (
    event.status === "published" &&
    !uploads.banner &&
    !uploads.thumbnail &&
    !hasChanges(event, input)
  ) {
    return { id, status: event.status };
  }

  const images = await saveImages(uploads, false);
  const write = (slug: string) =>
    db.event.updateMany({
      where: {
        id,
        version,
        // Someone may have registered since the check above.
        ...(input.capacity !== null && {
          registeredCount: { lte: input.capacity },
        }),
      },
      data: {
        ...input,
        ...images,
        slug,
        status,
        version: { increment: 1 },
        ...(status === "pending_review" &&
          event.status !== "pending_review" && { submittedAt: now }),
        ...(status === "published" && {
          publishedAt: event.publishedAt ?? now,
        }),
      },
    });

  try {
    // Links to an event that has been public must keep working.
    const keepSlug = event.publishedAt || input.title === event.title;
    const { count } = keepSlug
      ? await write(event.slug)
      : await withFreeSlug(input.title, write);
    if (count === 0) throw conflictError();
  } catch (error) {
    await removeImages([images.bannerKey, images.thumbnailKey]);
    throw error;
  }

  await removeImages([
    images.bannerKey && event.bannerKey,
    images.thumbnailKey && event.thumbnailKey,
  ]);
  return { id, status };
}

export async function changeStatus(
  actor: Actor,
  id: string,
  version: number,
  action: EventAction,
  options: { reason?: string } = {},
  now = new Date(),
): Promise<EventStatus> {
  const event = await findManagedEvent(actor, id);
  if (!event) throw notFoundError();
  // Compared first: the actor must act on the content they were looking at.
  if (event.version !== version) throw conflictError();

  const status = nextStatus(action, actor, policyView(event));
  if (!status) {
    throw new AppError(
      "forbidden",
      "That is not possible for this event in its current status.",
    );
  }

  const goesForward = status === "published" || status === "pending_review";
  if (goesForward && !event.publishedAt && event.startsAt <= now) {
    throw new AppError(
      "invalid",
      action === "approve"
        ? "The start time has passed. Reject the event so the member can choose a new date."
        : "The start time has passed. Edit the event and choose a new date first.",
    );
  }
  if (action === "reject" && !options.reason) {
    throw new AppError("invalid", "Say what needs to change.", {
      reason: "Say what needs to change.",
    });
  }

  const { count } = await db.event.updateMany({
    where: { id, version, status: event.status },
    data: {
      status,
      version: { increment: 1 },
      ...(action === "reject" && { rejectionReason: options.reason }),
      ...(status === "pending_review" && { submittedAt: now }),
      ...(status === "published" && {
        rejectionReason: null,
        publishedAt: event.publishedAt ?? now,
      }),
    },
  });
  if (count === 0) throw conflictError();
  return status;
}
