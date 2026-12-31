import { describe, expect, it } from "vitest";
import {
  checkImageFile,
  eventSchema,
  loginSchema,
  registrationSchema,
  rejectionSchema,
  signupSchema,
  toFieldErrors,
} from "@/lib/validation";

const person = {
  name: "Meera Nair",
  email: "meera@example.com",
  phone: "+91 98000 12345",
};

const errorsOf = (schema: { safeParse: typeof registrationSchema.safeParse }, value: unknown) => {
  const result = schema.safeParse(value);
  return result.success ? {} : toFieldErrors(result.error);
};

describe("registration", () => {
  it("normalises valid input", () => {
    expect(
      registrationSchema.parse({
        name: "  Meera   Nair ",
        email: "  Meera@Example.COM ",
        phone: " (+91) 98000-12345".replace("(+91)", "+91"),
      }),
    ).toEqual({
      name: "Meera Nair",
      email: "meera@example.com",
      phone: "+919800012345",
    });
  });

  it("requires all three fields, whether empty, blank or missing", () => {
    for (const value of [{ name: "", email: "", phone: "" }, { name: " ", email: " ", phone: " " }, {}]) {
      expect(Object.keys(errorsOf(registrationSchema, value)).sort()).toEqual([
        "email",
        "name",
        "phone",
      ]);
    }
  });

  it.each(["plain", "a@b", "a b@example.com", "@example.com", "a@example.com, b@example.com"])(
    "rejects the email %j",
    (email) => {
      expect(errorsOf(registrationSchema, { ...person, email })).toHaveProperty("email");
    },
  );

  it.each(["12345", "abcdefghij", "98000x12345", "1234567890123456", "0000000000", "98+00012345", "++919800012345"])(
    "rejects the phone %j",
    (phone) => {
      expect(errorsOf(registrationSchema, { ...person, phone })).toHaveProperty("phone");
    },
  );

  it.each(["9800012345", "+1 (415) 555-0132", "080.4123.4567"])(
    "accepts the phone %j",
    (phone) => {
      expect(errorsOf(registrationSchema, { ...person, phone })).toEqual({});
    },
  );

  it("accepts names in other scripts and rejects names without letters", () => {
    expect(errorsOf(registrationSchema, { ...person, name: "मीरा नायर" })).toEqual({});
    expect(errorsOf(registrationSchema, { ...person, name: "12345" })).toHaveProperty("name");
  });
});

describe("accounts", () => {
  it("wants a longer password at sign-up than sign-in can assume", () => {
    const account = { name: "Meera", email: "m@example.com", password: "short" };
    expect(signupSchema.safeParse(account).success).toBe(false);
    expect(loginSchema.safeParse(account).success).toBe(true);
  });

  it("drops a role sent with the sign-up form", () => {
    const parsed = signupSchema.parse({
      name: "Meera",
      email: "m@example.com",
      password: "long enough password",
      role: "admin",
    });
    expect(parsed).not.toHaveProperty("role");
  });
});

describe("events", () => {
  const event = {
    title: "Screen printing",
    summary: "Print a two-colour poster.",
    description: "A morning of cutting stencils and pulling prints.",
    type: "workshop",
    city: "Pune",
    venue: "Studio 4",
    timezone: "Asia/Kolkata",
    startsAt: "2030-03-10T10:00",
    endsAt: "2030-03-10T13:00",
    capacity: "",
  };
  const eventErrors = (change: object) => {
    const result = eventSchema.safeParse({ ...event, ...change });
    return result.success ? {} : toFieldErrors(result.error);
  };

  it("converts times from the event's zone to UTC", () => {
    const parsed = eventSchema.parse(event);
    expect(parsed.startsAt.toISOString()).toBe("2030-03-10T04:30:00.000Z");
    expect(parsed.capacity).toBeNull();
  });

  it("reports every missing field", () => {
    expect(Object.keys(toFieldErrors(eventSchema.safeParse({}).error!)).sort()).toEqual([
      "city", "description", "endsAt", "startsAt", "summary", "timezone", "title", "type", "venue",
    ]);
  });

  it("rejects bad values", () => {
    expect(eventErrors({ type: "meetup" })).toHaveProperty("type");
    expect(eventErrors({ timezone: "Mars/Olympus" })).toHaveProperty("timezone");
    expect(eventErrors({ title: "!!!!!!" })).toHaveProperty("title");
    expect(eventErrors({ startsAt: "tomorrow" })).toHaveProperty("startsAt");
    expect(eventErrors({ startsAt: "2030-02-31T10:00" })).toHaveProperty("startsAt");
  });

  it("requires the end to follow the start, within reason", () => {
    expect(eventErrors({ endsAt: "2030-03-10T10:00" })).toHaveProperty("endsAt");
    expect(eventErrors({ endsAt: "2030-03-09T13:00" })).toHaveProperty("endsAt");
    expect(eventErrors({ endsAt: "2031-03-10T13:00" })).toHaveProperty("endsAt");
  });

  it.each(["0", "-5", "1.5", "ten", "100001", "1e3"])("rejects the capacity %j", (capacity) => {
    expect(eventErrors({ capacity })).toHaveProperty("capacity");
  });

  it("accepts a capacity", () => {
    expect(eventSchema.parse({ ...event, capacity: " 25 " }).capacity).toBe(25);
  });
});

it("requires a useful rejection reason", () => {
  expect(rejectionSchema.safeParse({ reason: "   " }).success).toBe(false);
  expect(rejectionSchema.safeParse({ reason: "No" }).success).toBe(false);
  expect(rejectionSchema.safeParse({ reason: "The venue address is missing." }).success).toBe(true);
});

it("checks image type and size", () => {
  expect(checkImageFile("banner", { type: "image/png", size: 1000 })).toBeNull();
  expect(checkImageFile("banner", { type: "image/svg+xml", size: 1000 })).toMatch(/JPEG/);
  expect(checkImageFile("banner", { type: "image/png", size: 0 })).toMatch(/empty/);
  expect(checkImageFile("banner", { type: "image/png", size: 5 * 1024 * 1024 + 1 })).toMatch(/5 MB/);
  expect(checkImageFile("thumbnail", { type: "image/png", size: 3 * 1024 * 1024 })).toMatch(/2 MB/);
});
