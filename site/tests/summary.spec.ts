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

const summary = (page: Page) => page.getByRole("group", { name: "Season summary" });
// How far the summary is from the top of the page, or from the header where that stays in place.
const fromTop = (page: Page) => summary(page).evaluate((box) => {
  const header = document.querySelector("header")!, top = getComputedStyle(header).position === "sticky" ? header.offsetHeight : 0;
  return Math.abs(Math.round(box.getBoundingClientRect().top - top));
});
const skip = (page: Page) => page.getByRole("button", { name: "Skip to the end" }).click();
// Plays to the end quickly, on a stopped clock that only moves when it is told to.
async function playOut(page: Page): Promise<void> {
  await page.clock.install();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Before kick-off" })).toBeVisible();
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.getByLabel("Speed").selectOption("Fast");
  await page.getByRole("button", { name: "Play the season", exact: true }).click();
  for (let i = 0; i < 400 && !(await page.getByRole("button", { name: "See the summary" }).isVisible()); ++i) await page.clock.fastForward(100);
  await expect(page.getByRole("heading", { name: "Final table" })).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0); // there is a moment to take it in
}

test("Skip glides down to the summary, and the visual and table stay", async ({ page }) => {
  await skip(page);
  await expect.poll(() => fromTop(page)).toBeLessThanOrEqual(1);
  await expect(page.locator("tbody tr")).toHaveCount(20);
  await expect(page.locator(".picture")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "See the summary" })).toBeFocused(); // the keyboard is not lost
});

test("scrolling or tapping right after Skip does not leave you stranded", async ({ page }) => {
  await skip(page);
  await page.evaluate(() => scrollTo({ top: 0 }));
  await page.getByRole("button", { name: "See the summary" }).click();
  await expect.poll(() => fromTop(page)).toBeLessThanOrEqual(1);
});

test("the story and the graph match the final table", async ({ page }) => {
  await skip(page);
  const names = await page.locator("tbody tr button").allTextContents(), points = await page.locator("tbody tr td:nth-child(3)").allTextContents();
  const story = await summary(page).locator("p .sr-only").allTextContents();
  expect(story[0]).toBe(`${names[0]} win the league`);
  expect(story[1]).toBe(`They finish with ${points[0]} points`);
  expect(story.at(-1)).toBe(`${names[17]}, ${names[18]} and ${names[19]} go down`);
  const place = names.indexOf("Arsenal");
  await expect(summary(page).getByText(/^Finished/)).toContainText(new RegExp(`^Finished ${place + 1}(st|nd|rd|th) with ${points[place]} points: `));
});

test("the graph can be read with the mouse, the keyboard and as a list", async ({ page }) => {
  await skip(page);
  await expect.poll(() => fromTop(page)).toBeLessThanOrEqual(1);
  const graph = summary(page).getByRole("img"), { width } = (await graph.boundingBox())!;
  await expect(summary(page).getByText("Move across the graph")).toBeVisible();
  await graph.hover({ position: { x: width - 46, y: 100 } });
  await expect(summary(page).getByText(/^Round 38: /)).toBeVisible();
  await graph.press("ArrowLeft");
  await expect(summary(page).getByText(/^Round 37: /)).toBeVisible();
  await summary(page).getByText("Every result").click();
  await expect(summary(page).getByRole("listitem")).toHaveCount(38);
});

test("playing again goes back up and clears the summary", async ({ page }) => {
  await skip(page);
  await expect.poll(() => fromTop(page)).toBeLessThanOrEqual(1);
  await summary(page).getByRole("button", { name: "Play it again" }).click();
  await expect(summary(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page.getByRole("button", { name: "Pause" })).toBeFocused();
});

test("another season from the summary goes back up too", async ({ page }) => {
  await skip(page);
  await expect.poll(() => fromTop(page)).toBeLessThanOrEqual(1);
  await summary(page).getByRole("button", { name: "Another season" }).click();
  await expect(summary(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test("a season that plays out glides down by itself", async ({ page }) => {
  await playOut(page);
  await page.clock.fastForward(1200);
  await expect.poll(() => fromTop(page)).toBeLessThanOrEqual(1);
});

test("nobody who is already busy gets pulled down", async ({ page }) => {
  await playOut(page);
  await page.keyboard.press("Shift");
  await page.clock.fastForward(1200);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("coming back from 10,000 seasons does not pull you down", async ({ page }) => {
  await skip(page);
  await page.getByRole("button", { name: "10,000 seasons" }).click();
  await expect(summary(page)).toHaveCount(0);
  await page.getByRole("button", { name: "One season" }).click();
  await expect(summary(page)).toHaveCount(1);
  await page.waitForTimeout(1500);
  expect(await fromTop(page)).toBeGreaterThan(300);
});

test("scrolling runs a wave of color through the big text, which then rests", async ({ page }) => {
  await skip(page);
  const colored = page.locator("[aria-hidden] .red, [aria-hidden] .blue");
  await expect(summary(page).locator(".red").first()).toBeAttached();
  await expect(colored).toHaveCount(0);
  await expect(summary(page).locator("p").first().locator(".wait")).toHaveCount(0); // written in
  await page.evaluate(() => scrollBy(0, -40));
  await expect(colored.first()).toBeAttached();
  await expect(colored).toHaveCount(0);
});

test.describe("with animations turned off", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("the summary is there at once and the text stays still", async ({ page }) => {
    await skip(page);
    await expect.poll(() => fromTop(page)).toBeLessThanOrEqual(1);
    await expect(page.locator(".word > [class]:not([class=''])")).toHaveCount(0);
  });
});
