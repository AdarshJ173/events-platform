import { expect, test } from "@playwright/test";
import { attachImages, createEvent, fillEvent, inDays, png, slugOf, stateFile, statusOf, unique } from "./helpers";

test.use({ storageState: stateFile("admin") });

test("creates a draft, publishes it, edits it and unpublishes it", async ({ page }) => {
  const title = unique("Kite making");
  const publicPath = `/events/${slugOf(title)}`;
  await createEvent(page, "admin", title, "Save draft");
  expect(await statusOf(page, publicPath)).toBe(404);

  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Saved. This event is public.")).toBeVisible();
  await page.goto("/events?city=Kochi");
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await page.goto(publicPath);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

  await page.goto("/admin?status=published");
  await page.getByRole("link", { name: title }).click();
  await page.getByRole("link", { name: "Edit" }).click();
  const newTitle = unique("Box kites");
  await expect(page.getByLabel("Title")).toHaveValue(title);
  await expect(page.getByLabel("Starts")).toHaveValue(inDays(20));
  await page.getByLabel("Title").fill(newTitle);
  await page.getByLabel("Banner image").setInputFiles(await png(1000, 500));
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { level: 1, name: newTitle })).toBeVisible();

  // The address stays the same once people may have shared it.
  await page.goto(publicPath);
  await expect(page.getByRole("heading", { level: 1, name: newTitle })).toBeVisible();
  const banner = page.locator("article img");
  await expect.poll(() => banner.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1600);

  await page.goto("/admin");
  await page.getByRole("link", { name: newTitle }).click();
  await page.getByRole("button", { name: "Unpublish" }).click();
  await expect(page.getByText(/^Unpublished\./)).toBeVisible();
  expect(await statusOf(page, publicPath)).toBe(404);
});

test("checks the form and keeps what was typed", async ({ page }) => {
  await page.goto("/admin/events/new");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Enter a title.")).toBeVisible();
  await expect(page.getByText("Choose a type.")).toBeVisible();
  await expect(page.getByText("Add a banner image.")).toBeVisible();
  await expect(page.getByText("Add a thumbnail image.")).toBeVisible();

  const title = unique("Careful form");
  await fillEvent(page, title, { Ends: inDays(19) });
  await attachImages(page);
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("The end must be after the start.")).toBeVisible();

  // Passes in the browser; only the server knows the time and the pixel size.
  await page.getByLabel("Starts").fill(inDays(-3));
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("The start must be in the future.")).toBeVisible();
  await page.getByLabel("Starts").fill(inDays(18));
  await page.getByLabel("Banner image").setInputFiles(await png(300, 150));
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText(/at least 1000 × 500 pixels/)).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue(title);

  await page.getByLabel("Banner image").setInputFiles(await png(1000, 500));
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
});

test("refuses files that are not images, or are too large", async ({ page }) => {
  await page.goto("/admin/events/new");
  await page.getByLabel("Banner image").setInputFiles({
    name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello"),
  });
  await expect(page.getByText("Use a JPEG, PNG or WebP image.")).toBeVisible();
  await page.getByLabel("Thumbnail image").setInputFiles({
    name: "big.png", mimeType: "image/png", buffer: Buffer.alloc(2 * 1024 * 1024 + 1),
  });
  await expect(page.getByText("Use an image of 2 MB or less.")).toBeVisible();

  // Looks like a PNG to the browser, is not one.
  await fillEvent(page, unique("Fake image"));
  await attachImages(page);
  await page.getByLabel("Banner image").setInputFiles({
    name: "fake.png", mimeType: "image/png", buffer: Buffer.from("not really a png"),
  });
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("That file could not be read as an image.")).toBeVisible();
});
