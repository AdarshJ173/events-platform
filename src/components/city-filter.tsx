"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { eventsHref, type EventFilters } from "@/lib/filters";

export function CityFilter({
  filters,
  cities,
}: {
  filters: EventFilters;
  cities: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <form action="/events" className="flex items-center gap-3">
      {filters.when === "past" && (
        <input type="hidden" name="when" value="past" />
      )}
      {filters.type && <input type="hidden" name="type" value={filters.type} />}
      <label htmlFor="city" className="font-semibold">
        City
      </label>
      <select
        // Remounts on back/forward, so the box always matches the URL.
        key={filters.city ?? ""}
        id="city"
        name="city"
        defaultValue={filters.city ?? ""}
        aria-busy={pending}
        className="input w-auto min-w-40"
        onChange={(event) => {
          const city = event.target.value || null;
          startTransition(() => router.push(eventsHref(filters, { city })));
        }}
      >
        <option value="">All cities</option>
        {cities.map((city) => (
          <option key={city}>{city}</option>
        ))}
      </select>
      <noscript>
        <button className="btn">Apply</button>
      </noscript>
    </form>
  );
}
