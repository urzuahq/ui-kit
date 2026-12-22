---
Stable-Id: 01MAF9FSN2B0293X010AE4N4R3
Status: InProgress
Date: 2026-12-22
Author: beauwilliams
---

# 1 — A host page can set the session list's order and its rows stay still

## What

`<uk-session-list>` takes its order inside each section from the page (`compare`), regroups only when a row changes, keeps rows still while someone is answering in an open peek, and lets an option ask twice before it sends.

## Why

A page that embeds the kit had to patch `regroup` twice and handle option taps itself to get this. The first patch kept the page's own order. The second stopped a regroup from closing a phone's keyboard and disarming a "Tap again" button. Decision 4590 gave this repository an owner, and these are the first gaps it closes.

## Done means

- The order a page sets survives later changes, and `null` restores the built-in order. A test in `src/components/session-list/host-order.test.ts` shows it.
- A change inside a row causes no regroup, and one that arrives during an answer waits until focus leaves. Tests in the same file show it.
- An option with `data-confirm` sends on the second tap or key press, never the first. Tests in the same file show it.
- The embedding page uses the release that has this and drops its own patches.

> **Revision log**
>
> | Date       | Change                               | Class          |
> | ---------- | ------------------------------------ | -------------- |
> | 2026-12-22 | Initial record, under decision 4590. | **structural** |
