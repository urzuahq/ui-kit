import type { Page } from '@playwright/test';

/** Serves `body` as its own page, so no gallery styles or scripts take part. */
export async function openPage(
  page: Page,
  body: string,
  { attrs = 'class="uk-app"', html = '', csp = '' } = {}
): Promise<void> {
  await page.route('**/fixture.html', route =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      headers: csp ? { 'content-security-policy': csp } : {},
      body: `<!doctype html><html lang="en" ${html}><head>
        <meta name="viewport" content="width=device-width, viewport-fit=cover">
        <title>Fixture</title><link rel="icon" href="data:,">
        <link rel="stylesheet" href="/ui-kit.css">
        <script type="module" src="/ui-kit.js"></script>
        </head><body ${attrs}>${body}</body></html>`,
    })
  );
  await page.goto('/fixture.html');
}
