import type { Metadata } from "next";
import Link from "next/link";
import { CityFilter } from "@/components/city-filter";
import { EventRow } from "@/components/event-row";
import { Pagination } from "@/components/pagination";
import { eventsHref, parseFilters, type When } from "@/lib/filters";
import { formatDay } from "@/lib/time";
import { EVENT_TYPES } from "@/lib/validation";
import { listPublicEvents, type EventCard } from "@/server/queries";

const TYPE_PLURALS = {
  workshop: "Workshops",
  webinar: "Webinars",
  bootcamp: "Bootcamps",
};

export async function generateMetadata({
  searchParams,
}: PageProps<"/events">): Promise<Metadata> {
  const { when } = parseFilters(await searchParams);
  return { title: when === "past" ? "Past events" : "Upcoming events" };
}

function groupByMonth(events: EventCard[]) {
  const groups: { month: string; events: EventCard[] }[] = [];
  for (const event of events) {
    const month = formatDay(event.startsAt, event.timezone).monthYear;
    const group = groups.find((g) => g.month === month);
    if (group) group.events.push(event);
    else groups.push({ month, events: [event] });
  }
  return groups;
}

export default async function EventsPage({
  searchParams,
}: PageProps<"/events">) {
  const filters = parseFilters(await searchParams);
  const now = new Date();
  const { events, total, page, pages, cities, counts } = await listPublicEvents(
    filters,
    now,
  );
  const isPast = filters.when === "past";
  const isFiltered = Boolean(filters.city || filters.type);
  // Keep a city from the URL selectable even if nothing matches it here.
  const cityOptions =
    filters.city && !cities.includes(filters.city)
      ? [...cities, filters.city].sort()
      : cities;

  const tab = (when: When, label: string) => {
    const active = filters.when === when;
    return (
      <Link
        href={eventsHref(filters, { when })}
        aria-current={active ? "page" : undefined}
        className={`display text-[clamp(1.6rem,8vw,5.75rem)] ${
          active
            ? ""
            : "opacity-60 decoration-4 underline-offset-8 hover:underline hover:opacity-100"
        }`}
      >
        {label}
        <span className="ml-1 align-super text-[0.3em] tracking-normal">
          {counts[when]}
          <span className="sr-only"> events</span>
        </span>
      </Link>
    );
  };

  const typeLink = (type: (typeof EVENT_TYPES)[number] | null, label: string) => (
    <Link
      key={label}
      href={eventsHref(filters, { type })}
      aria-current={filters.type === type ? "true" : undefined}
      className={`flex min-h-11 items-center border-2 border-ink px-3 font-semibold sm:px-4 ${
        filters.type === type ? "bg-ink text-white" : "hover:bg-white"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <>
      <div
        className={`border-b-2 border-ink ${isPast ? "bg-arrivals" : "bg-sheet"}`}
      >
        <div className="shell pt-8 pb-6 sm:pt-12">
          <h1 className="sr-only">
            {isPast ? "Past events" : "Upcoming events"}
          </h1>
          <nav
            aria-label="Upcoming or past"
            className="flex flex-wrap items-baseline gap-x-4 sm:gap-x-10"
          >
            {tab("upcoming", "Upcoming")}
            {tab("past", "Past")}
          </nav>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 sm:mt-12">
            <nav aria-label="Event type" className="flex flex-wrap gap-2">
              {typeLink(null, "All")}
              {EVENT_TYPES.map((type) => typeLink(type, TYPE_PLURALS[type]))}
            </nav>
            <CityFilter filters={filters} cities={cityOptions} />
          </div>
        </div>
      </div>

      <div className="shell pb-16">
        <p role="status" className={isFiltered && total > 0 ? "pt-6" : "sr-only"}>
          {total} {total === 1 ? "event matches" : "events match"}
          {isFiltered && total > 0 && (
            <>
              {". "}
              <Link href={eventsHref({ ...filters, city: null, type: null })} className="link">
                Clear filters
              </Link>
            </>
          )}
        </p>

        {events.length === 0 ? (
          <div className="py-16">
            <h2 className="text-2xl font-bold">
              {isFiltered
                ? "No events match these filters"
                : isPast
                  ? "No past events yet"
                  : "Nothing scheduled right now"}
            </h2>
            <p className="mt-2">
              {isFiltered ? (
                <Link href={eventsHref({ ...filters, city: null, type: null })} className="link">
                  Clear filters
                </Link>
              ) : (
                <Link href="/dashboard/events/new" className="link">
                  Submit an event
                </Link>
              )}
            </p>
          </div>
        ) : (
          groupByMonth(events).map((group) => (
            <section key={group.month} className="pt-10">
              <h2 className="border-b-4 border-ink pb-2 font-bold">
                {group.month}
              </h2>
              <ul>
                {group.events.map((event) => (
                  <EventRow key={event.slug} event={event} now={now} />
                ))}
              </ul>
            </section>
          ))
        )}

        <Pagination
          page={page}
          pages={pages}
          hrefFor={(target) => eventsHref(filters, { page: target })}
        />
      </div>
    </>
  );
}
