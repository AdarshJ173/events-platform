/**
 * Who may do what to an event, and how its status moves.
 * Pure functions: the server enforces them, the UI only asks them what to show.
 *
 *   draft ──submit──▶ pending_review ──approve──▶ published
 *     ▲ ◀──withdraw──      │                         │
 *     │                  reject                 reject (takedown)
 *     └──────edit────── rejected ◀──────────────────┘
 *
 * Admins publish and unpublish their own events directly.
 */

export type Role = "admin" | "member";
export type EventStatus = "draft" | "pending_review" | "published" | "rejected";

export const EVENT_STATUSES: EventStatus[] = [
  "draft",
  "pending_review",
  "published",
  "rejected",
];

export const STATUS_LABELS: Record<EventStatus, string> = {
  draft: "Draft",
  pending_review: "In review",
  published: "Published",
  rejected: "Rejected",
};

export type Actor = { id: string; role: Role };
export type PolicyEvent = {
  ownerId: string;
  ownerRole: Role;
  status: EventStatus;
  startsAt: Date;
};

export type EventAction =
  | "submit"
  | "withdraw"
  | "publish"
  | "unpublish"
  | "approve"
  | "reject";

const isOwner = (actor: Actor, event: PolicyEvent) =>
  actor.id === event.ownerId;

/** Members manage their own events. Admins manage all but members' private drafts. */
export function canManage(actor: Actor | null, event: PolicyEvent): boolean {
  if (!actor) return false;
  if (isOwner(actor, event)) return true;
  if (actor.role !== "admin") return false;
  return !(event.ownerRole === "member" && event.status === "draft");
}

export function canEdit(
  actor: Actor | null,
  event: PolicyEvent,
  now: Date,
): boolean {
  if (!actor || !canManage(actor, event)) return false;
  if (actor.role === "admin") return true;
  // Editing takes an event offline for review; that must not erase one that has begun.
  return !(event.status === "published" && event.startsAt <= now);
}

/** The status an action leads to, or null when it is not allowed. */
export function nextStatus(
  action: EventAction,
  actor: Actor | null,
  event: PolicyEvent,
): EventStatus | null {
  if (!actor || !canManage(actor, event)) return null;
  const { status } = event;
  const memberOwned = event.ownerRole === "member";

  switch (action) {
    case "submit":
      return actor.role === "member" &&
        (status === "draft" || status === "rejected")
        ? "pending_review"
        : null;
    case "withdraw":
      return actor.role === "member" && status === "pending_review"
        ? "draft"
        : null;
    case "publish":
      return actor.role === "admin" && !memberOwned && status === "draft"
        ? "published"
        : null;
    case "unpublish":
      return actor.role === "admin" && !memberOwned && status === "published"
        ? "draft"
        : null;
    case "approve":
      return actor.role === "admin" &&
        memberOwned &&
        (status === "pending_review" || status === "rejected")
        ? "published"
        : null;
    case "reject":
      return actor.role === "admin" &&
        memberOwned &&
        (status === "pending_review" || status === "published")
        ? "rejected"
        : null;
  }
}

/** The status an event has after its content was edited. */
export function statusAfterEdit(
  actor: Actor,
  status: EventStatus,
  submit: boolean,
): EventStatus {
  if (actor.role === "admin") {
    return submit && status === "draft" ? "published" : status;
  }
  if (status === "published" || status === "pending_review") {
    return "pending_review";
  }
  return submit ? "pending_review" : "draft";
}
