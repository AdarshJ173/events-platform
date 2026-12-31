import { describe, expect, it } from "vitest";
import { eventPhase, utcToZonedInput, zonedTimeToUtc } from "@/lib/time";

const iso = (local: string, zone: string) => zonedTimeToUtc(local, zone)?.toISOString() ?? null;

describe("zonedTimeToUtc", () => {
  it("handles fixed, half-hour and seasonal offsets", () => {
    expect(iso("2027-01-15T00:15", "Asia/Kolkata")).toBe("2027-01-14T18:45:00.000Z");
    expect(iso("2027-01-15T12:00", "Europe/London")).toBe("2027-01-15T12:00:00.000Z");
    expect(iso("2027-07-15T12:00", "Europe/London")).toBe("2027-07-15T11:00:00.000Z");
    expect(iso("2027-07-15T12:00", "America/Los_Angeles")).toBe("2027-07-15T19:00:00.000Z");
  });

  it("rejects a time skipped by daylight saving", () => {
    expect(iso("2027-03-14T02:30", "America/New_York")).toBeNull();
    expect(iso("2027-03-14T03:00", "America/New_York")).toBe("2027-03-14T07:00:00.000Z");
  });

  it("uses the first of a repeated time", () => {
    expect(iso("2027-11-07T01:30", "America/New_York")).toBe("2027-11-07T05:30:00.000Z");
  });

  it("rejects malformed and impossible dates", () => {
    for (const value of ["", "2027-01-15", "2027-13-01T10:00", "2027-02-30T10:00", "2027-01-15T25:00"]) {
      expect(iso(value, "Asia/Kolkata")).toBeNull();
    }
  });

  it("round-trips", () => {
    for (const zone of ["Asia/Kolkata", "Australia/Sydney", "America/New_York", "UTC"]) {
      expect(utcToZonedInput(zonedTimeToUtc("2027-06-01T23:59", zone)!, zone)).toBe("2027-06-01T23:59");
    }
  });
});

it("calls an event past only once it has ended", () => {
  const event = {
    startsAt: new Date("2027-01-01T10:00Z"),
    endsAt: new Date("2027-01-01T12:00Z"),
  };
  const at = (time: string) => eventPhase(event, new Date(`2027-01-01T${time}Z`));
  expect(at("09:59")).toBe("upcoming");
  expect(at("10:00")).toBe("live");
  expect(at("11:59")).toBe("live");
  expect(at("12:00")).toBe("past");
});
