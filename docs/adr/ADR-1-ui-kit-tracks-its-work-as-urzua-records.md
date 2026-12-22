---
Stable-Id: 01MACXBY4BHTHE81JYPQP92EZ4
Status: Proposed
Date: 2026-12-21
Author: beauwilliams
Deciders: beauwilliams
---

# 1 — ui-kit tracks its work as urzua records

## Context

ui-kit's work lived in `ROADMAP.md`, `CHANGELOG.md` and conversation, with no decision or planned work
recorded where a tool can check it. The urzuahq repositories dogfood urzua: urzua's `ADR-116`, which the
maintainer agreed in chat on 2026-12-21 (decision 4464; its acceptance is pending in urzuahq/urzua#903), says each one tracks its work as urzua records and never as
code-host issues, and states that in its `AGENTS.md`. ui-kit was the one urzuahq repository without an urzua
configuration, so the rule could not apply to it. On 2026-12-21 the maintainer decided that ui-kit adopts
urzua (decision 4466, relayed by the org orchestrator).

## Options considered

| Option                                                                                                                                       | Pros                                                                                              | Cons                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| A. Adopt urzua with the smallest configuration: the built-in `adr` and `milestone` profiles from `urzua init --types adr,milestone` (chosen) | Decisions and planned work become checked records; the urzuahq rule applies; one command wrote it | Two types only: a found defect is a milestone until a `bug` type is declared |
| B. Keep ui-kit outside urzua, with a note in `AGENTS.md` naming where its work is tracked                                                    | Nothing to adopt                                                                                  | Contrary to decision 4466; the work stays unchecked                          |

## Decision

In the context of urzuahq's repositories, which track work as urzua records (urzua `ADR-116`), facing
ui-kit with no urzua configuration, the maintainer decided (decision 4466) and this record proposes
option A: ui-kit adopts urzua with the `adr` and `milestone` profiles that `urzua init` writes, and its
`AGENTS.md` carries the urzuahq dogfooding text. The aim is that ui-kit's decisions and planned work are
records a tool checks, accepting that more types (a `bug` type, for one) are added only when a record
needs them. Accepting this record is the maintainer's act.

## Consequences

- `.urzua/config.yaml`, `.urzua/templates/` and `docs/adr`, `docs/milestone` exist; `urzua check docs/`
  passes.
- `AGENTS.md` carries the dogfooding text: new work is a record, never a code-host issue. Product names are left out of the text, as this repository's rules ask.
- `ROADMAP.md` is not migrated here. Each item becomes a milestone when its work starts.
- No CI gate runs `urzua check` yet; adding one is separate work.

> **Revision log**
>
> | Date       | Change                                                                                                                                                                                                                       | Class          |
> | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
> | 2026-12-21 | Filed `Proposed` with the adoption. **Why:** decision 4466, the maintainer, relayed by the org orchestrator on 2026-12-21: "the user wants urzua adopted in urzuahq/ui-kit ... the smallest config that passes urzua check". | **structural** |
