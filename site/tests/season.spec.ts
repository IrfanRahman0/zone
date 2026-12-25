import { expect, test, type Page } from "@playwright/test";

let problems: string[];
test.beforeEach(async ({ page }) => {
  problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Before kick-off" })).toBeVisible();
});
test.afterEach(() => expect(problems).toEqual([]));

const points = async (page: Page) => (await page.locator("tbody tr td:nth-child(3)").allTextContents()).map(Number);

test("a season plays, pauses without skipping ahead and carries on", async ({ page }) => {
  await page.getByLabel("Speed").selectOption("Fast");
  await page.getByRole("button", { name: "Play the season", exact: true }).click();
  await expect(page.getByRole("heading", { name: /^Round \d+ of 38$/ })).toBeVisible();
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.locator("[data-moving]")).toHaveCount(0);
  const paused = await page.locator("h2 .sr-only").first().textContent();
  await page.waitForTimeout(700);
  await expect(page.locator("h2 .sr-only").first()).toHaveText(paused!);
  await page.getByRole("button", { name: "Keep playing" }).click();
  await expect(page.locator("h2 .sr-only").first()).not.toHaveText(paused!);
});

test("skipping shows a final table in points order", async ({ page }) => {
  await page.getByRole("button", { name: "Skip to the end" }).click();
  await expect(page.getByRole("heading", { name: "Final table" })).toBeVisible();
  const all = await points(page);
  expect(all).toHaveLength(20);
  expect(all).toEqual([...all].sort((a, b) => b - a));
});

test("another season starts by itself and keeps the speed", async ({ page }) => {
  const season = await page.getByRole("status").textContent();
  await page.getByLabel("Speed").selectOption("Fast");
  await page.getByRole("button", { name: "Another season" }).click();
  await expect(page.getByRole("status")).not.toHaveText(season!);
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page.getByLabel("Speed")).toHaveValue("450");
});

test("nothing is wider than the screen", async ({ page }) => {
  await page.getByRole("button", { name: "Skip to the end" }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test("the site gets team strengths, never the match results", async ({ request }) => {
  expect(await (await request.get("/engine/strengths.csv")).text()).toContain("team,attack,defense");
  for (const name of ["premier-league-2026-27", "premier-league-2025-26", "championship-2025-26"])
    expect((await request.get(`/data/${name}.csv`)).status()).toBe(404);
});

test("the header stays in place on phones", async ({ page, isMobile }) => {
  await page.evaluate(() => scrollTo({ top: 600 }));
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
  const reset = page.getByRole("button", { name: "Reset all" });
  if (isMobile) await expect(reset).toBeInViewport({ ratio: 1 });
  else await expect(reset).not.toBeInViewport();
});

test("phones get a proper home screen icon", async ({ page, request }) => {
  const icon = await request.get((await page.locator('link[rel="apple-touch-icon"]').getAttribute("href"))!);
  expect(icon.headers()["content-type"]).toBe("image/png");
});

test("the bottom bar shrinks to the current part while scrolling down", async ({ page, isMobile }) => {
  test.skip(!isMobile, "computers show every part at once");
  const bar = page.getByRole("navigation", { name: "Parts of the page" }), parts = bar.getByRole("button");
  const scroll = (by: number) => page.evaluate((by) => scrollBy(0, by), by);
  await scroll(300);
  await expect(parts).toHaveText(["table"]); // the hidden ones cannot be reached by keyboard or screen reader either
  await expect.poll(async () => (await bar.boundingBox())!.width).toBeLessThan(160);
  await parts.click(); // a tap opens it without changing the part
  await expect(parts).toHaveCount(3);
  await scroll(100);
  await expect(parts).toHaveCount(1);
  await scroll(-60);
  await expect(parts).toHaveCount(3);
  await bar.getByRole("button", { name: "changes" }).click();
  await expect(page.getByText("Change something")).toBeVisible();
  await expect(parts).toHaveCount(3);
});
