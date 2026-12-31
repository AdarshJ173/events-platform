import Link from "next/link";
import {
  eventPhase,
  formatDay,
  formatTime,
  isSameDay,
  zoneName,
} from "@/lib/time";
import { EVENT_TYPE_LABELS } from "@/lib/validation";
import type { EventCard } from "@/server/queries";
import { EventImage } from "./event-image";

const FEW_SEATS = 5;

function seatNote(event: EventCard): string | null {
  if (event.capacity === null) return null;
  const left = event.capacity - event.registeredCount;
  if (left <= 0) return "Full";
  return left <= FEW_SEATS ? `${left} ${left === 1 ? "seat" : "seats"} left` : null;
}

export function EventRow({ event, now }: { event: EventCard; now: Date }) {
  const { startsAt, endsAt, timezone } = event;
  const start = formatDay(startsAt, timezone);
  const end = formatDay(endsAt, timezone);
  const oneDay = isSameDay(startsAt, endsAt, timezone);
  const phase = eventPhase(event, now);
  const note =
    phase === "live" ? "On now" : phase === "upcoming" ? seatNote(event) : null;

  return (
    <li
      className={`group relative grid grid-cols-[4.5rem_1fr] gap-x-4 border-b border-ink py-5 sm:grid-cols-[6.5rem_1fr_9rem] sm:gap-x-6 lg:grid-cols-[6.5rem_7rem_1fr_11rem] ${
        phase === "past" ? "hover:bg-arrivals/60" : "hover:bg-sheet-tint"
      }`}
    >
      <p className="sm:pl-2">
        <span className="display block text-4xl sm:text-5xl">{start.day}</span>
        <span className="mt-1 block text-sm">
          {start.weekday}
        </span>
      </p>

      <p className="col-start-2 row-start-2 mt-3 text-sm sm:mt-2 lg:col-start-2 lg:row-start-1 lg:mt-1 lg:text-base">
        <span className="font-semibold">
          {formatTime(startsAt, timezone)}
          {oneDay
            ? ` – ${formatTime(endsAt, timezone)}`
            : ` ${zoneName(startsAt, timezone)}`}
        </span>{" "}
        <span className="text-soft lg:block">
          {oneDay
            ? zoneName(startsAt, timezone)
            : `until ${end.day} ${end.month}`}
        </span>
      </p>

      <div className="col-start-2 row-start-1 min-w-0 lg:col-start-3">
        <h3 className="text-xl leading-snug font-bold break-words sm:text-2xl">
          <Link
            href={`/events/${event.slug}`}
            className="decoration-2 underline-offset-4 group-hover:underline after:absolute after:inset-0"
          >
            {event.title}
          </Link>
        </h3>
        <p className="mt-1 flex flex-wrap gap-x-3">
          <span>
            {EVENT_TYPE_LABELS[event.type]}, {event.city}
          </span>
          {note && <span className="font-bold text-alert">{note}</span>}
        </p>
        <p className="mt-2 hidden max-w-prose text-soft sm:block">
          {event.summary}
        </p>
      </div>

      <EventImage
        kind="thumbnail"
        imageKey={event.thumbnailKey}
        className={`col-start-1 row-start-2 mt-3 h-auto w-full self-start sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:mt-0 lg:col-start-4 ${
          phase === "past" ? "grayscale" : ""
        }`}
      />
    </li>
  );
}
