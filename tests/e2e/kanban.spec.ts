import { expect, test, type Page } from "@playwright/test";

const column = (page: Page, title: string) => page.locator(`[data-testid="column"][data-column-title="${title}"]`);

test("signup → create board → add card → move card (persists and syncs live)", async ({ page, browser }) => {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

  // Sign up
  await page.goto("/signup");
  await page.getByLabel("Name").fill("E2E Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("supersecret123");
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page).toHaveURL(/\/boards$/);
  await expect(page.getByTestId("current-user")).toHaveText("E2E Tester");

  // Create a board (gets default columns)
  await page.getByLabel("New board title").fill("Sprint 1");
  await page.getByRole("button", { name: "Create board" }).click();
  await expect(page).toHaveURL(/\/boards\/[\w-]+$/);
  await expect(page.getByTestId("board-title")).toHaveText("Sprint 1");
  await expect(page.getByTestId("live-status")).toHaveText("Live");
  await expect(page.getByTestId("column")).toHaveCount(3);

  // Second tab (same user) to verify realtime updates via Socket.IO
  const observer = await browser.newContext({ storageState: await page.context().storageState() });
  const page2 = await observer.newPage();
  await page2.goto(page.url());
  await expect(page2.getByTestId("live-status")).toHaveText("Live");

  // Add a card to "To Do"
  const todo = column(page, "To Do");
  await todo.getByRole("button", { name: "+ Add card" }).click();
  await todo.getByLabel("Card title").fill("Write E2E test");
  await todo.getByRole("button", { name: "Add card", exact: true }).click();
  await expect(todo.getByTestId("card").filter({ hasText: "Write E2E test" })).toBeVisible();
  await expect(column(page2, "To Do").getByTestId("card").filter({ hasText: "Write E2E test" })).toBeVisible();

  // Drag the card to "Done"
  const done = column(page, "Done");
  await todo.getByTestId("card").filter({ hasText: "Write E2E test" }).dragTo(done);
  await expect(done.getByTestId("card").filter({ hasText: "Write E2E test" })).toBeVisible();
  await expect(todo.getByTestId("card")).toHaveCount(0);

  // The other client sees the move live
  await expect(column(page2, "Done").getByTestId("card").filter({ hasText: "Write E2E test" })).toBeVisible();
  await expect(column(page2, "To Do").getByTestId("card")).toHaveCount(0);

  // And it persisted in the database
  await page.reload();
  await expect(column(page, "Done").getByTestId("card").filter({ hasText: "Write E2E test" })).toBeVisible();
  await observer.close();
});

test("API rejects unauthenticated and cross-user access", async ({ request, playwright }) => {
  expect((await request.get("/api/boards")).status()).toBe(401);

  const mk = async (tag: string) => {
    const ctx = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL });
    const res = await ctx.post("/api/auth/signup", {
      data: { name: tag, email: `${tag}-${Date.now()}@example.com`, password: "supersecret123" },
    });
    expect(res.status()).toBe(201);
    return ctx;
  };
  const alice = await mk("alice");
  const mallory = await mk("mallory");

  const created = await alice.post("/api/boards", { data: { title: "Private" } });
  expect(created.status()).toBe(201);
  const { board } = await created.json();

  expect((await mallory.get(`/api/boards/${board.id}`)).status()).toBe(404);
  expect((await mallory.delete(`/api/boards/${board.id}`)).status()).toBe(404);
  expect((await alice.post("/api/boards", { data: { title: "" } })).status()).toBe(400);

  await alice.dispose();
  await mallory.dispose();
});
