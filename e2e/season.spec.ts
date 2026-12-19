import { test, expect, Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("approve a player, record a cup result, correct it and verify both roles", async ({
  page,
  browser,
}) => {
  const player = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  function controls(p: Page) {
    return {
      click: async (name: string) =>
        p.getByRole("button", { name, exact: true }).click(),
      fill: async (name: string, v: string) =>
        p.getByLabel(name, { exact: true }).fill(v),
    };
  }
  const { click, fill } = controls(page),
    mobile = controls(player);
  await player.goto("/");
  await mobile.click("Sign in");
  await mobile.click("New player? Register");
  await mobile.fill("Email", randomUUID() + "@example.test");
  await mobile.fill("Password", randomUUID());
  await mobile.click("Create account");
  await mobile.fill("Full name", "Test Forward");
  const position = player.getByRole("combobox", {
    name: "Position",
    exact: true,
  });
  await expect(position.locator("option:enabled")).toHaveText([
    "GK",
    "RB",
    "CB",
    "LB",
    "MID",
    "RW",
    "LW",
    "ST",
  ]);
  await position.selectOption("ST");
  await mobile.click("Request approval");
  await expect(player.getByText("Awaiting captain approval")).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("Season overview")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add season" })).toHaveCount(0);
  await click("Sign in");
  await click("Back to club");
  await click("Sign in");
  await fill("Email", "captain@local.test");
  await fill("Password", process.env.TEST_SECRET!);
  await click("Sign in");
  await click("Add season");
  await fill("Season name", "Test season");
  await click("Save season");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: /Squad/ }).click();
  await click("Approve");
  await expect(page.getByText("1 active players")).toBeVisible();
  await mobile.click("Check status");
  await expect(player.getByText("Season overview")).toBeVisible();
  await expect(player.getByText("Record match")).toHaveCount(0);
  await click("Tournaments");
  await click("Add tournament");
  await fill("Tournament name", "Campus Cup");
  await fill("Location", "Home");
  await fill("Format", "Knockout");
  await click("Save tournament");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await click("Matches");
  await click("Add fixture");
  await fill("Opponent", "Cancelled FC");
  await fill("Venue", "Main field");
  await click("Save fixture");
  const fixture = page
    .locator(".match-card")
    .filter({ hasText: "Cancelled FC" });
  const remove = fixture.getByRole("button", { name: "Remove fixture" });
  page.once("dialog", (dialog) => dialog.dismiss());
  await remove.click();
  await expect(fixture).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await remove.click();
  await expect(fixture).toHaveCount(0);
  await click("Add result");
  await page
    .getByRole("combobox", { name: "Competition", exact: true })
    .selectOption({ label: "Campus Cup" });
  await fill("Opponent", "Test United");
  await fill("Venue", "Main field");
  await fill("Goals scored", "2");
  await fill("Goals conceded", "1");
  await page.getByRole("checkbox", { name: /Test Forward/ }).check();
  await fill("Test Forward goals", "2");
  await page
    .getByRole("combobox", { name: "Man of the Match", exact: true })
    .selectOption({ label: "Test Forward" });
  await click("Save result");
  await expect(page.getByText("2 – 1")).toBeVisible();
  await expect(page.getByText("Remove fixture")).toHaveCount(0);
  await click("Overview");
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
  await click("Matches");
  await click("Edit");
  await fill("Goals conceded", "2");
  await click("Save result");
  await expect(page.getByText("2 – 2")).toBeVisible();
  await player.reload();
  await expect(player.getByText("0%", { exact: true })).toBeVisible();
  for (const [heading, total] of [
    ["Top goalscorers", "2"],
    ["Man of the Match", "1"],
  ]) {
    const panel = player
      .locator("section")
      .filter({ has: player.getByRole("heading", { name: heading }) });
    await expect(panel).toContainText("Test Forward");
    await expect(panel.getByText(total, { exact: true })).toBeVisible();
  }
  expect(
    await player.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await click("Sign out");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await click("Matches");
  await expect(page.getByText("2 \u2013 2")).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);
  await player.close();
});
