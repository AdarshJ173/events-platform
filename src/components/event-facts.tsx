import {
  formatDate,
  formatTime,
  isSameDay,
  zoneName,
} from "@/lib/time";
import { EVENT_TYPE_LABELS, type EventTypeValue } from "@/lib/validation";

export type EventFactsData = {
  type: EventTypeValue;
  city: string;
  venue: string;
  startsAt: Date;
  endsAt: Date;
  timezone: string;
  capacity: number | null;
};

export function EventFacts({ event }: { event: EventFactsData }) {
  const { startsAt, endsAt, timezone } = event;
  const zone = zoneName(startsAt, timezone);
  const when = isSameDay(startsAt, endsAt, timezone)
    ? `${formatDate(startsAt, timezone)}, ${formatTime(startsAt, timezone)} – ${formatTime(endsAt, timezone)} ${zone}`
    : `${formatDate(startsAt, timezone)}, ${formatTime(startsAt, timezone)} – ${formatDate(endsAt, timezone)}, ${formatTime(endsAt, timezone)} ${zone}`;
  const facts = [
    ["When", when],
    ["Where", `${event.venue}, ${event.city}`],
    ["Type", EVENT_TYPE_LABELS[event.type]],
    [
      "Capacity",
      event.capacity === null ? "No limit" : event.capacity.toLocaleString("en-IN"),
    ],
  ];
  return (
    <dl className="border-t-4 border-ink">
      {facts.map(([label, value]) => (
        <div
          key={label}
          className="grid grid-cols-[5.5rem_1fr] gap-4 border-b border-ink py-2.5"
        >
          <dt className="text-soft">{label}</dt>
          <dd className="min-w-0 font-semibold break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
