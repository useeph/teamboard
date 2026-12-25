/**
 * Captures real screenshots of a running TeamBoard instance into docs/screenshots.
 * Usage: start the app (npm run build && npm start), seed the DB (npm run db:seed), then
 *   BASE_URL=http://localhost:3000 npx tsx scripts/screenshots.ts
 */
import { chromium } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = "docs/screenshots";

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 });

  await page.goto(`${BASE_URL}/`);
  await page.screenshot({ path: `${OUT}/landing.png` });

  await page.goto(`${BASE_URL}/login`);
  await page.getByLabel("Email").fill("demo@teamboard.dev");
  await page.getByLabel("Password").fill("password123");
  await page.screenshot({ path: `${OUT}/login.png` });
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/boards$/);
  await page.screenshot({ path: `${OUT}/boards.png` });

  await page.getByRole("link", { name: /Product Launch/ }).click();
  await page.waitForURL(/\/boards\/.+/);
  await page.getByText("Live", { exact: true }).waitFor();
  await page.screenshot({ path: `${OUT}/board.png` });

  await page.getByTestId("card").first().click();
  await page.getByRole("dialog").waitFor();
  await page.screenshot({ path: `${OUT}/card-modal.png` });

  await browser.close();
  console.log(`Saved screenshots to ${OUT}/`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
