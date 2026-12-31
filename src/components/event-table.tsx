import Link from "next/link";
import {
  STATUS_LABELS,
  type EventStatus,
} from "@/lib/event-policy";
import { eventPhase, formatDate, formatTime } from "@/lib/time";
import { EVENT_TYPE_LABELS, type EventTypeValue } from "@/lib/validation";
import { EventImage } from "./event-image";

export function StatusLabel({ status }: { status: EventStatus }) {
  const styles: Record<EventStatus, string> = {
    draft: "border-ink",
    pending_review: "border-ink bg-sheet",
    published: "border-ink bg-ink text-white",
    rejected: "border-alert text-alert",
  };
  return (
    <span
      className={`inline-block border-2 px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${styles[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

type Row = {
  id: string;
  title: string;
  type: EventTypeValue;
  city: string;
  startsAt: Date;
  endsAt: Date;
  timezone: string;
  status: EventStatus;
  capacity: number | null;
  registeredCount: number;
  thumbnailKey: string;
  rejectionReason: string | null;
  owner?: { name: string };
};

/** The list used in both the admin panel and a member's own events. */
export function EventTable({
  events,
  basePath,
  now,
}: {
  events: Row[];
  basePath: "/admin/events" | "/dashboard/events";
  now: Date;
}) {
  return (
    <ul className="border-t-4 border-ink">
      {events.map((event) => (
        <li
          key={event.id}
          className="relative grid grid-cols-[4.5rem_1fr] items-start gap-x-4 gap-y-2 border-b border-ink py-4 hover:bg-sheet-tint sm:grid-cols-[6rem_1fr_8.5rem_9.5rem]"
        >
          <EventImage
            kind="thumbnail"
            imageKey={event.thumbnailKey}
            className="h-auto w-full"
          />
          <div className="min-w-0">
            <h3 className="text-lg leading-snug font-bold break-words">
              <Link
                href={`${basePath}/${event.id}`}
                className="underline-offset-4 hover:underline after:absolute after:inset-0"
              >
                {event.title}
              </Link>
            </h3>
            <p className="text-soft">
              {EVENT_TYPE_LABELS[event.type]}, {event.city}
              {event.owner && `, by ${event.owner.name}`}
            </p>
            {event.status === "rejected" && event.rejectionReason && (
              <p className="mt-1 line-clamp-2 text-alert">
                {event.rejectionReason}
              </p>
            )}
          </div>
          <p className="col-start-2 text-sm sm:col-start-3">
            {formatDate(event.startsAt, event.timezone)}
            <br />
            {formatTime(event.startsAt, event.timezone)}
            {eventPhase(event, now) === "past" && ", ended"}
          </p>
          <div className="col-start-2 sm:col-start-4 sm:text-right">
            <StatusLabel status={event.status} />
            <p className="mt-1 text-sm">
              {event.registeredCount}
              {event.capacity !== null && ` of ${event.capacity}`} registered
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
