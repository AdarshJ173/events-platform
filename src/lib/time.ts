/**
 * Time zone helpers built on Intl, so no zone database has to be shipped.
 * Events are stored as UTC instants plus the IANA zone they take place in.
 */

const LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export const TIMEZONES = [
  { value: "Asia/Kolkata", label: "India (IST)" },
  { value: "Asia/Dubai", label: "Dubai (GST)" },
  { value: "Asia/Singapore", label: "Singapore (SGT)" },
  { value: "Asia/Tokyo", label: "Tokyo (JST)" },
  { value: "Australia/Sydney", label: "Sydney (AEST/AEDT)" },
  { value: "Europe/London", label: "London (GMT/BST)" },
  { value: "Europe/Berlin", label: "Berlin (CET/CEST)" },
  { value: "America/New_York", label: "New York (EST/EDT)" },
  { value: "America/Los_Angeles", label: "Los Angeles (PST/PDT)" },
  { value: "UTC", label: "UTC" },
] as const;

export const DEFAULT_TIMEZONE = "Asia/Kolkata";

export function isSupportedTimezone(value: string): boolean {
  return TIMEZONES.some((zone) => zone.value === value);
}

function wallClockParts(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

/** How far the zone is ahead of UTC at that instant, in milliseconds. */
function offsetAt(instant: Date, timeZone: string): number {
  const p = wallClockParts(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * Turns a `datetime-local` value into the UTC instant it names in a zone.
 * Returns null for malformed values, impossible dates (31 February) and
 * times skipped by a daylight-saving change. When a time happens twice, the
 * first one is used.
 */
export function zonedTimeToUtc(local: string, timeZone: string): Date | null {
  const match = LOCAL_PATTERN.exec(local);
  if (!match) return null;
  const naive = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
  );

  const day = 24 * 60 * 60 * 1000;
  const candidates = [
    offsetAt(new Date(naive - day), timeZone),
    offsetAt(new Date(naive + day), timeZone),
  ].map((offset) => new Date(naive - offset));

  const valid = candidates
    .filter((date) => utcToZonedInput(date, timeZone) === local)
    .sort((a, b) => a.getTime() - b.getTime());
  return valid[0] ?? null;
}

/** The `datetime-local` value for an instant, as seen in the zone. */
export function utcToZonedInput(instant: Date, timeZone: string): string {
  const p = wallClockParts(instant, timeZone);
  const pad = (n: number, width = 2) => String(n).padStart(width, "0");
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

function format(
  instant: Date,
  timeZone: string,
  options: Intl.DateTimeFormatOptions,
) {
  return new Intl.DateTimeFormat("en-GB", { timeZone, ...options }).format(
    instant,
  );
}

export function formatDay(instant: Date, timeZone: string) {
  return {
    weekday: format(instant, timeZone, { weekday: "short" }),
    day: format(instant, timeZone, { day: "numeric" }),
    month: format(instant, timeZone, { month: "short" }),
    monthYear: format(instant, timeZone, { month: "long", year: "numeric" }),
  };
}

export function formatDate(instant: Date, timeZone: string): string {
  return format(instant, timeZone, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatTime(instant: Date, timeZone: string): string {
  return format(instant, timeZone, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

/** Short zone name, e.g. IST or GMT+1. */
export function zoneName(instant: Date, timeZone: string): string {
  if (timeZone === "Asia/Kolkata") return "IST";
  const part = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    timeZoneName: "short",
  })
    .formatToParts(instant)
    .find((p) => p.type === "timeZoneName");
  return part?.value ?? timeZone;
}

export function isSameDay(a: Date, b: Date, timeZone: string): boolean {
  return (
    utcToZonedInput(a, timeZone).slice(0, 10) ===
    utcToZonedInput(b, timeZone).slice(0, 10)
  );
}

export function formatTimestamp(instant: Date, timeZone = DEFAULT_TIMEZONE) {
  return `${format(instant, timeZone, { day: "numeric", month: "short", year: "numeric" })}, ${formatTime(instant, timeZone)}`;
}

export type EventPhase = "upcoming" | "live" | "past";

/** An event is past once it has ended, not once it has started. */
export function eventPhase(
  event: { startsAt: Date; endsAt: Date },
  now: Date,
): EventPhase {
  if (event.endsAt <= now) return "past";
  return event.startsAt <= now ? "live" : "upcoming";
}
