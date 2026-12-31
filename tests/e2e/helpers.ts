import { expect, type Page } from "@playwright/test";
import sharp from "sharp";

/** Seeded local accounts, see prisma/seed.ts. */
export const ACCOUNTS = {
  admin: { email: "admin@example.com", password: "admin-local-only" },
  member: { email: "member@example.com", password: "member-local-only" },
  otherMember: { email: "member2@example.com", password: "member2-local-only" },
};

export const stateFile = (who: keyof typeof ACCOUNTS) => `.tmp/auth/${who}.json`;

let counter = 0;
/** Tests share one server, so every record they make gets its own name. */
export const unique = (text: string) =>
  `${text} ${Date.now().toString(36)}${process.pid.toString(36)}${counter++}`;
export const uniqueEmail = () => `${unique("guest").replace(/ /g, ".")}@example.com`;

export const slugOf = (title: string) => title.toLowerCase().replace(/ /g, "-");

export async function png(width: number, height: number) {
  return {
    name: `${width}x${height}.png`,
    mimeType: "image/png",
    buffer: await sharp({
      create: { width, height, channels: 3, background: "#1c4e8a" },
    })
      .png()
      .toBuffer(),
  };
}

/** A datetime-local value some days from now. */
export const inDays = (days: number, time = "10:00") =>
  `${new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)}T${time}`;

export async function fillEvent(page: Page, title: string, overrides: Record<string, string> = {}) {
  const fields: Record<string, string> = {
    Title: title,
    Summary: "A session made by the end-to-end tests.",
    Description: "Everything about this event is made up, but it is long enough to pass.",
    City: "Kochi",
    Venue: "Hall 2, Marine Drive",
    Starts: inDays(20),
    Ends: inDays(20, "12:00"),
    "Capacity (optional)": "",
    ...overrides,
  };
  for (const [label, value] of Object.entries(fields)) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
  await page.getByLabel("Type", { exact: true }).selectOption("workshop");
}

export async function attachImages(page: Page) {
  await page.getByLabel("Banner image").setInputFiles(await png(1200, 600));
  await page.getByLabel("Thumbnail image").setInputFiles(await png(600, 450));
}

/** Fills and sends the new-event form, and returns the management URL. */
export async function createEvent(
  page: Page,
  area: "admin" | "dashboard",
  title: string,
  button: "Publish" | "Submit for review" | "Save draft",
  overrides: Record<string, string> = {},
) {
  await page.goto(`/${area}/events/new`);
  await fillEvent(page, title, overrides);
  await attachImages(page);
  await page.getByRole("button", { name: button }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  return new URL(page.url()).pathname;
}

export async function fillRegistration(page: Page, email: string) {
  await page.getByLabel("Name").fill("Meera Nair");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Phone").fill("+91 98000 12345");
}

export const registerButton = (page: Page) => page.getByRole("button", { name: "Register" });

export async function statusOf(page: Page, path: string) {
  return (await page.request.get(path)).status();
}
