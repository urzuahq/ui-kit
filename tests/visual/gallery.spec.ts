import fs from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

const html = fs.readFileSync(
  path.join(import.meta.dirname, '../../gallery/index.html'),
  'utf8'
);
const ids = [...html.matchAll(/<section\b[^>]*>/g)]
  .map(m => m[0])
  .filter(tag => /class="g-section"/.test(tag))
  .map(tag => /\sid="([^"]+)"/.exec(tag)?.[1])
  .filter((id): id is string => !!id);

const themes = ['light', 'dark'] as const;

test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });

test('finds the gallery sections', () => {
  expect(ids.length).toBeGreaterThan(0);
});

for (const theme of themes) {
  test.describe(`${theme} page`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(
        ([key, value]) => localStorage.setItem(key!, value!),
        ['g-page', theme]
      );
      await page.goto('/');
      await page.waitForFunction(
        () => document.querySelectorAll('template.g-demo').length === 0
      );
      await page.evaluate(() => document.fonts.ready);
    });

    for (const id of ids) {
      test(id, async ({ page }) => {
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(page.locator(`.g-section[id="${id}"]`)).toHaveScreenshot(
          `${id}-${theme}.png`
        );
      });
    }
  });
}
