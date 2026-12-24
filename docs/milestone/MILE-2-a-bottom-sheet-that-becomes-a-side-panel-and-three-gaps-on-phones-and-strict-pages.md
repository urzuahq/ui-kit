---
Stable-Id: 01MAJZ574XB83H4KM90MT2JX78
Status: Done
Date: 2026-12-24
Author: beauwilliams
---

# 2 — A bottom sheet that becomes a side panel, and three gaps on phones and strict pages

## What

`<uk-sheet>` is a modal bottom sheet under 768px and a side panel beside the page above it. Text fields are 16px on touch screens, `data-theme="auto"` honours more contrast and colour-blind hues on a light device, and the usage, spend and machine components work under a Content-Security-Policy without inline styles.

## Why

A review of the kit at v1.14.0 for a page used mostly at 390px found all four. The dialog is always centred and modal. iOS zooms the page when a field under 16px takes focus. With `data-theme="auto"` on the root element, a light device that asks for more contrast got white secondary text on a light page. Three components wrote a `style` attribute, which a strict policy blocks, so their bars were empty.

## Done means

- The sheet is modal at 390px and leaves the page usable at 1280px, and crossing 768px while open keeps typed text and focus. `tests/browser/sheet.spec.ts` shows it.
- Every text field the kit styles computes to at least 16px on a touch screen. `tests/browser/modes.spec.ts` shows it.
- `auto` on a light device resolves to the same values as `light`, with more contrast and with colour-blind hues. The same file shows it.
- Under `style-src 'self'` the three components draw their bars with no policy violation. The same file shows it.
- A release carries all four.

> **Revision log**
>
> | Date       | Change                                                     | Class          |
> | ---------- | ---------------------------------------------------------- | -------------- |
> | 2026-12-24 | Initial record, at the maintainer's request on 2026-12-24. | **structural** |
> | 2026-12-24 | Done: v1.15.0 carries all four.                            | **structural** |
