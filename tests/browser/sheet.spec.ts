import { expect, type Page, test } from '@playwright/test';

import { openPage } from './page';

const body = `
  <div class="uk-sheet-layout">
    <main><button id="page">Page action</button>
      <button id="notes-open" data-sheet-open="notes">Notes</button>
      <p>Content</p></main>
    <uk-sheet id="notes"><dialog class="uk-sheet" aria-label="Notes">
      <div class="uk-sheet__head"><h2 class="uk-sheet__title">Notes</h2>
        <button class="uk-btn" data-sheet-close value="x">Close</button></div>
      <div class="uk-sheet__body"><textarea class="uk-textarea" aria-label="Note"></textarea>
        ${'<p>A line of notes.</p>'.repeat(60)}</div>
      <div class="uk-sheet__foot"><button class="uk-btn" data-sheet-close value="save">Save</button></div>
    </dialog></uk-sheet>
  </div>`;

const phone = { width: 390, height: 844 };
const computer = { width: 1280, height: 800 };
const isModal = (page: Page): Promise<boolean> =>
  page.locator('dialog').evaluate(d => d.matches(':modal'));

test('is a modal sheet on the bottom edge of a phone', async ({ page }) => {
  await page.setViewportSize(phone);
  await openPage(page, body);
  await page.click('#notes-open');
  expect(await isModal(page)).toBe(true);
  const box = (await page.locator('dialog').boundingBox())!;
  expect(box.width).toBe(390);
  expect(Math.round(box.y + box.height)).toBe(844);
  expect(box.y).toBeGreaterThanOrEqual(44);
  await expect(page.getByRole('button', { name: 'Save' })).toBeInViewport({
    ratio: 1,
  });
  const save = (await page
    .getByRole('button', { name: 'Save' })
    .boundingBox())!;
  expect(save.height).toBeGreaterThanOrEqual(44);
  await page.mouse.click(195, 10);
  await expect(page.locator('dialog')).toBeHidden();
  await expect(page.locator('#notes-open')).toBeFocused();
});

test('rises above an on-screen keyboard', async ({ page }) => {
  await page.setViewportSize(phone);
  await openPage(page, body);
  await page.click('#notes-open');
  await page.evaluate(() => {
    const view = window.visualViewport!;
    Object.defineProperty(view, 'height', { value: 508 });
    view.dispatchEvent(new Event('resize'));
  });
  const box = (await page.locator('dialog').boundingBox())!;
  expect(Math.round(box.y + box.height)).toBe(508);
  expect(box.y).toBeGreaterThanOrEqual(44);
});

test('is a panel beside a usable page on a computer', async ({ page }) => {
  await page.setViewportSize(computer);
  await openPage(page, body);
  await page.click('#notes-open');
  expect(await isModal(page)).toBe(false);
  const panel = (await page.locator('dialog').boundingBox())!;
  const main = (await page.locator('main').boundingBox())!;
  expect(panel.width).toBe(360);
  expect(panel.x + panel.width).toBe(1280);
  expect(panel.height).toBeLessThanOrEqual(800);
  expect(main.width).toBe(920);
  await page.click('#page');
  await expect(page.locator('#page')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toBeHidden();
});

test('keeps text and focus across 768px', async ({ page }) => {
  await page.setViewportSize(phone);
  await openPage(page, body);
  await page.click('#notes-open');
  await page.getByLabel('Note', { exact: true }).fill('Half a thought');
  for (const [size, modal] of [
    [computer, false],
    [phone, true],
  ] as const) {
    await page.setViewportSize(size);
    await expect.poll(() => isModal(page)).toBe(modal);
    const note = page.getByLabel('Note', { exact: true });
    await expect(note).toHaveValue('Half a thought');
    await expect(note).toBeFocused();
  }
});

test('covers the right edge without a layout', async ({ page }) => {
  await page.setViewportSize(computer);
  await openPage(page, body.replace('uk-sheet-layout', ''));
  await page.click('#notes-open');
  expect(await page.locator('dialog').boundingBox()).toEqual({
    x: 920,
    y: 0,
    width: 360,
    height: 800,
  });
});
