import { expect, test, type Page } from "@playwright/test";

const names = ["Tactics board", "Passing game", "Stadium", "Grand prix", "Balloon race", "Title road"];

let problems: string[];
test.beforeEach(async ({ page }) => {
  problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Before kick-off" })).toBeVisible();
  const tab = page.getByRole("button", { name: "visual", exact: true });
  if (await tab.isVisible()) await tab.click(); // smaller screens show one part at a time
});
test.afterEach(() => expect(problems).toEqual([]));

// Every team's name in the picture, and any that overlap or leave the screen.
const labels = (page: Page) => page.locator(".picture svg").last().evaluate((svg) => {
  const found = [...svg.querySelectorAll("text")].filter((text) => /^[A-Z]{3} \d+$/.test(text.textContent ?? ""));
  const boxes = found.map((text) => ({ name: text.textContent, box: text.getBoundingClientRect() })), clashes: string[] = [];
  boxes.forEach(({ name, box }, i) => {
    if (box.left < 0 || box.right > innerWidth) clashes.push(`${name} is off the screen`);
    for (const { name: other, box: b } of boxes.slice(i + 1)) {
      const wide = Math.min(box.right, b.right) - Math.max(box.left, b.left), tall = Math.min(box.bottom, b.bottom) - Math.max(box.top, b.top);
      if (wide > 1 && tall > 7) clashes.push(`${name} covers ${other}`); // the boxes include some empty space
    }
  });
  // A player drawn later stands in front, and must not hide a name.
  const men = [...svg.querySelectorAll(".man")];
  men.forEach((man, i) => {
    const name = man.querySelector(".code")!, a = name.getBoundingClientRect();
    for (const other of men.slice(i + 1)) for (const part of other.querySelectorAll(".face, .hair, .kit")) {
      const b = part.getBoundingClientRect();
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4) clashes.push(`a player hides ${name.textContent}`);
    }
  });
  return { teams: new Set(found.map((text) => text.textContent!.slice(0, 3))).size, clashes };
});

for (const name of names)
  test(`${name} shows all 20 teams clearly, before and after the season`, async ({ page }) => {
    await page.getByRole("button", { name, exact: true }).click();
    await expect.poll(() => labels(page)).toEqual({ teams: 20, clashes: [] });
    await page.getByRole("button", { name: "Skip to the end" }).click();
    await expect.poll(() => labels(page)).toEqual({ teams: 20, clashes: [] });
  });

test("every name can be read at each size of screen", async ({ page }) => {
  for (const width of [390, 768, 1200, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    if (width < 1200) await page.getByRole("button", { name: "visual", exact: true }).click();
    for (const name of names) {
      await page.getByRole("button", { name, exact: true }).click();
      await expect.poll(() => labels(page), `${name} at ${width}px`).toEqual({ teams: 20, clashes: [] });
    }
  }
});

test("the picture moves while a season plays, and its scenery stays", async ({ page }) => {
  await page.getByRole("button", { name: "Grand prix", exact: true }).click();
  const [still, moving] = [page.locator(".picture svg").first(), page.locator(".picture svg").last()];
  const scenery = await still.innerHTML();
  await page.getByRole("button", { name: "Play the season", exact: true }).click();
  const first = await moving.innerHTML();
  await expect.poll(() => moving.innerHTML()).not.toBe(first);
  expect(await still.innerHTML()).toBe(scenery);
});

test("a reload keeps the chosen visual", async ({ page }) => {
  await page.getByRole("button", { name: "Balloon race", exact: true }).click();
  await page.reload();
  await expect(page.locator("button", { hasText: "Balloon race" })).toHaveAttribute("aria-pressed", "true");
});

test("choosing a team marks it in the table and the picture", async ({ page }) => {
  await page.getByRole("button", { name: "Stadium", exact: true }).click();
  await page.locator("tbody button", { hasText: "Leeds" }).evaluate((button: HTMLElement) => button.click());
  await expect(page.locator("tr[data-chosen]")).toContainText("Leeds");
  const tab = page.getByRole("button", { name: "visual", exact: true });
  if (await tab.isVisible()) await tab.click(); // choosing a team there opens Changes
  await expect(page.locator(".plate.mine")).toHaveText(/^LEE/);
});
