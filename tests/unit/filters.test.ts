import { describe, expect, it } from "vitest";
import { eventsHref, parseFilters, safeNextPath } from "@/lib/filters";
import { slugify } from "@/lib/slug";

describe("filters", () => {
  it("falls back on unknown or hostile values", () => {
    expect(parseFilters({ when: "never", type: "party", page: "-1", city: "" })).toEqual({
      when: "upcoming", type: null, city: null, page: 1,
    });
    expect(parseFilters({ type: ["webinar", "workshop"], page: "1e9" })).toMatchObject({
      type: "webinar", page: 1,
    });
  });

  it("keeps other filters and restarts paging when one changes", () => {
    const filters = parseFilters({ when: "past", city: "New Delhi", page: "3" });
    expect(eventsHref(filters, { type: "webinar" })).toBe("/events?when=past&type=webinar&city=New+Delhi");
    expect(eventsHref(filters, { page: 4 })).toBe("/events?when=past&city=New+Delhi&page=4");
    expect(eventsHref(parseFilters({}))).toBe("/events");
  });
});

it("only follows same-site paths after sign-in", () => {
  expect(safeNextPath("/dashboard/events/new")).toBe("/dashboard/events/new");
  for (const value of ["//evil.example", "/\\evil.example", "https://evil.example", "javascript:alert(1)", "/\t/evil.example", "", null]) {
    expect(safeNextPath(value)).toBeNull();
  }
});

it("makes readable slugs", () => {
  expect(slugify("  Café & Crème: Ada's 2nd Workshop!  ")).toBe("cafe-and-creme-adas-2nd-workshop");
  expect(slugify("कार्यशाला")).toBe("event");
  expect(slugify("a".repeat(200))).toHaveLength(70);
});
