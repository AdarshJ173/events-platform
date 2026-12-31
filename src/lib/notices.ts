/** Messages shown once after a redirect, named by a code in the URL. */
const NOTICES = {
  saved: "Changes saved.",
  submitted: "Sent for review. It goes public once an admin approves it.",
  withdrawn: "Withdrawn from review and saved as a draft.",
  published: "Saved. This event is public.",
  unpublished: "Unpublished. The public page now returns a 404.",
  approved: "Approved. This event is public.",
  rejected: "Rejected. The member can see your reason and resubmit.",
} as const;

export type NoticeCode = keyof typeof NOTICES;

export function noticeText(code: unknown): string | null {
  return typeof code === "string" && Object.hasOwn(NOTICES, code)
    ? NOTICES[code as NoticeCode]
    : null;
}
