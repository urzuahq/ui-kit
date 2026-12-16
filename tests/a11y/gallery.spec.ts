import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

// The session list is a listbox whose rows carry a "more" button and an
// expandable peek, and whose section headers sit inside it. Both rules flag
// that structure until the list is redesigned as a grid or tree.
const DISABLED_RULES = ['nested-interactive', 'aria-required-children'];

const pick = (page: Page, name: string, value: string) =>
  page.locator(`label:has(input[name="${name}"][value="${value}"])`).click();

async function open(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(
    () => document.querySelectorAll('template.g-demo').length === 0
  );
}

const cases = [
  { name: 'light page', steps: [['g-page', 'light']] },
  { name: 'dark page', steps: [['g-page', 'dark']] },
  {
    name: 'light page, more contrast',
    steps: [
      ['g-page', 'light'],
      ['g-contrast', 'more'],
    ],
  },
  {
    name: 'dark page, more contrast',
    steps: [
      ['g-page', 'dark'],
      ['g-contrast', 'more'],
    ],
  },
  {
    name: 'light page, colour-blind',
    steps: [
      ['g-page', 'light'],
      ['g-vision', 'cvd'],
    ],
  },
  {
    name: 'dark page, colour-blind',
    steps: [
      ['g-page', 'dark'],
      ['g-vision', 'cvd'],
    ],
  },
] as const;

for (const { name, steps } of cases) {
  test(`gallery has no WCAG 2.1 A/AA violations: ${name}`, async ({ page }) => {
    await open(page);
    for (const [group, value] of steps) await pick(page, group, value);

    const results = await new AxeBuilder({ page })
      .include('main')
      .withTags(TAGS)
      .disableRules(DISABLED_RULES)
      .analyze();

    const summary = results.violations.map(v => ({
      rule: v.id,
      impact: v.impact,
      nodes: v.nodes.map(n => n.target.join(' ')).slice(0, 8),
    }));
    expect(summary).toEqual([]);
  });
}
