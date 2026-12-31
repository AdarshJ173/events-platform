import { expect, test, type Browser } from "@playwright/test";
import { createEvent, slugOf, stateFile, statusOf, unique, uniqueEmail } from "./helpers";

const adminPage = async (browser: Browser) =>
  (await browser.newContext({ storageState: stateFile("admin") })).newPage();
const idOf = (path: string) => path.split("/").at(-1)!;

test("a new member submits, an admin approves, and an edit goes back to review", async ({ page, browser }) => {
  await page.goto("/events");
  await page.getByRole("link", { name: "Submit an event" }).click();
  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Name").fill("Nila Varma");
  await page.getByLabel("Email").fill(uniqueEmail());
  await page.getByLabel("Password").fill("a long enough password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/dashboard/events/new");

  const title = unique("Tide pools");
  const publicPath = `/events/${slugOf(title)}`;
  const manage = await createEvent(page, "dashboard", title, "Submit for review");
  await expect(page.getByText(/^Sent for review/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Approve|Publish/ })).toHaveCount(0);
  expect(await statusOf(page, publicPath)).toBe(404);

  const admin = await adminPage(browser);
  await admin.goto("/admin");
  await admin.getByRole("link", { name: "Review now" }).click();
  await admin.getByRole("link", { name: title }).click();
  await expect(admin.getByText(/Submitted by Nila Varma/)).toBeVisible();
  await admin.getByRole("button", { name: "Approve and publish" }).click();
  await expect(admin.getByText("Approved. This event is public.")).toBeVisible();

  await page.goto("/events?city=Kochi&type=workshop");
  await expect(page.getByRole("link", { name: title })).toBeVisible();

  await page.goto(`${manage}/edit`);
  await expect(page.getByText(/sends this event back to review/)).toBeVisible();
  await page.getByLabel("Venue").fill("Hall 3, Marine Drive");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/^Sent for review/)).toBeVisible();
  expect(await statusOf(page, publicPath)).toBe(404);
});

test("a rejected event shows the reason and can be resubmitted", async ({ browser }) => {
  const page = await (await browser.newContext({ storageState: stateFile("member") })).newPage();
  const admin = await adminPage(browser);
  const title = unique("Paper folding");
  const manage = await createEvent(page, "dashboard", title, "Submit for review");
  const adminPath = `/admin/events/${idOf(manage)}`;

  await admin.goto(adminPath);
  await admin.getByText("Reject…").click();
  await admin.getByRole("button", { name: "Reject event" }).click();
  await expect(admin.getByText("Say what needs to change.")).toBeVisible();
  await admin.getByLabel("Reason").fill("Please add what people should bring.");
  await admin.getByRole("button", { name: "Reject event" }).click();
  await expect(admin.getByText(/^Rejected\. The member/)).toBeVisible();
  expect(await statusOf(page, `/events/${slugOf(title)}`)).toBe(404);

  await page.goto("/dashboard");
  await expect(page.getByRole("listitem").filter({ hasText: title })).toContainText("Please add what people should bring.");
  await page.goto(`${manage}/edit`);
  await page.getByLabel("Summary").fill("Bring five sheets of square paper.");
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByText(/^Sent for review/)).toBeVisible();

  await admin.goto(adminPath);
  await expect(admin.getByText("Feedback from the last review")).toBeVisible();
  await admin.getByRole("button", { name: "Approve and publish" }).click();
  await expect(admin.getByText("Approved. This event is public.")).toBeVisible();
  expect(await statusOf(page, `/events/${slugOf(title)}`)).toBe(200);
});

test("an admin cannot approve a version they have not seen", async ({ browser }) => {
  const page = await (await browser.newContext({ storageState: stateFile("member") })).newPage();
  const admin = await adminPage(browser);
  const manage = await createEvent(page, "dashboard", unique("Moving target"), "Submit for review");

  await admin.goto(`/admin/events/${idOf(manage)}`);
  await page.goto(`${manage}/edit`);
  await page.getByLabel("Summary").fill("Swapped after the admin opened the page.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/^Sent for review/)).toBeVisible();

  await admin.getByRole("button", { name: "Approve and publish" }).click();
  await expect(admin.getByText(/changed after you opened it/)).toBeVisible();
});

test("a member can withdraw a submission", async ({ browser }) => {
  const page = await (await browser.newContext({ storageState: stateFile("member") })).newPage();
  const manage = await createEvent(page, "dashboard", unique("Second thoughts"), "Submit for review");
  await page.getByRole("button", { name: "Withdraw from review" }).click();
  await expect(page.getByText(/^Withdrawn from review/)).toBeVisible();

  const admin = await adminPage(browser);
  expect(await statusOf(admin, `/admin/events/${idOf(manage)}`)).toBe(404);
});
