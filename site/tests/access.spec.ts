import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { open } from "./parts.ts";

test.use({ contextOptions: { reducedMotion: "reduce" } }); // so nothing is halfway through changing color
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Before kick-off" })).toBeVisible();
});

const problems = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations
  .flatMap(({ id, help, nodes }) => nodes.map(({ target, any }) => `${id}: ${help} | ${target} | ${any[0]?.message ?? ""}`));

test("every view passes the accessibility checks", async ({ page }) => {
  expect.soft(await problems(page), "before kick-off").toEqual([]);
  await page.getByRole("button", { name: "Skip to the end" }).click();
  await page.getByText("Every result").click();
  expect.soft(await problems(page), "summary").toEqual([]);
  await open(page, "visual");
  expect.soft(await problems(page), "visual").toEqual([]);
  await open(page, "changes");
  await page.getByRole("button", { name: "Add change" }).click();
  await expect(page.getByRole("checkbox")).toBeVisible();
  await expect(page.getByRole("list", { name: "Matches that matter most" })).toHaveAttribute("aria-busy", "false");
  expect.soft(await problems(page), "changes").toEqual([]);
  await page.getByRole("checkbox").uncheck();
  expect.soft(await problems(page), "a change switched off").toEqual([]);
  await page.getByRole("checkbox").check();
  await open(page, "table");
  await page.getByRole("button", { name: "10,000 seasons" }).click();
  await expect(page.getByRole("status")).toHaveText("10,000 seasons simulated");
  expect.soft(await problems(page), "10,000 seasons").toEqual([]);
});

test("everything you tap on a phone is big enough", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  const small = () => page.evaluate(() => [...document.querySelectorAll("button, select, summary, input, label:has(input)")]
    .filter((e) => { const { width, height } = e.getBoundingClientRect(); return width > 0 && !(e.closest("label") && e.tagName === "INPUT") && (height < 36 || width < 40); })
    .map((e) => `${e.tagName} ${e.textContent!.slice(0, 25)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
  await page.getByRole("button", { name: "Skip to the end" }).click();
  expect.soft(await small()).toEqual([]);
  await open(page, "changes");
  await page.getByRole("button", { name: "Add change" }).click();
  await expect(page.getByRole("checkbox")).toBeVisible();
  expect.soft(await small()).toEqual([]);
});
