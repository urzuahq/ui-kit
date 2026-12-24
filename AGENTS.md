# AGENTS.md

Framework-free UI kit. Source is TypeScript and CSS. The outputs are plain
CSS and ES modules with no runtime dependencies, which a Rust-served HTML
page can load.

## Layout

- `tokens/`: DTCG JSON, the only place token values live. Suffixes choose
  the layer: `x.json` is light/base, `x.dark.json`, `x.cvd.json`,
  `x.cvd.dark.json`, `x.contrast.json`, `x.contrast.dark.json`,
  `x.comfortable.json` (density) and `x.forced.json`.
- `generators/`: Clafoutis plugins. `kit-css.ts` writes `build/css/tokens.{css,json}`;
  `kit-tailwind.ts` writes `build/tailwind/{preset.js,theme.css}`.
  `build/` is committed. Never edit it by hand.
- `src/tokens/`: the token loader, renderer and contrast checker (`pairs.ts`
  lists every fg/bg pairing).
- `src/states.ts`: the 14-state table (label, precedence, section, tone,
  glyph, motion).
- `src/components/<name>/`: `<name>.css`, plus `<name>.ts` and
  `<name>.test.ts` when it has behaviour.
- `src/ui-kit.css` and `src/index.ts`: entry points. Add every new component
  to both.
- `gallery/`: the docs and demo page, deployed to Pages from `main`.

## Rules

- This repository dogfoods urzua (urzuahq/urzua `ADR-116`; here `ADR-1`): plans, decisions, milestones, bugs and tasks are urzua records (`urzua new` with a type this repository declares, then `urzua check`). Track all work there; never open an issue in the code host's issue tracker. Leave issues a bot opened, such as a dependency-update dashboard, alone.
- Prefixes are `uk-` for classes and elements and `--uk-` for custom
  properties. Modifiers use `uk-x--y`, parts use `uk-x__part`, state uses
  `data-*`.
- Markup first: a component must look right from server HTML with no JS.
  Elements enhance light DOM. No Shadow DOM.
- Every state shows a text label. Never use colour alone.
- Use tokens only, never raw colours in component CSS (except `#fff`
  overlays on filled buttons).
- Motion: only working loops. Add a `prefers-reduced-motion` block for any
  animation. Nothing animates on keyboard actions.
- Single-letter shortcuts must check `isTyping(event)`.
- A new colour pairing goes into `src/tokens/pairs.ts`, then run
  `pnpm contrast`.
- Every state of a new component goes in the gallery, in both themes, via
  `<template class="g-demo">`.
- Don't name third-party products in this repo.

## Commands

- `make ci` runs everything CI runs. `make pre-commit` runs on every commit.
- `pnpm test` runs vitest with happy-dom. Tests sit next to the source.
- `make tokens` regenerates after editing `tokens/`. CI fails if `build/` is
  stale. `pnpm icons` regenerates the icon CSS from `scripts/icons.ts`.
- `make serve` serves the gallery on `:4173`. `?only=id1,id2` shows just those
  sections.

## Releases

Changes reach `main` through a pull request with its required checks passing.
Bump `package.json` and add a `CHANGELOG.md` section in it. After the merge,
tag `vX.Y.Z` on `main` and push the tag. `release.yml` attaches the assets. Consumers pin
tags. There's no npm publish.
