import { expect, type Page } from "@playwright/test";

// On smaller screens each part has its own button in the bottom bar, which scrolling down makes small.
export async function open(page: Page, part: "table" | "visual" | "changes"): Promise<void> {
  const bar = page.getByRole("navigation", { name: "Parts of the page" }), button = bar.getByRole("button", { name: part, exact: true });
  if (!(await bar.isVisible())) return;
  await expect(async () => { // a glide that is still going can make the bar small again
    if (!(await button.isVisible())) await bar.getByRole("button").first().click({ timeout: 1000 });
    await button.click({ timeout: 1000 });
    await expect(button).toHaveAttribute("aria-pressed", "true", { timeout: 500 });
  }).toPass({ timeout: 10_000 });
}
