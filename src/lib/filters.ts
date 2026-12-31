import { EVENT_TYPES, type EventTypeValue } from "./validation";

export type When = "upcoming" | "past";

export type EventFilters = {
  when: When;
  city: string | null;
  type: EventTypeValue | null;
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

export function parsePage(value: string | string[] | undefined): number {
  const raw = first(value);
  return /^[1-9]\d{0,5}$/.test(raw) ? Number(raw) : 1;
}

/** Reads filters from the URL. Anything unrecognised falls back to "no filter". */
export function parseFilters(params: SearchParams): EventFilters {
  const type = first(params.type);
  const city = first(params.city).slice(0, 60);
  return {
    when: first(params.when) === "past" ? "past" : "upcoming",
    city: city || null,
    type: (EVENT_TYPES as readonly string[]).includes(type)
      ? (type as EventTypeValue)
      : null,
    page: parsePage(params.page),
  };
}

/** Builds a link, leaving defaults out. Changing any filter restarts at page 1. */
export function eventsHref(
  current: EventFilters,
  change: Partial<EventFilters> = {},
): string {
  const next = { ...current, page: 1, ...change };
  const params = new URLSearchParams();
  if (next.when === "past") params.set("when", "past");
  if (next.type) params.set("type", next.type);
  if (next.city) params.set("city", next.city);
  if (next.page > 1) params.set("page", String(next.page));
  const query = params.toString();
  return query ? `/events?${query}` : "/events";
}

/** Only same-site paths may be used as a post-login destination. */
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== "string" || !/^\/(?![/\\])/.test(value)) return null;
  if (/[\\\u0000-\u001f]/.test(value)) return null;
  return value;
}
