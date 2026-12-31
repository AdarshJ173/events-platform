import Link from "next/link";
import {
  canEdit,
  nextStatus,
  type Actor,
  type EventAction,
} from "@/lib/event-policy";
import { parsePage } from "@/lib/filters";
import { noticeText } from "@/lib/notices";
import { formatTimestamp } from "@/lib/time";
import { policyView, type ManagedEvent } from "@/server/events";
import { listRegistrations } from "@/server/queries";
import { EventFacts } from "./event-facts";
import { EventImage } from "./event-image";
import { StatusLabel } from "./event-table";
import { Notice } from "./fields";
import { Pagination } from "./pagination";
import { StatusActions } from "./status-actions";

const ACTIONS: EventAction[] = [
  "approve",
  "publish",
  "submit",
  "reject",
  "withdraw",
  "unpublish",
];

function statusNote(event: ManagedEvent, isAdmin: boolean): string {
  switch (event.status) {
    case "draft":
      return isAdmin
        ? "Only admins can see this."
        : "Only you can see this. Submit it when it is ready.";
    case "pending_review":
      return isAdmin
        ? "Waiting for your decision. Not public yet."
        : "An admin is reviewing this. It is not public yet.";
    case "published":
      return "This event is public.";
    case "rejected":
      return isAdmin
        ? "Not public. The member can edit and resubmit."
        : "Not public. Edit the event and submit it again.";
  }
}

/** One event as its owner or an admin sees it. The page has already checked access. */
export async function ManageEvent({
  event,
  actor,
  searchParams,
}: {
  event: ManagedEvent;
  actor: Actor;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const isAdmin = actor.role === "admin";
  const home = isAdmin ? "/admin" : "/dashboard";
  const path = `${home}/events/${event.id}`;
  const view = policyView(event);
  const actions = ACTIONS.filter((action) => nextStatus(action, actor, view));
  const notice = noticeText(searchParams.notice);
  const registrations = await listRegistrations(
    event.id,
    parsePage(searchParams.page),
  );
  const editable = canEdit(actor, view, new Date());

  return (
    <div className="shell space-y-8 pt-6 pb-20">
      <Link href={home} className="link block w-fit">
        {isAdmin ? "All events" : "My events"}
      </Link>
      {notice && <Notice>{notice}</Notice>}
      <div>
        <StatusLabel status={event.status} />
        <h1 className="display mt-3 text-3xl break-words sm:text-5xl">
          {event.title}
        </h1>
        <p className="mt-3 max-w-3xl text-lg">{event.summary}</p>
      </div>

      <div className="grid items-start gap-10 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-8">
          {event.rejectionReason && event.status !== "published" && (
            <div className="border-l-4 border-alert pl-4">
              <h2 className="font-bold">
                {event.status === "rejected"
                  ? "Why it was rejected"
                  : "Feedback from the last review"}
              </h2>
              <p className="mt-1 break-words whitespace-pre-line">
                {event.rejectionReason}
              </p>
            </div>
          )}
          <EventFacts event={event} />
          <div className="max-w-[68ch] leading-relaxed break-words whitespace-pre-line">
            {event.description}
          </div>
          <div className="grid gap-6 sm:grid-cols-[2fr_1fr]">
            <figure>
              <EventImage
                kind="banner"
                imageKey={event.bannerKey}
                alt="Banner"
                className="h-auto w-full"
              />
              <figcaption className="mt-1 text-sm text-soft">Banner</figcaption>
            </figure>
            <figure>
              <EventImage
                kind="thumbnail"
                imageKey={event.thumbnailKey}
                alt="Thumbnail"
                className="h-auto w-full"
              />
              <figcaption className="mt-1 text-sm text-soft">
                Thumbnail
              </figcaption>
            </figure>
          </div>
        </div>

        <aside
          aria-label="Status and actions"
          className="space-y-4 border-2 border-ink p-5 max-lg:order-first"
        >
          <p>{statusNote(event, isAdmin)}</p>
          {event.status === "published" && (
            <p>
              <Link href={`/events/${event.slug}`} className="link">
                View public page
              </Link>
            </p>
          )}
          {isAdmin && event.owner.role === "member" && (
            <p className="break-words">
              Submitted by {event.owner.name}, {event.owner.email}
              {event.submittedAt &&
                `, on ${formatTimestamp(event.submittedAt)}`}
            </p>
          )}
          <StatusActions
            // A new version means new forms, without old error messages.
            key={event.version}
            id={event.id}
            version={event.version}
            actions={actions}
            takedown={event.status === "published"}
          />
          {editable ? (
            <Link href={`${path}/edit`} className="btn btn-plain w-full">
              Edit
            </Link>
          ) : (
            <p className="text-sm text-soft">
              This event has started, so it can no longer be edited.
            </p>
          )}
        </aside>
      </div>

      <section aria-labelledby="registrations">
        <h2 id="registrations" className="text-2xl font-bold">
          Registrations ({registrations.total}
          {event.capacity !== null && ` of ${event.capacity}`})
        </h2>
        {registrations.total === 0 ? (
          <p className="mt-2 text-soft">Nobody has registered yet.</p>
        ) : (
          <>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[40rem] border-t-4 border-ink text-left">
                <thead>
                  <tr className="border-b border-ink text-sm text-soft">
                    {["Name", "Email", "Phone", "Registered"].map((heading) => (
                      <th key={heading} scope="col" className="py-2 pr-4 font-medium">
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {registrations.rows.map((row) => (
                    <tr key={row.id} className="border-b border-rule">
                      <td className="py-2.5 pr-4 font-semibold">{row.name}</td>
                      <td className="py-2.5 pr-4">{row.email}</td>
                      <td className="py-2.5 pr-4">{row.phone}</td>
                      <td className="py-2.5">
                        {formatTimestamp(row.createdAt, event.timezone)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={registrations.page}
              pages={registrations.pages}
              hrefFor={(page) => `${path}?page=${page}`}
            />
          </>
        )}
      </section>
    </div>
  );
}
