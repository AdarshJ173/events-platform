import { expect, test, type Browser } from "@playwright/test";
import { ACCOUNTS, createEvent, stateFile, statusOf, unique, uniqueEmail } from "./helpers";

const pageAs = async (browser: Browser, who?: keyof typeof ACCOUNTS) =>
  (await browser.newContext(who ? { storageState: stateFile(who) } : {})).newPage();

test("visitors are sent to sign in and then back", async ({ page }) => {
  for (const path of ["/admin", "/admin/events/new", "/dashboard", "/dashboard/events/new"]) {
    await page.goto(path);
    await expect(page).toHaveURL(`/login?next=${encodeURIComponent(path)}`);
  }
  await page.getByLabel("Email").fill(ACCOUNTS.member.email);
  await page.getByLabel("Password").fill(ACCOUNTS.member.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/dashboard/events/new");
});

test("sign-in does not redirect to other sites", async ({ page }) => {
  await page.goto("/login?next=//example.org");
  await page.getByLabel("Email").fill(ACCOUNTS.member.email);
  await page.getByLabel("Password").fill(ACCOUNTS.member.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/dashboard");
});

test("wrong passwords get one message, and too many are blocked", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(uniqueEmail());
  await page.getByLabel("Password").fill("wrong password");
  for (let i = 0; i < 10; i++) {
    const done = page.waitForResponse((r) => r.request().method() === "POST");
    await page.getByRole("button", { name: "Sign in" }).click();
    await done;
    await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
  }
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/Too many failed attempts/)).toBeVisible();
});

test("signing up with a taken email fails", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Name").fill("Someone Else");
  await page.getByLabel("Email").fill(ACCOUNTS.admin.email);
  await page.getByLabel("Password").fill("a long enough password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("An account with this email already exists.")).toBeVisible();
});

test("signing out ends the session on the server", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(ACCOUNTS.member.email);
  await page.getByLabel("Password").fill(ACCOUNTS.member.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/dashboard");
  const cookies = await page.context().cookies();
  expect(cookies.find((c) => c.name === "session")).toMatchObject({ httpOnly: true, sameSite: "Lax" });

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/events");
  await page.context().addCookies(cookies);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("members cannot see the admin area or each other's events", async ({ browser }) => {
  const owner = await pageAs(browser, "member");
  const manage = await createEvent(owner, "dashboard", unique("Private matter"), "Submit for review");
  const image = await owner.locator('img[alt="Banner"]').getAttribute("src");
  const id = manage.split("/").at(-1);

  const other = await pageAs(browser, "otherMember");
  for (const path of ["/admin", "/admin/events/new", `/admin/events/${id}`, `/admin/events/${id}/edit`, manage, `${manage}/edit`, image!]) {
    expect(await statusOf(other, path), path).toBe(404);
  }
  const visitor = await pageAs(browser);
  expect(await statusOf(visitor, image!)).toBe(404);
  expect(await statusOf(owner, image!)).toBe(200);
});

test("replaying an admin's approval as someone else does nothing", async ({ browser }) => {
  const owner = await pageAs(browser, "member");
  const manage = await createEvent(owner, "dashboard", unique("Forged approval"), "Submit for review");
  const id = manage.split("/").at(-1);

  // Catch the real request before it reaches the server.
  const admin = await pageAs(browser, "admin");
  await admin.goto(`/admin/events/${id}`);
  const captured = new Promise<{ headers: Record<string, string>; body: Buffer }>((resolve) => {
    void admin.route("**/admin/events/**", async (route) => {
      const request = route.request();
      if (request.method() !== "POST") return route.continue();
      resolve({ headers: await request.allHeaders(), body: request.postDataBuffer()! });
      await route.abort();
    });
  });
  await admin.getByRole("button", { name: "Approve and publish" }).click();
  const { headers, body } = await captured;
  const replayable = Object.fromEntries(
    Object.entries(headers).filter(([name]) => !name.startsWith(":") && !["cookie", "content-length", "host"].includes(name)),
  );
  const replay = (page: Awaited<ReturnType<typeof pageAs>>) =>
    page.request.post("/events", { headers: replayable, data: body });

  const checker = await pageAs(browser, "admin");
  for (const who of ["member", "otherMember", undefined] as const) {
    const response = await replay(await pageAs(browser, who));
    expect(await response.text()).toMatch(/not possible for this event|Event not found|signed out/);
    await checker.goto(`/admin/events/${id}`);
    await expect(checker.getByText("Waiting for your decision.")).toBeVisible();
  }

  // The same request does work for an admin, so the replay itself is sound.
  await replay(checker);
  await checker.goto(`/admin/events/${id}`);
  await expect(checker.getByText("This event is public.")).toBeVisible();
});
