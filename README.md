# urzuahq UI kit

A framework-free UI kit for supervising agents: inboxes, approvals, review
queues and status pages. Design tokens are defined with
[Clafoutis](https://github.com/Dessert-Labs/clafoutis). Components are plain
CSS classes, plus small custom elements with no runtime dependencies where
they need behaviour.

**Gallery:** https://urzuahq.github.io/ui-kit/ shows every component in every
state, in dark and light, with a live keyboard map.

## Use it

Pin a release tag and take its assets. There's no npm package.

```html
<link rel="stylesheet" href="ui-kit.css" />
<!-- tokens + components -->
<script type="module" src="ui-kit.js"></script>
<!-- custom elements -->

<body class="uk-app">
  <!-- dark (default) -->
  <body class="uk-app" data-theme="light">
    <body class="uk-app" data-theme="auto">
      <!-- follows the OS -->
      <html data-vision="cvd">
        <!-- colour-blind diffs -->
      </html>
    </body>
  </body>
</body>
```

Release assets for each `vX.Y.Z`:

| Asset                      | What                                                                         |
| -------------------------- | ---------------------------------------------------------------------------- |
| `ui-kit.css`               | Tokens and every component class                                             |
| `ui-kit.js`, `ui-kit.d.ts` | ES module that defines the custom elements, with types                       |
| `css.tokens.css`           | Tokens only (custom properties, prefix `--uk-`)                              |
| `tailwind.preset.js`       | Tailwind v3 preset reading the `--uk-` variables                             |
| `tailwind.theme.css`       | Tailwind v4 `@theme` block reading the `--uk-` variables                     |
| `css.tokens.json`          | Dark, light, colour-blind and forced-colours values, plus the 14-state table |

You can fetch them directly
(`https://github.com/urzuahq/ui-kit/releases/download/v1.0.0/ui-kit.css`) or
use Clafoutis:

```json
{
  "repo": "urzuahq/ui-kit",
  "version": "v1.0.0",
  "files": {
    "ui-kit.css": "static/ui-kit.css",
    "ui-kit.js": "static/ui-kit.js",
    "css.tokens.json": "src/ui/tokens.json"
  }
}
```

`npx @clafoutis/cli sync` then writes the files into your repo, ready to
commit.

### Server-rendered first

Every component renders correctly from HTML alone, including a page Rust
serves with no JavaScript. The custom elements only add behaviour: ticking
timers, keyboard maps, hold-to-confirm and so on.

```html
<span class="uk-state" data-tone="needs">
  <span class="uk-glyph" data-state="needs-answer" aria-hidden="true"></span>
  <span class="uk-state__label">Needs answer</span>
  <span class="uk-state__timer">12m</span>
</span>

<!-- or, with ui-kit.js loaded -->
<uk-state-label
  state="needs-answer"
  since="-720"
  overdue-after="1800"
></uk-state-label>
```

## Tailwind

Clafoutis also writes the tokens for Tailwind. Every utility reads the live
`--uk-` variable, so themes, colour-blind, contrast and density modes keep
working. Load `tokens.css` alongside.

```css
/* Tailwind v4 */
@import 'tailwindcss';
@import './tailwind.theme.css';
@import './tokens.css';
```

```js
// Tailwind v3: tailwind.config.js
import ukPreset from './tailwind.preset.js';
export default { presets: [ukPreset], content: ['./src/**/*.html'] };
```

Class names follow the token path: `bg-bg-surface`, `text-text-muted`,
`bg-status-needs-tint`, `p-12`, `text-13`, `rounded-md`, `z-modal`. `dark:`
matches `data-theme="dark"`.

## Modes

All plain attributes, all from the same tokens: `data-theme` (`dark`,
`light`, `auto`), `data-vision="cvd"`, `data-contrast="more"` (also on when
the OS asks for more contrast), and `data-density="comfortable"`. Forced
colours map to system colours on their own.

## Content-Security-Policy

`script-src 'self'` and `style-src 'self'` are enough for the scripts and
styles. Icons are data-URL masks, so add `img-src 'self' data:`. Markup you
write yourself must not carry a `style` attribute under that policy.

## Principles

- **Label first.** Every state renders a word. Glyph shape is the second cue
  and colour the third.
- **WCAG AA.** `pnpm contrast` checks every pairing the components render,
  in all four modes, and runs in CI.
- **Quiet motion.** Only working loops. Needs-you pulses on arrival and then
  holds. `prefers-reduced-motion` freezes spinners into full rings.
- **One state model.** There are 14 states in a fixed precedence. See
  `src/states.ts` or `tokens.json`.

## Tooling

- **Size budget.** `pnpm size` (after `pnpm build`) measures `dist/ui-kit.js`,
  `dist/ui-kit.css` and `build/css/tokens.css`, raw and gzip, against
  `size-budget.json`. It exits 1 when a file is over. `make ci` runs it. Raise
  a budget in the same change that grows the bundle, and say why.
- **Accessibility.** `pnpm test:a11y` runs axe (WCAG 2.1 A and AA) over the
  built gallery's `main` in light and dark, with more contrast and with
  colour-blind hues. Run `pnpm site` first, and `pnpm exec playwright install
chromium` once. Any violation fails; a disabled rule needs a reason in
  `tests/a11y/gallery.spec.ts`.
- **Browser behaviour.** `pnpm test:browser` checks what a simulated DOM
  can't: the sheet at both widths, touch field sizes, `auto` theme values and
  a strict Content-Security-Policy. Run `pnpm site` first.
- **Screenshot diffs.** `pnpm test:visual` compares every gallery section, in
  both page themes at 1280px, with the baselines in
  `tests/visual/__screenshots__/`. Baselines only match when rendered in the
  Playwright image CI uses, so regenerate them with `make visual-update`
  (it runs the image for the installed Playwright version through Docker),
  review the changed PNGs, and commit them with the change. A local
  `pnpm test:visual` outside that image can differ in fonts alone.
- **Rust example.** [`examples/rust-status-page`](examples/rust-status-page)
  is an axum app that renders a status page from server-built HTML. CI builds
  it with `cargo build --locked`.

CI runs the browser checks in a `browser` job and the Rust build in a
`rust-example` job, both in parallel with `check`.

## Develop

```bash
make init       # pnpm install + pre-commit hook
make serve      # build the gallery and serve it on :4173
make tokens     # after editing tokens/*.json
make ci         # everything CI runs
```

See [AGENTS.md](AGENTS.md) for conventions and [ROADMAP.md](ROADMAP.md) for
phases.

## License

[MIT](LICENSE).
