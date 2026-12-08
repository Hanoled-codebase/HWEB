import { expect, mockRequests, signIn, test } from "./support";

test("creates and shares a room, then recovers a committed result after a lost response", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const uncaught: string[] = [];
  page.on("pageerror", (error) => uncaught.push(error.message));

  await signIn(page, "pupil");
  await expect(page).toHaveURL(/dashboard\/school\/greenfield/);
  await page.getByRole("button", { name: "Challenge a Friend", exact: true }).click();
  const create = page.getByRole("dialog", { name: "Challenge Friends" });
  await expect(create).toBeVisible();
  await create.getByLabel("Challenge Title").fill("Practice friends");
  await create.getByRole("button", { name: /Create (Challenge |Multiplayer )?Room/i }).click();

  const lobby = page.getByRole("dialog", { name: "Practice friends" });
  await expect(lobby).toBeVisible();
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const box = await lobby.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    const copy = await lobby.getByRole("button", { name: "Copy invite link" }).boundingBox();
    expect(copy!.width).toBeGreaterThanOrEqual(44);
    expect(copy!.height).toBeGreaterThanOrEqual(44);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press("Tab");
  expect(await lobby.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  const invite = await lobby.getByRole("textbox", { name: "Invite link", exact: true }).inputValue();
  await expect(lobby.getByRole("textbox", { name: "Invite link", exact: true })).toHaveValue(/\/challenge\/HNL-FRIEND12$/);
  await lobby.getByRole("button", { name: "Copy invite link" }).click();
  await expect(lobby.getByText(/Link copied|Link selected/)).toBeVisible();
  const refresh = lobby.getByRole("button", { name: "Refresh standings" });
  await expect(refresh).toBeEnabled();
  const [standings] = await Promise.all([
    page.waitForResponse((response) => response.request().method() === "GET" &&
      new URL(response.url()).pathname.endsWith("/portal/challenges/invite/HNL-FRIEND12")),
    refresh.click(),
  ]);
  expect(standings.ok()).toBe(true);
  await page.goto(invite);
  await expect(lobby).toBeVisible();

  let dropped = false;
  await page.route("**/portal/challenges/invite/HNL-FRIEND12/submit", async (route) => {
    if (route.request().method() !== "POST" || dropped) {
      await route.continue();
      return;
    }
    dropped = true;
    const committed = await route.fetch();
    await route.fulfill({ response: committed, status: 503, json: { error: "Score confirmation lost." } });
  });
  await lobby.getByRole("button", { name: "Open ranked turn" }).click();
  for (let i = 1; i <= 5; i++) {
    await expect(page.getByText(`Question ${i} of 5`)).toBeVisible();
    await page.getByRole("button", { name: "A First answer" }).click();
  }
  await expect(page.getByRole("alert")).toContainText("Score confirmation lost.");
  await expect(page.getByRole("heading", { name: "Score saved" })).toHaveCount(0);
  await page.getByRole("button", { name: "Retry saving score" }).click();
  await expect(page.getByRole("heading", { name: "Score saved" })).toBeVisible();
  await page.getByRole("button", { name: "View room standings" }).click();
  await expect(lobby.getByText("320 pts")).toBeVisible();

  await page.reload();
  await expect(lobby.getByText("320 pts")).toBeVisible();
  await expect(lobby.getByText("Your ranked turn is saved.")).toBeVisible();
  await lobby.getByRole("button", { name: "Close challenge room" }).click();
  await page.getByRole("tab", { name: "CBT Boards" }).click();
  await expect(page.getByText("Your overall rank is #1.")).toBeVisible();

  const requests = await mockRequests();
  const submissions = requests.filter((request) => request.path.endsWith("/HNL-FRIEND12/submit"));
  expect(submissions).toHaveLength(2);
  expect(submissions[0].body).toEqual(submissions[1].body);
  expect(uncaught).toEqual([]);
});
