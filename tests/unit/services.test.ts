import { readdir } from "node:fs/promises";
import sharp from "sharp";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Actor } from "@/lib/event-policy";
import type { EventInput } from "@/lib/validation";
import { db } from "@/server/db";
import { changeStatus, createEvent, findManagedEvent, updateEvent } from "@/server/events";
import { LoginThrottle } from "@/server/login-throttle";
import { hashPassword, verifyPassword } from "@/server/password";
import { getPublicEvent, listAdminEvents, listPublicEvents } from "@/server/queries";
import { registerForEvent } from "@/server/registrations";
import { storage } from "@/server/storage";

/** The real services against a real SQLite file. */

const NOW = new Date("2030-01-01T00:00Z");
const DAY = 86_400_000;
const later = (days: number) => new Date(NOW.getTime() + days * DAY);

let admin: Actor, member: Actor, other: Actor;
let banner: File, thumbnail: File;

async function image(width: number, height: number, name = "image.png", type = "image/png") {
  const data = await sharp({
    create: { width, height, channels: 3, background: "#ffd02b" },
  }).png().toBuffer();
  return new File([new Uint8Array(data)], name, { type });
}

const input = (change: Partial<EventInput> = {}): EventInput => ({
  title: "Screen printing",
  summary: "Print a two-colour poster.",
  description: "A morning of cutting stencils and pulling prints.",
  type: "workshop",
  city: "Pune",
  venue: "Studio 4",
  timezone: "Asia/Kolkata",
  startsAt: later(10),
  endsAt: later(11),
  capacity: null,
  ...change,
});

const none = { banner: null, thumbnail: null };
const get = (id: string) => db.event.findUniqueOrThrow({ where: { id } });
const files = () => readdir(process.env.UPLOAD_DIR!).catch(() => []);

const create = async (actor: Actor, submit: boolean, change: Partial<EventInput> = {}) => {
  const { id } = await createEvent(actor, input(change), { banner, thumbnail }, { submit }, NOW);
  return get(id);
};
const approved = async (change: Partial<EventInput> = {}) => {
  const event = await create(member, true, change);
  await changeStatus(admin, event.id, event.version, "approve", {}, NOW);
  return get(event.id);
};
const person = (email: string) => ({ name: "Meera Nair", email, phone: "+919800012345" });

beforeAll(async () => {
  const user = async (name: string, role: "admin" | "member") => {
    const row = await db.user.create({
      data: { name, email: `${name}@example.com`, passwordHash: "x", role },
    });
    return { id: row.id, role };
  };
  admin = await user("admin", "admin");
  member = await user("member", "member");
  other = await user("other", "member");
  banner = await image(1000, 500);
  thumbnail = await image(400, 300);
});

beforeEach(async () => {
  await db.registration.deleteMany();
  await db.event.deleteMany();
});

describe("creating", () => {
  it("never lets a member publish directly", async () => {
    expect((await create(member, true)).status).toBe("pending_review");
    expect((await create(member, false)).status).toBe("draft");
    expect((await create(admin, true)).status).toBe("published");
  });

  it("requires both images, and leaves no files behind on failure", async () => {
    const before = await files();
    await expect(createEvent(member, input(), none, { submit: true }, NOW)).rejects.toMatchObject({
      fieldErrors: { banner: expect.any(String), thumbnail: expect.any(String) },
    });
    await expect(
      createEvent(member, input(), { banner, thumbnail: null }, { submit: true }, NOW),
    ).rejects.toMatchObject({ fieldErrors: { thumbnail: expect.any(String) } });
    expect(await files()).toEqual(before);
  });

  it("rejects small, fake and mislabelled images", async () => {
    const small = await image(200, 100);
    const text = new File(["<script>alert(1)</script>"], "x.png", { type: "image/png" });
    const svg = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="1000"/>'],
      "x.png",
      { type: "image/png" },
    );
    for (const bad of [small, text, svg]) {
      await expect(
        createEvent(member, input(), { banner: bad, thumbnail }, { submit: true }, NOW),
      ).rejects.toMatchObject({ code: "invalid", fieldErrors: { banner: expect.any(String) } });
    }
  });

  it("stores images at their final size", async () => {
    const event = await create(admin, true);
    const meta = await sharp((await storage.read(event.bannerKey))!).metadata();
    expect(meta).toMatchObject({ format: "webp", width: 1600, height: 800 });
  });

  it("rejects a start in the past", async () => {
    await expect(create(admin, true, { startsAt: later(-1) })).rejects.toMatchObject({
      fieldErrors: { startsAt: expect.any(String) },
    });
  });

  it("gives equal titles different slugs", async () => {
    const slugs = (await Promise.all([1, 2, 3].map(() => create(admin, true)))).map((e) => e.slug);
    expect(new Set(slugs).size).toBe(3);
    expect(slugs).toContain("screen-printing");
  });

  it("reuses the known spelling of a city", async () => {
    await create(admin, true, { city: "New Delhi" });
    expect((await create(admin, true, { city: "new delhi" })).city).toBe("New Delhi");
    expect((await create(admin, true, { city: "navi mumbai" })).city).toBe("Navi Mumbai");
  });
});

describe("permission checks", () => {
  it("hides other people's events", async () => {
    const event = await create(member, true);
    expect(await findManagedEvent(other, event.id)).toBeNull();
    await expect(
      updateEvent(other, event.id, event.version, input({ title: "Hijacked" }), none, { submit: false }, NOW),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(changeStatus(other, event.id, event.version, "withdraw", {}, NOW)).rejects.toMatchObject({
      code: "not_found",
    });
    expect((await get(event.id)).title).toBe("Screen printing");
  });

  it("stops members approving, publishing or rejecting", async () => {
    const event = await create(member, true);
    for (const action of ["approve", "publish", "reject"] as const) {
      await expect(
        changeStatus(member, event.id, event.version, action, { reason: "Because I say so" }, NOW),
      ).rejects.toMatchObject({ code: "forbidden" });
    }
    expect((await get(event.id)).status).toBe("pending_review");
  });

  it("keeps member drafts out of the admin panel", async () => {
    const draft = await create(member, false);
    expect(await findManagedEvent(admin, draft.id)).toBeNull();
    expect((await listAdminEvents(null, 1)).total).toBe(0);
  });
});

describe("review", () => {
  it("makes an event public only on approval", async () => {
    const event = await create(member, true);
    expect(await getPublicEvent(event.slug)).toBeNull();
    await changeStatus(admin, event.id, event.version, "approve", {}, NOW);
    expect(await getPublicEvent(event.slug)).not.toBeNull();
  });

  it("rejects with a reason, then allows a resubmission", async () => {
    const event = await create(member, true);
    await expect(changeStatus(admin, event.id, 1, "reject", {}, NOW)).rejects.toMatchObject({ code: "invalid" });
    await changeStatus(admin, event.id, 1, "reject", { reason: "Add the address." }, NOW);
    expect(await get(event.id)).toMatchObject({ status: "rejected", rejectionReason: "Add the address." });

    await updateEvent(member, event.id, 2, input({ venue: "12 Main Road" }), none, { submit: true }, NOW);
    await changeStatus(admin, event.id, 3, "approve", {}, NOW);
    expect(await get(event.id)).toMatchObject({ status: "published", rejectionReason: null });
  });

  it("refuses to approve content the admin has not seen", async () => {
    const event = await create(member, true);
    await updateEvent(member, event.id, 1, input({ title: "Something else" }), none, { submit: true }, NOW);
    await expect(changeStatus(admin, event.id, 1, "approve", {}, NOW)).rejects.toMatchObject({ code: "conflict" });
    expect((await get(event.id)).status).toBe("pending_review");
  });

  it("refuses to approve an event that would already have started", async () => {
    const event = await create(member, true);
    await expect(changeStatus(admin, event.id, 1, "approve", {}, later(10))).rejects.toMatchObject({ code: "invalid" });
  });
});

describe("editing", () => {
  it("takes an approved member event offline until it is approved again", async () => {
    const event = await approved();
    await registerForEvent(event.slug, person("a@example.com"), NOW);
    await updateEvent(member, event.id, event.version, input({ title: "New title" }), none, { submit: false }, NOW);
    const after = await get(event.id);
    expect(after).toMatchObject({ status: "pending_review", slug: event.slug, registeredCount: 1 });
    expect(await getPublicEvent(event.slug)).toBeNull();
  });

  it("leaves it online when nothing changed", async () => {
    const event = await approved();
    await updateEvent(member, event.id, event.version, input(), none, { submit: false }, NOW);
    expect((await get(event.id)).status).toBe("published");
  });

  it("keeps it online when an admin edits it", async () => {
    const event = await approved();
    await updateEvent(admin, event.id, event.version, input({ title: "Fixed typo" }), none, { submit: false }, NOW);
    expect(await get(event.id)).toMatchObject({ status: "published", title: "Fixed typo", slug: event.slug });
  });

  it("locks a member's public event once it starts, but not for admins", async () => {
    const event = await approved();
    const edit = (actor: Actor) =>
      updateEvent(actor, event.id, event.version, input({ summary: "A corrected summary." }), none, { submit: false }, later(20));
    await expect(edit(member)).rejects.toMatchObject({ code: "forbidden" });
    await expect(edit(admin)).resolves.toMatchObject({ status: "published" });
  });

  it("rejects a save based on an old version", async () => {
    const event = await create(admin, false);
    const edit = (title: string) =>
      updateEvent(admin, event.id, 1, input({ title }), none, { submit: false }, NOW);
    await edit("First save");
    await expect(edit("Second save")).rejects.toMatchObject({ code: "conflict" });
    expect((await get(event.id)).title).toBe("First save");
  });

  it("does not let capacity drop below the registrations", async () => {
    const event = await create(admin, true, { capacity: 5 });
    await registerForEvent(event.slug, person("a@example.com"), NOW);
    await registerForEvent(event.slug, person("b@example.com"), NOW);
    await expect(
      updateEvent(admin, event.id, 1, input({ capacity: 1 }), none, { submit: false }, NOW),
    ).rejects.toMatchObject({ fieldErrors: { capacity: expect.any(String) } });
    await updateEvent(admin, event.id, 1, input({ capacity: 2 }), none, { submit: false }, NOW);
  });

  it("removes a replaced image", async () => {
    const event = await create(admin, true);
    await updateEvent(admin, event.id, 1, input(), { banner, thumbnail: null }, { submit: false }, NOW);
    const after = await get(event.id);
    expect(after.thumbnailKey).toBe(event.thumbnailKey);
    expect(await storage.read(event.bannerKey)).toBeNull();
    expect(await storage.read(after.bannerKey)).not.toBeNull();
  });
});

describe("registering", () => {
  it("allows one registration per email and event", async () => {
    const [a, b] = [await create(admin, true), await create(admin, true)];
    await registerForEvent(a.slug, person("a@example.com"), NOW);
    await expect(registerForEvent(a.slug, person("a@example.com"), NOW)).rejects.toMatchObject({ code: "duplicate" });
    await registerForEvent(b.slug, person("a@example.com"), NOW);
    expect((await get(a.id)).registeredCount).toBe(1);
  });

  it("refuses events that are unpublished, unknown, started or ended", async () => {
    const event = await create(admin, true);
    const pending = await create(member, true);
    const attempt = (slug: string, now: Date) => registerForEvent(slug, person("a@example.com"), now);
    await expect(attempt(pending.slug, NOW)).rejects.toMatchObject({ code: "not_found" });
    await expect(attempt("nope", NOW)).rejects.toMatchObject({ code: "not_found" });
    await expect(attempt(event.slug, later(10))).rejects.toMatchObject({ code: "closed" });
    await expect(attempt(event.slug, later(30))).rejects.toMatchObject({ code: "closed" });
    expect(await db.registration.count()).toBe(0);
  });

  it("never sells more seats than there are, even all at once", async () => {
    const event = await create(admin, true, { capacity: 3 });
    const results = await Promise.allSettled(
      Array.from({ length: 12 }, (_, i) => registerForEvent(event.slug, person(`p${i}@example.com`), NOW)),
    );
    const failures = results.flatMap((r) => (r.status === "rejected" ? [r.reason.code] : []));
    expect(failures).toEqual(Array(9).fill("full"));
    expect(await db.registration.count()).toBe(3);
    expect((await get(event.id)).registeredCount).toBe(3);
  });

  it("counts a double click once", async () => {
    const event = await create(admin, true, { capacity: 3 });
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => registerForEvent(event.slug, person("a@example.com"), NOW)),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await get(event.id)).registeredCount).toBe(1);
  });
});

describe("the public list", () => {
  const filters = { when: "upcoming", city: null, type: null, page: 1 } as const;

  it("splits by end time and combines filters", async () => {
    await create(admin, true, { title: "Short one", startsAt: later(1), endsAt: later(2) });
    await create(admin, true, { title: "Long one", startsAt: later(1), endsAt: later(9), type: "bootcamp" });
    await create(admin, true, { title: "Elsewhere", type: "bootcamp", city: "Delhi" });
    await create(admin, false, { title: "Hidden draft" });
    const titles = async (change: object, now = later(5)) =>
      (await listPublicEvents({ ...filters, ...change }, now)).events.map((e) => e.title);

    expect(await titles({})).toEqual(["Long one", "Elsewhere"]);
    expect(await titles({ when: "past" })).toEqual(["Short one"]);
    expect(await titles({ type: "bootcamp", city: "Pune" })).toEqual(["Long one"]);
    expect(await titles({ city: "Nowhere" })).toEqual([]);
  });

  it("clamps a page past the end", async () => {
    await create(admin, true);
    const result = await listPublicEvents({ ...filters, page: 99 }, NOW);
    expect(result).toMatchObject({ page: 1, pages: 1, total: 1 });
    expect(result.events).toHaveLength(1);
  });
});

describe("sign-in", () => {
  it("verifies passwords", async () => {
    const hash = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
    expect(await verifyPassword("anything", undefined)).toBe(false);
  });

  it("blocks an email after ten failures, for fifteen minutes", () => {
    const throttle = new LoginThrottle();
    for (let i = 0; i < 9; i++) throttle.recordFailure("a@example.com", 0);
    expect(throttle.isBlocked("a@example.com", 0)).toBe(false);
    throttle.recordFailure("a@example.com", 0);
    expect(throttle.isBlocked("a@example.com", 1000)).toBe(true);
    expect(throttle.isBlocked("b@example.com", 1000)).toBe(false);
    expect(throttle.isBlocked("a@example.com", 15 * 60_000)).toBe(false);
  });
});

it("refuses storage keys that could name another file", async () => {
  expect(await storage.read("../../.env")).toBeNull();
  expect(await storage.read("..%2f..%2f.env")).toBeNull();
});
