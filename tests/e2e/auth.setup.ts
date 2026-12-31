import { expect, test as setup } from "@playwright/test";
import { ACCOUNTS, stateFile } from "./helpers";

for (const who of Object.keys(ACCOUNTS) as (keyof typeof ACCOUNTS)[]) {
  setup(`sign in as ${who}`, async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(ACCOUNTS[who].email);
    await page.getByLabel("Password").fill(ACCOUNTS[who].password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(who === "admin" ? "/admin" : "/dashboard");
    await page.context().storageState({ path: stateFile(who) });
  });
}
