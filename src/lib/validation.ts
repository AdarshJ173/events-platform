import { z } from "zod";
import { isSupportedTimezone, zonedTimeToUtc } from "./time";

/** Schemas shared by the browser (inline errors) and the server (enforcement). */

export const EVENT_TYPES = ["workshop", "webinar", "bootcamp"] as const;
export type EventTypeValue = (typeof EVENT_TYPES)[number];

export const EVENT_TYPE_LABELS: Record<EventTypeValue, string> = {
  workshop: "Workshop",
  webinar: "Webinar",
  bootcamp: "Bootcamp",
};

const singleLine = (value: string) => value.replace(/\s+/g, " ").trim();

const line = (label: string, min: number, max: number) =>
  z
    .string({ error: `Enter ${label}.` })
    .transform(singleLine)
    .pipe(
      z
        .string()
        .min(1, `Enter ${label}.`)
        .min(min, `Use at least ${min} characters.`)
        .max(max, `Use at most ${max} characters.`),
    );

const email = z
  .string({ error: "Enter an email address." })
  .trim()
  .toLowerCase()
  .min(1, "Enter an email address.")
  .max(254, "That email address is too long.")
  .pipe(z.email("Enter a valid email address, like name@example.com."));

/** Accepts the usual ways of writing a number and stores digits with an optional +. */
const phone = z
  .string({ error: "Enter a phone number." })
  .trim()
  .min(1, "Enter a phone number.")
  .regex(/^\+?[\d\s().-]+$/, "Use only digits, spaces and + ( ) - .")
  .transform((value) => value.replace(/[^\d+]/g, ""))
  .refine((value) => {
    const digits = value.replace("+", "");
    return (
      digits.length >= 8 && digits.length <= 15 && !/^(\d)\1+$/.test(digits)
    );
  }, "Enter a valid phone number, 8 to 15 digits.");

const personName = line("your name", 2, 80).refine(
  (value) => /\p{L}/u.test(value),
  "Enter your name using letters.",
);

export const registrationSchema = z.object({ name: personName, email, phone });
export type RegistrationInput = z.infer<typeof registrationSchema>;

export const loginSchema = z.object({
  email,
  password: z
    .string({ error: "Enter your password." })
    .min(1, "Enter your password.")
    .max(128, "That password is too long."),
});

export const signupSchema = z.object({
  name: personName,
  email,
  password: z
    .string({ error: "Choose a password." })
    .min(10, "Use at least 10 characters.")
    .max(128, "Use at most 128 characters."),
});

export const rejectionSchema = z.object({
  reason: z
    .string({ error: "Say what needs to change." })
    .trim()
    .min(1, "Say what needs to change.")
    .min(10, "Use at least 10 characters, so the member knows what to fix.")
    .max(500, "Use at most 500 characters."),
});

const MAX_DURATION_DAYS = 180;

export const eventSchema = z
  .object({
    title: line("a title", 5, 100).refine(
      (value) => /[\p{L}\p{N}]/u.test(value),
      "Use letters or numbers in the title.",
    ),
    summary: line("a summary", 10, 180),
    description: z
      .string({ error: "Enter a description." })
      .transform((value) => value.replace(/\r\n?/g, "\n").trim())
      .pipe(
        z
          .string()
          .min(1, "Enter a description.")
          .min(30, "Use at least 30 characters.")
          .max(5000, "Use at most 5,000 characters."),
      ),
    type: z.enum(EVENT_TYPES, { error: "Choose a type." }),
    city: line("a city", 2, 60),
    venue: line("a venue", 3, 160),
    timezone: z
      .string({ error: "Choose a time zone." })
      .refine(isSupportedTimezone, "Choose a time zone from the list."),
    startsAt: z
      .string({ error: "Enter a start time." })
      .min(1, "Enter a start time."),
    endsAt: z
      .string({ error: "Enter an end time." })
      .min(1, "Enter an end time."),
    capacity: z
      .string()
      .trim()
      .default("")
      .refine(
        (value) =>
          value === "" ||
          (/^\d{1,6}$/.test(value) &&
            Number(value) >= 1 &&
            Number(value) <= 100_000),
        "Enter a whole number from 1 to 100,000, or leave it empty.",
      )
      .transform((value) => (value === "" ? null : Number(value))),
  })
  .transform((data, ctx) => {
    const startsAt = zonedTimeToUtc(data.startsAt, data.timezone);
    const endsAt = zonedTimeToUtc(data.endsAt, data.timezone);
    const fail = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });

    if (!startsAt) {
      fail("startsAt", "That time does not exist in this time zone.");
    }
    if (!endsAt) {
      fail("endsAt", "That time does not exist in this time zone.");
    }
    if (!startsAt || !endsAt) return z.NEVER;

    if (endsAt <= startsAt) {
      fail("endsAt", "The end must be after the start.");
      return z.NEVER;
    }
    if (endsAt.getTime() - startsAt.getTime() > MAX_DURATION_DAYS * 86_400_000) {
      fail("endsAt", `An event can last at most ${MAX_DURATION_DAYS} days.`);
      return z.NEVER;
    }
    return { ...data, startsAt, endsAt };
  });

export type EventInput = z.output<typeof eventSchema>;

export type FieldErrors = Record<string, string>;

/** The first message for each field. */
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    errors[key] ??= issue.message;
  }
  return errors;
}

/** Text fields of a submitted form. Files are dropped. */
export function formText(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$")) values[key] = value;
  }
  return values;
}

/* Images */

export type ImageKind = "banner" | "thumbnail";

export const IMAGE_RULES = {
  banner: {
    label: "Banner image",
    maxBytes: 5 * 1024 * 1024,
    maxLabel: "5 MB",
    minWidth: 1000,
    minHeight: 500,
    width: 1600,
    height: 800,
  },
  thumbnail: {
    label: "Thumbnail image",
    maxBytes: 2 * 1024 * 1024,
    maxLabel: "2 MB",
    minWidth: 400,
    minHeight: 300,
    width: 800,
    height: 600,
  },
} as const satisfies Record<ImageKind, unknown>;

export const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** The checks that need no decoding, so the browser can run them too. */
export function checkImageFile(
  kind: ImageKind,
  file: { size: number; type: string },
): string | null {
  const rules = IMAGE_RULES[kind];
  if (!IMAGE_MIME_TYPES.includes(file.type)) {
    return "Use a JPEG, PNG or WebP image.";
  }
  if (file.size === 0) return "That file is empty.";
  if (file.size > rules.maxBytes) {
    return `Use an image of ${rules.maxLabel} or less.`;
  }
  return null;
}
