import { expect, test, type Page } from "@playwright/test";
import { open } from "./parts.ts";

let problems: string[];
test.beforeEach(async ({ page }) => {
  problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Before kick-off" })).toBeVisible();
});
test.afterEach(() => expect(problems).toEqual([]));

const pick = (page: Page, kind: string) => page.locator("fieldset label", { hasText: kind }).click();
const addChange = (page: Page) => page.getByRole("button", { name: "Add change" }).click();
const listed = (page: Page) => page.getByRole("checkbox");
const title = (page: Page) => page.locator("dd").first().locator(":scope > .sr-only");
const was = (page: Page) => page.locator("dd").first().locator("s");

test("a change moves the odds, can be switched off and on, and removed", async ({ page }) => {
  await open(page, "changes");
  const usual = await title(page).textContent();
  await pick(page, "Points");
  await expect(page.getByText("Lose 6 points")).toBeVisible();
  await addChange(page);
  await expect(was(page)).toHaveText(`was ${usual}`);
  await listed(page).uncheck();
  await expect(title(page)).toHaveText(usual!);
  await listed(page).check();
  await expect(was(page)).toHaveText(`was ${usual}`);
  await page.getByRole("button", { name: "Remove Arsenal: Lose 6 points" }).click();
  await expect(listed(page)).toHaveCount(0);
  await expect(title(page)).toHaveText(usual!);
});

test("two quick changes are both kept, and reset clears them", async ({ page }) => {
  await open(page, "changes");
  await pick(page, "Points");
  await page.getByRole("button", { name: "Add change" }).dblclick();
  await expect(listed(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Reset all" }).click();
  await expect(listed(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Reset all" })).toBeDisabled();
});

test("a set result really happens in the season that is played", async ({ page }) => {
  await open(page, "changes");
  await pick(page, "Result");
  await page.getByLabel("Arsenal goals").fill("9");
  await page.getByLabel("Opponent goals").fill("0");
  await expect(page.getByText("Arsenal 9-0 Aston Villa")).toBeVisible();
  await addChange(page);
  await expect(listed(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Play the season with these changes" }).click();
  await expect(page.getByRole("heading", { name: /^Round \d+ of 38$/ })).toBeVisible();
  await expect(page.locator(".season-row").first()).toBeVisible();
  await page.getByRole("button", { name: "Skip to the end" }).click();
  await expect(page.getByRole("heading", { name: "Final table" })).toBeVisible();
});

test("10,000 seasons settles, shows what moved, and goes back to one season", async ({ page }) => {
  await open(page, "changes");
  await pick(page, "Points");
  await page.getByLabel("Points to add or take away").fill("-20");
  await addChange(page);
  await expect(listed(page)).toHaveCount(1);
  await open(page, "table");
  await page.getByRole("button", { name: "10,000 seasons" }).click();
  await expect(page.getByRole("status")).toHaveText("10,000 seasons simulated");
  await expect(page.locator("tbody tr")).toHaveCount(20);
  await expect(page.locator("tr", { hasText: "Arsenal" }).locator(".text-bad").first()).toHaveText(/^−\d/);
  const chances = (await page.locator("tbody tr td:nth-child(4)").allTextContents()).map(parseFloat);
  expect(Math.abs(chances.reduce((sum, chance) => sum + chance, 0) - 100)).toBeLessThan(1.1); // someone always wins it
  await page.getByRole("button", { name: "One season" }).click();
  await expect(page.getByRole("heading", { name: "Before kick-off" })).toBeVisible();
});

test("leaving in the last round does not add a round", async ({ page }) => {
  await page.getByRole("button", { name: "Skip to the end" }).click();
  await page.getByRole("button", { name: "10,000 seasons" }).click();
  await page.getByRole("button", { name: "One season" }).click();
  await expect(page.getByRole("heading", { name: "Final table" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play it again" }).first()).toBeVisible();
});

test("the matches that matter follow the team and the goal", async ({ page }) => {
  await page.locator("tbody button", { hasText: "Hull" }).click(); // opens Changes on a phone
  await expect(page.locator("#team-title .sr-only")).toHaveText("Hull");
  const list = page.getByRole("list", { name: "Matches that matter most" });
  await expect(list).toHaveAttribute("aria-busy", "false");
  await page.getByLabel("For").selectOption("being relegated");
  await expect(list).toHaveAttribute("aria-busy", "false");
  await expect(list.getByRole("listitem")).toHaveCount(5);
  for (const text of await list.getByRole("listitem").allTextContents()) expect(text).toContain("Hull");
});

for (const width of [360, 768, 1024, 1200, 1300, 1440, 1920])
  test(`nothing is wider than a ${width}px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const spill = () => page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const over = [...document.querySelectorAll("main table, main button, main select, main dl, main svg[role=img], main p, nav")].filter((e) => e.getBoundingClientRect().right > width + 1);
      const cut = [...document.querySelectorAll("main button")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => `cut: ${e.textContent}`);
      const lists = [...document.querySelectorAll("table")].filter((e) => e.getBoundingClientRect().right > e.parentElement!.getBoundingClientRect().right + 1);
      return [...over, ...lists].map((e) => `${e.tagName} ${e.textContent!.slice(0, 20)}`).concat(cut);
    });
    await page.getByRole("button", { name: "Skip to the end" }).click();
    expect(await spill()).toEqual([]);
    await open(page, "changes");
    await pick(page, "Points");
    await addChange(page);
    await expect(listed(page)).toHaveCount(1);
    expect(await spill()).toEqual([]);
    await open(page, "table");
    await page.getByRole("button", { name: "10,000 seasons" }).click();
    await expect(page.getByRole("status")).toHaveText("10,000 seasons simulated");
    expect(await spill()).toEqual([]);
  });
