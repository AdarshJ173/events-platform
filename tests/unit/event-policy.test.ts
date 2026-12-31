import { describe, expect, it } from "vitest";
import {
  canEdit,
  canManage,
  EVENT_STATUSES,
  nextStatus,
  statusAfterEdit,
  type Actor,
  type EventAction,
  type EventStatus,
  type PolicyEvent,
} from "@/lib/event-policy";

const admin: Actor = { id: "admin", role: "admin" };
const owner: Actor = { id: "owner", role: "member" };
const stranger: Actor = { id: "stranger", role: "member" };
const now = new Date("2027-01-01T00:00Z");
const future = new Date("2027-02-01T00:00Z");
const past = new Date("2026-12-01T00:00Z");

const memberEvent = (status: EventStatus, startsAt = future): PolicyEvent => ({
  ownerId: owner.id, ownerRole: "member", status, startsAt,
});
const adminEvent = (status: EventStatus): PolicyEvent => ({
  ownerId: admin.id, ownerRole: "admin", status, startsAt: future,
});

const ACTIONS: EventAction[] = ["submit", "withdraw", "publish", "unpublish", "approve", "reject"];

/** Every allowed move for one actor, so anything unexpected shows up as well. */
const moves = (actor: Actor | null, make: (status: EventStatus) => PolicyEvent) =>
  EVENT_STATUSES.flatMap((status) =>
    ACTIONS.flatMap((action) => {
      const next = nextStatus(action, actor, make(status));
      return next ? [`${status} -${action}-> ${next}`] : [];
    }),
  );

describe("status transitions", () => {
  it("lets a member submit and withdraw, never publish", () => {
    expect(moves(owner, memberEvent)).toEqual([
      "draft -submit-> pending_review",
      "pending_review -withdraw-> draft",
      "rejected -submit-> pending_review",
    ]);
  });

  it("lets an admin decide on member events, but not touch their drafts", () => {
    expect(moves(admin, memberEvent)).toEqual([
      "pending_review -approve-> published",
      "pending_review -reject-> rejected",
      "published -reject-> rejected",
      "rejected -approve-> published",
    ]);
  });

  it("lets an admin publish and unpublish admin events", () => {
    expect(moves(admin, adminEvent)).toEqual([
      "draft -publish-> published",
      "published -unpublish-> draft",
    ]);
  });

  it("gives strangers and visitors nothing", () => {
    for (const actor of [stranger, null]) {
      expect(moves(actor, memberEvent)).toEqual([]);
      expect(moves(actor, adminEvent)).toEqual([]);
    }
  });
});

describe("access", () => {
  it("limits members to their own events", () => {
    for (const status of EVENT_STATUSES) {
      expect(canManage(owner, memberEvent(status))).toBe(true);
      expect(canManage(stranger, memberEvent(status))).toBe(false);
      expect(canManage(stranger, adminEvent(status))).toBe(false);
      expect(canManage(null, memberEvent(status))).toBe(false);
    }
  });

  it("hides member drafts from admins until submitted", () => {
    expect(canManage(admin, memberEvent("draft"))).toBe(false);
    expect(canManage(admin, memberEvent("pending_review"))).toBe(true);
  });

  it("stops a member editing a public event that has started", () => {
    expect(canEdit(owner, memberEvent("published", past), now)).toBe(false);
    expect(canEdit(owner, memberEvent("published", future), now)).toBe(true);
    expect(canEdit(owner, memberEvent("draft", past), now)).toBe(true);
    expect(canEdit(admin, memberEvent("published", past), now)).toBe(true);
  });
});

describe("status after an edit", () => {
  it("sends a member's published event back to review", () => {
    expect(statusAfterEdit(owner, "published", false)).toBe("pending_review");
    expect(statusAfterEdit(owner, "published", true)).toBe("pending_review");
  });

  it("only publishes directly for admins", () => {
    expect(statusAfterEdit(owner, "draft", true)).toBe("pending_review");
    expect(statusAfterEdit(owner, "draft", false)).toBe("draft");
    expect(statusAfterEdit(admin, "draft", true)).toBe("published");
  });

  it("keeps the status when an admin edits someone's event", () => {
    for (const status of ["pending_review", "published", "rejected"] as const) {
      expect(statusAfterEdit(admin, status, true)).toBe(status);
    }
  });
});
