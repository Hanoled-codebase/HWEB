import type { Page } from "@playwright/test";
import { expect, mockRequests, signIn, test } from "./support";

const schoolPath = "/dashboard/school/greenfield";

async function openSignatureCard(page: Page) {
  await signIn(page, "admin", { path: `/signin?callbackUrl=${encodeURIComponent(schoolPath)}` });
  await expect(page).toHaveURL(new RegExp(`${schoolPath}$`));
  await page.goto(`${schoolPath}/result-templates`);
  await page.getByRole("tab", { name: /Settings/ }).click();
  await expect(page.getByText("CEO signature", { exact: true })).toBeVisible();
}

async function scribble(page: Page, strokes: Array<Array<[number, number]>>) {
  // The dialog zooms in when it opens, so let its animations finish before measuring the canvas.
  const canvas = page.getByTestId("signature-canvas");
  await expect(canvas).toBeVisible();
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
    .map((animation) => animation.finished.catch(() => undefined))));
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Signature canvas is not on screen");
  for (const stroke of strokes) {
    await page.mouse.move(box.x + stroke[0][0], box.y + stroke[0][1]);
    await page.mouse.down();
    for (const [x, y] of stroke.slice(1)) await page.mouse.move(box.x + x, box.y + y, { steps: 6 });
    await page.mouse.up();
  }
}

test("an admin draws a CEO signature that is saved as a transparent PNG", async ({ page }) => {
  await openSignatureCard(page);
  const saved = page.getByRole("img", { name: "Saved CEO signature" });
  await expect(saved).toHaveCount(0);

  await page.getByRole("button", { name: "Draw signature" }).click();
  const dialog = page.getByRole("dialog", { name: "Draw CEO signature" });
  await expect(dialog).toBeVisible();
  const save = dialog.getByRole("button", { name: "Save signature" });
  await expect(save).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Undo" })).toBeDisabled();

  // A first stroke, one that gets undone, then a second stroke.
  await scribble(page, [[[40, 120], [90, 60], [130, 130], [180, 70], [240, 120]]]);
  await expect(save).toBeEnabled();
  await scribble(page, [[[60, 150], [260, 150]]]);
  await dialog.getByRole("button", { name: "Undo" }).click();
  await expect(save).toBeEnabled();
  await dialog.getByRole("button", { name: "Clear" }).click();
  await expect(save).toBeDisabled();

  await scribble(page, [[[40, 120], [90, 60], [130, 130], [180, 70], [240, 120]], [[70, 150], [230, 150]]]);
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(saved).toBeVisible();

  const image = await saved.evaluate(async (element: HTMLImageElement) => {
    // Fetching the file (rather than drawing the <img>) keeps the canvas readable.
    const bitmap = await createImageBitmap(await (await fetch(element.src)).blob());
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let inked = 0;
    for (let index = 3; index < data.length; index += 4) if (data[index] > 0) inked += 1;
    return {
      width: bitmap.width,
      height: bitmap.height,
      cornerAlpha: data[3],
      inked,
      pixels: canvas.width * canvas.height,
    };
  });
  expect(image.width).toBeGreaterThan(100);
  expect(image.height).toBeGreaterThan(20);
  expect(image.cornerAlpha).toBe(0); // transparent background, not a white box
  expect(image.inked).toBeGreaterThan(50);
  expect(image.inked).toBeLessThan(image.pixels * 0.6);

  const requests = await mockRequests();
  expect(requests.filter((request) => request.path === "/upload/image")).toHaveLength(1);
  const settingsSave = requests.filter((request) => request.method === "PUT" && request.path === "/result-settings/greenfield");
  expect(settingsSave).toHaveLength(1);
  expect(String(settingsSave[0].body.ceoSignatureUrl)).toContain("/__uploads/signature-1.png");

  // It survives a reload, and can be removed again.
  await page.reload();
  await page.getByRole("tab", { name: /Settings/ }).click();
  await expect(page.getByRole("img", { name: "Saved CEO signature" })).toBeVisible();
  const signatureCard = page.getByText("CEO signature", { exact: true }).locator("xpath=ancestor::div[contains(@class,'rounded-2xl')][1]");
  await signatureCard.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("img", { name: "Saved CEO signature" })).toHaveCount(0);
});

test("closing the signature pad discards the drawing", async ({ page }) => {
  await openSignatureCard(page);
  await page.getByRole("button", { name: "Draw signature" }).click();
  const dialog = page.getByRole("dialog", { name: "Draw CEO signature" });
  await scribble(page, [[[40, 100], [200, 140]]]);
  await expect(dialog.getByRole("button", { name: "Save signature" })).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Draw signature" }).click();
  await expect(page.getByRole("dialog", { name: "Draw CEO signature" }).getByRole("button", { name: "Save signature" })).toBeDisabled();
  expect((await mockRequests()).filter((request) => request.path === "/upload/image")).toHaveLength(0);
});
