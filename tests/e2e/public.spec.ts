import { expect, test } from "@playwright/test";
import { createEvent, fillRegistration, registerButton, slugOf, stateFile, statusOf, unique, uniqueEmail } from "./helpers";

const row = (title: string) => ({ name: title });

test("shows upcoming and past events separately, and nothing unpublished", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL("/events");
  await expect(page.getByRole("link", row("Screen Printing for Beginners"))).toBeVisible();
  await expect(page.getByRole("link", row("Home Loans Explained"))).toHaveCount(0);
  await expect(page.getByText("Fermentation at Home")).toHaveCount(0);

  await page.getByRole("navigation", { name: "Upcoming or past" }).getByRole("link", { name: "Past" }).click();
  await expect(page).toHaveURL("/events?when=past");
  await expect(page.getByRole("link", row("Home Loans Explained"))).toBeVisible();
  await expect(page.getByRole("link", row("Screen Printing for Beginners"))).toHaveCount(0);
});

test("filters by type and city through the URL", async ({ page }) => {
  await page.goto("/events");
  await page.getByRole("link", { name: "Bootcamps" }).click();
  await expect(page).toHaveURL("/events?type=bootcamp");
  await expect(page.getByRole("listitem")).toHaveCount(3);

  await page.getByLabel("City").selectOption("Pune");
  await expect(page).toHaveURL("/events?type=bootcamp&city=Pune");
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("link", row("Backend Bootcamp: APIs and Databases"))).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("City")).toHaveValue("Pune");
  await page.goBack();
  await expect(page.getByRole("listitem")).toHaveCount(3);
  await expect(page.getByLabel("City")).toHaveValue("");
});

test("explains an empty result and offers a way out", async ({ page }) => {
  await page.goto("/events?type=webinar&city=Chennai");
  await expect(page.getByRole("heading", { name: "No events match these filters" })).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL("/events");
});

test("pages through results and survives odd parameters", async ({ page }) => {
  await page.goto("/events");
  await expect(page.getByRole("listitem")).toHaveCount(8);
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL("/events?page=2");
  await expect(page.getByText(/Page 2 of/)).toBeVisible();

  await page.goto("/events?page=9999&type=party&when=%00&city=");
  await expect(page.getByRole("listitem").first()).toBeVisible();
});

test("shows times in the event's own zone", async ({ page }) => {
  await page.goto("/events/screen-printing-for-beginners");
  await expect(page.getByText(/10:00 – 13:30 IST/)).toBeVisible();
});

test("registers once per email", async ({ page }) => {
  const email = uniqueEmail();
  await page.goto("/events/reading-a-balance-sheet");
  await fillRegistration(page, email);
  await registerButton(page).click();
  await expect(page.getByRole("heading", { name: "You are registered" })).toBeVisible();

  await page.reload();
  await fillRegistration(page, email.toUpperCase());
  await registerButton(page).click();
  await expect(page.getByText("This email is already registered for this event.")).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue("Meera Nair");
});

test("points out missing and invalid fields", async ({ page }) => {
  await page.goto("/events/reading-a-balance-sheet");
  await registerButton(page).click();
  await expect(page.getByText("Enter your name.")).toBeVisible();
  await expect(page.getByText("Enter an email address.")).toBeVisible();
  await expect(page.getByText("Enter a phone number.")).toBeVisible();
  await expect(page.getByLabel("Name")).toBeFocused();

  await page.getByLabel("Name").fill("Meera Nair");
  await page.getByLabel("Email").fill("meera@nowhere");
  await page.getByLabel("Phone").fill("12345");
  await registerButton(page).click();
  await expect(page.getByText(/Enter a valid email address/)).toBeVisible();
  await expect(page.getByText(/Enter a valid phone number/)).toBeVisible();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the server validates and registers by itself", async ({ page }) => {
    const email = uniqueEmail();
    await page.goto("/events/writing-a-grant-application");
    await fillRegistration(page, email);
    await page.getByLabel("Phone").fill("12345");
    await registerButton(page).click();
    await expect(page.getByText(/Enter a valid phone number/)).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue(email);

    await page.getByLabel("Phone").fill("9800012345");
    await registerButton(page).click();
    await expect(page.getByRole("heading", { name: "You are registered" })).toBeVisible();
  });
});

test("does not offer registration for past or full events", async ({ page }) => {
  await page.goto("/events/home-loans-explained");
  await expect(page.getByRole("heading", { name: "This event has ended" })).toBeVisible();
  await expect(registerButton(page)).toHaveCount(0);

  await page.goto("/events/sourdough-from-starter-to-loaf");
  await expect(page.getByRole("heading", { name: "This event is full" })).toBeVisible();
  await expect(registerButton(page)).toHaveCount(0);
});

test("answers 404 for unknown and unpublished events", async ({ page }) => {
  for (const slug of ["no-such-event", "fermentation-at-home", "weekend-pottery", "letterpress-open-day"]) {
    expect(await statusOf(page, `/events/${slug}`)).toBe(404);
  }
  await page.goto("/events/fermentation-at-home");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("handles the last seat, and an event that vanishes mid-form", async ({ browser }) => {
  const adminContext = await browser.newContext({ storageState: stateFile("admin") });
  const admin = await adminContext.newPage();
  const title = unique("One seat");
  const manage = await createEvent(admin, "admin", title, "Publish", { "Capacity (optional)": "1" });

  const [first, second] = await Promise.all(
    [1, 2].map(async () => (await browser.newContext()).newPage()),
  );
  for (const page of [first, second]) {
    await page.goto(`/events/${slugOf(title)}`);
    await expect(page.getByText("1 seat left")).toBeVisible();
    await fillRegistration(page, uniqueEmail());
  }
  await registerButton(first).click();
  await expect(first.getByRole("heading", { name: "You are registered" })).toBeVisible();
  await registerButton(second).click();
  await expect(second.getByRole("heading", { name: "This event is full" })).toBeVisible();

  await admin.goto(manage);
  await expect(admin.getByRole("heading", { name: "Registrations (1 of 1)" })).toBeVisible();
  await expect(admin.getByRole("cell", { name: "+919800012345" })).toBeVisible();

  const openTitle = unique("Vanishing");
  await createEvent(admin, "admin", openTitle, "Publish");
  await second.goto(`/events/${slugOf(openTitle)}`);
  await fillRegistration(second, uniqueEmail());
  await admin.getByRole("button", { name: "Unpublish" }).click();
  await expect(admin.getByText(/^Unpublished\./)).toBeVisible();
  await registerButton(second).click();
  await expect(
    second.getByText("This event is no longer available.").or(second.getByRole("heading", { name: "Page not found" })),
  ).toBeVisible();
});
