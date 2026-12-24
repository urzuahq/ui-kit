import { expect, type Page, test } from '@playwright/test';

import { openPage } from './page';

const tokens = (page: Page): Promise<Record<string, string>> =>
  page.locator('#probe').evaluate(node => {
    const style = getComputedStyle(node);
    return Object.fromEntries(
      [
        '--uk-text-primary',
        '--uk-text-secondary',
        '--uk-border-strong',
        '--uk-field-border',
        '--uk-line-focus',
        '--uk-diff-add-text',
        '--uk-diff-del-sign',
      ].map(name => [name, style.getPropertyValue(name)])
    );
  });

const probe = '<p id="probe">Text</p>';

for (const scheme of ['light', 'dark'] as const) {
  for (const [name, contrast, attr] of [
    ['no other mode', 'no-preference', ''],
    ['more contrast from the device', 'more', ''],
    ['more contrast from the page', 'no-preference', 'data-contrast="more"'],
    ['contrast opted out', 'more', 'data-contrast="default"'],
    ['colour-blind hues', 'no-preference', 'data-vision="cvd"'],
  ] as const) {
    test(`auto matches ${scheme}: ${name}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, contrast });
      await openPage(page, probe, { html: `data-theme="${scheme}" ${attr}` });
      const want = await tokens(page);
      await page.unroute('**/fixture.html');
      await openPage(page, probe, { html: `data-theme="auto" ${attr}` });
      expect(await tokens(page)).toEqual(want);
      await page.unroute('**/fixture.html');
      await openPage(page, probe, {
        html: attr,
        attrs: 'class="uk-app" data-theme="auto"',
      });
      expect(await tokens(page)).toEqual(want);
    });
  }
}

test('text fields are at least 16px on a touch screen', async ({ browser }) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.goto('/');
  await page.waitForFunction(
    () => document.querySelectorAll('template.g-demo').length === 0
  );
  const small = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        'main .g-pane :is(textarea, select, input:not([type="checkbox"], [type="radio"], [type="range"], [type="hidden"]))'
      ),
    ]
      .filter(f => parseFloat(getComputedStyle(f).fontSize) < 16)
      .map(f => `${f.localName}.${f.className}`)
  );
  expect([...new Set(small)]).toEqual([]);
  await context.close();
});

test('meters draw under a policy without inline styles', async ({ page }) => {
  await page.addInitScript(() => {
    const blocked: string[] = [];
    Object.assign(window, { blocked });
    document.addEventListener('securitypolicyviolation', e =>
      blocked.push(e.violatedDirective)
    );
  });
  await openPage(page, '<div id="host"></div>', {
    csp: "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:",
  });
  await page.waitForFunction(() => !!customElements.get('uk-machine'));
  const widths = await page.evaluate(() => {
    const make = (tag: string, attrs: Record<string, string>): void => {
      const node = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      document.getElementById('host')!.append(node);
    };
    make('uk-usage-meter', { windows: '[{"name":"5h","used":0.5}]' });
    make('uk-machine', { name: 'build-02', status: 'online', cpu: '50' });
    make('uk-spend-meter', {
      budget: '50',
      spent: '25',
      breakdown: '[{"name":"a","amount":20},{"name":"b","amount":5}]',
    });
    const share = (bar: string, pseudo: string | null): number => {
      const node = document.querySelector(bar)!;
      const fill = parseFloat(getComputedStyle(node, pseudo).width);
      const whole = pseudo ? node : node.parentElement!;
      return Math.round((100 * fill) / whole.clientWidth);
    };
    const segments = [...document.querySelectorAll('.uk-spend__seg')].map(
      s => s.getBoundingClientRect().width
    );
    return {
      usage: share('.uk-usage__bar', '::after'),
      machine: share('.uk-machine-card__bar', '::after'),
      spend: share('.uk-spend__fill', null),
      split: Math.round(segments[0]! / segments[1]!),
    };
  });
  expect(widths).toEqual({ usage: 50, machine: 50, spend: 50, split: 4 });
  expect(await page.evaluate(() => Reflect.get(window, 'blocked'))).toEqual([]);
});
