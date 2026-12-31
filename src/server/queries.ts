import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { EventStatus } from "@/lib/event-policy";
import type { EventFilters, When } from "@/lib/filters";
import { db } from "./db";

export const PUBLIC_PAGE_SIZE = 8;
export const ADMIN_PAGE_SIZE = 15;
export const REGISTRATIONS_PAGE_SIZE = 50;

const publicWhere = (when: When, now: Date): Prisma.EventWhereInput => ({
  status: "published",
  endsAt: when === "past" ? { lte: now } : { gt: now },
});

const cardFields = {
  slug: true,
  title: true,
  summary: true,
  type: true,
  city: true,
  venue: true,
  startsAt: true,
  endsAt: true,
  timezone: true,
  capacity: true,
  registeredCount: true,
  thumbnailKey: true,
} satisfies Prisma.EventSelect;

export type EventCard = Prisma.EventGetPayload<{ select: typeof cardFields }>;

function paginate(total: number, requested: number, size: number) {
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(requested, pages);
  return { page, pages, skip: (page - 1) * size, take: size };
}

export async function listPublicEvents(filters: EventFilters, now = new Date()) {
  const base = publicWhere(filters.when, now);
  const where: Prisma.EventWhereInput = {
    ...base,
    ...(filters.type && { type: filters.type }),
    ...(filters.city && { city: filters.city }),
  };
  const [total, cities, upcoming, past] = await Promise.all([
    db.event.count({ where }),
    db.event.findMany({
      where: base,
      distinct: ["city"],
      select: { city: true },
      orderBy: { city: "asc" },
    }),
    db.event.count({ where: publicWhere("upcoming", now) }),
    db.event.count({ where: publicWhere("past", now) }),
  ]);
  const { page, pages, skip, take } = paginate(
    total,
    filters.page,
    PUBLIC_PAGE_SIZE,
  );
  const events = await db.event.findMany({
    where,
    select: cardFields,
    orderBy:
      filters.when === "past"
        ? [{ endsAt: "desc" }, { id: "asc" }]
        : [{ startsAt: "asc" }, { id: "asc" }],
    skip,
    take,
  });
  return {
    events,
    total,
    page,
    pages,
    cities: cities.map((row) => row.city),
    counts: { upcoming, past },
  };
}

export async function getPublicEvent(slug: string) {
  return db.event.findFirst({
    where: { slug, status: "published" },
    select: {
      ...cardFields,
      description: true,
      bannerKey: true,
      owner: { select: { name: true } },
    },
  });
}

export async function listOwnEvents(ownerId: string, requestedPage: number) {
  const where = { ownerId };
  const total = await db.event.count({ where });
  const { page, pages, skip, take } = paginate(
    total,
    requestedPage,
    ADMIN_PAGE_SIZE,
  );
  const events = await db.event.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip,
    take,
  });
  return { events, total, page, pages };
}

/** What admins may see: everything but drafts members have not submitted. */
const adminVisible: Prisma.EventWhereInput = {
  NOT: { status: "draft", owner: { role: "member" } },
};

export async function listAdminEvents(
  status: EventStatus | null,
  requestedPage: number,
) {
  const where: Prisma.EventWhereInput = {
    ...adminVisible,
    ...(status && { status }),
  };
  const [total, grouped] = await Promise.all([
    db.event.count({ where }),
    db.event.groupBy({ by: ["status"], where: adminVisible, _count: true }),
  ]);
  const { page, pages, skip, take } = paginate(
    total,
    requestedPage,
    ADMIN_PAGE_SIZE,
  );
  const events = await db.event.findMany({
    where,
    include: { owner: { select: { name: true, role: true } } },
    orderBy:
      status === "pending_review"
        ? [{ submittedAt: "asc" }, { id: "asc" }]
        : [{ createdAt: "desc" }, { id: "asc" }],
    skip,
    take,
  });
  const counts: Record<EventStatus, number> = {
    draft: 0,
    pending_review: 0,
    published: 0,
    rejected: 0,
  };
  for (const row of grouped) counts[row.status] = row._count;
  return { events, total, page, pages, counts };
}

/** Callers must have checked access to the event first. */
export async function listRegistrations(eventId: string, requestedPage: number) {
  const where = { eventId };
  const total = await db.registration.count({ where });
  const { page, pages, skip, take } = paginate(
    total,
    requestedPage,
    REGISTRATIONS_PAGE_SIZE,
  );
  const rows = await db.registration.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip,
    take,
  });
  return { rows, total, page, pages };
}

export async function listKnownCities(): Promise<string[]> {
  const rows = await db.event.findMany({
    where: { status: "published" },
    distinct: ["city"],
    select: { city: true },
    orderBy: { city: "asc" },
  });
  return rows.map((row) => row.city);
}

export async function findImageOwner(key: string) {
  return db.event.findFirst({
    where: { OR: [{ bannerKey: key }, { thumbnailKey: key }] },
    include: {
      owner: { select: { id: true, name: true, email: true, role: true } },
    },
  });
}
