# Changelog

## v1.15.0

- `<uk-sheet>`: a modal bottom sheet under 768px and a side panel from 768px
  up.
  - The sheet stays above the on-screen keyboard and the home indicator. The
    panel is non-modal, so the page beside it stays usable.
  - Inside `.uk-sheet-layout` the panel takes its own column
    (`--uk-sheet-width`, 360px by default). Elsewhere it covers the right edge.
  - Crossing 768px while it is open keeps focus and typed text.
  - `[data-sheet-open="id"]` toggles it, `[data-sheet-close]` closes it, and
    opening one sheet closes any other. Fires `uk-close` like `<uk-dialog>`.
- Text fields are 16px on touch screens, so iOS no longer zooms the page when
  one takes focus. New token: `--uk-text-16`.
- Fix: `data-theme="auto"` on a light device kept the dark values for more
  contrast and for colour-blind hues. On the root element that put white
  secondary text on a light page.
- Fix: `<uk-usage-meter>`, `<uk-spend-meter>` and `<uk-machine>` draw
  their bars under a Content-Security-Policy without inline styles.
- Size budgets are raised for the sheet and the `auto` theme modes.
- ui-kit is now under the MIT license.

## v1.14.0

- Session list:
  - `list.compare = (a, b) => …` sets the order inside every section, and
    `null` brings back the built-in one. The sections keep their places.
  - Rows are regrouped only when a row is added, removed or changed, not for
    every change inside one, such as a character counter.
  - Rows also stay still while focus is on a button in the open peek, so an
    armed button isn't blurred and disarmed.
  - An option with `data-confirm` in a `data-send-on-pick` peek asks twice, by
    tap or number key, then sends. It keeps its number while armed.

## v1.13.0

- PR panel:
  - `data-pr="approval"` is a "Needs your approval" state, separate from
    `changes` (changes requested). Both show a text line in the panel, and
    `<uk-pr-badge state="approval">` reads "needs approval".
  - Tabs follow the ARIA tabs pattern: generated ids, `aria-controls`, a
    roving tabindex, Left/Right/Home/End, and a `uk-tab` event.
  - Check rows move with J/K or Up/Down and fire `uk-check` on Enter or click.
- Review queue: `<uk-review>` items and a `<uk-pr>` element join the existing
  J/K/Enter queue. `.uk-review` markup still works.
- Batch approval:
  - `fixed` lists have no checkboxes.
  - After the hold, the bar shows "Submitting…" until `confirm()` or
    `fail(message)` is called on the `uk-batch` detail or the element. After
    a failure the hold can be retried.
  - `optimistic` keeps the old behaviour, which confirms at once.
- Any approval kind:
  - `data-subject-kind` (merge, deploy, status, …) and `data-subject` let
    "Always allow" work without a command. The rule comes from the target
    (`acme/api#142` gives `acme/api#*`) and is scoped to the kind, and the
    decision line names the kind.
  - `auditRow()` takes `kind` and `subject`.
  - `kindLabel()` and `subjectPattern()` are exported.
- `<uk-item-cost amount="0.42" estimate>`: a per-item cost ("≈$0.42",
  "12.4K tokens", "<$0.01", "No estimate") with a screen-reader label.
- Counter badge: `.uk-counter` and `<uk-counter-badge count max label tone>`
  show "99+" above `max` and hide zero unless asked. The accessible name
  keeps the true count.
- Tab title: `createTabTitle()` and `<uk-tab-title count>` put "(3) " in front
  of the page title without stacking, even over a count another writer set,
  and restore it.
- Risk: `riskLevel()` maps booleans, two-level words (risky/safe, high/low)
  and 0–1 scores onto the three levels. `<uk-state-label risk="safe">`
  accepts them directly. A two-level source uses only `risk-high` and
  `risk-low`.
- Hold button and two-step: a `<uk-hold-button>` around a `data-confirm`
  button arms on the first press, and only a hold while armed fires `uk-hold`
  then `uk-confirm`. A click can't confirm it. `disarm()` is exported.
- Session peek:
  - Send or an option inside `<uk-hold-button>` acts only on a full hold.
  - A peek without a reply box gets a Send button.
  - `data-send-on-pick` sends as soon as an option is tapped, still through
    the undo window.
- Phone: under `.uk-phone`, session rows, the row menu, the "… N more"
  toggle and peek controls get 44px touch targets.
- Fix: a hidden status glyph showed as an empty circle beside risk labels.
  Hidden glyphs are now removed from the layout.

## v1.12.0

- Copy: when the browser refuses the clipboard (an unfocused page or a
  denied permission), `data-copy` falls back to a selection copy. If that
  fails too, or `data-copy-from` points at nothing, the button shows
  `data-state="failed"` and reads "Copy failed" (or `data-failed-label`) for
  three seconds. `copyText()` and `markCopyFailed()` do the same from script.
- SessionList, under live updates:
  - A row that changes section keeps keyboard focus.
  - While you type a reply, rows hold still and regroup when you leave the
    field. The text and caret are kept.
  - Undo brings back a cleared or removed row that was alone in its section.
    It used to be lost.
  - Rows only move when their place changes.
- SessionList empty state: "No sessions", or "Nothing in Ready for review"
  under a `filter`. A `.uk-session-list__empty` element inside the list
  supplies your own text.
- ApprovalCard: moving a card no longer locks it again or closes the rule
  being edited. A long command scrolls inside the card
  (`--uk-approval-code-height`, 240px by default) and can be reached with Tab. Long paths wrap.
- QuestionCard: options that stream in after the card appears are numbered
  and become toggle buttons. Long questions, labels and paths wrap.
- CommandPalette: items added while it is open are filtered as they land.
  It adds a "No matches" message when the page has none. Long metadata is
  cut with an ellipsis.
- Keyboard map: no shortcut fires while an input method is composing. Enter
  that confirms a candidate no longer sends a reply, runs a command or
  allows an approval.
- Gallery: a "Real-world content" section with long titles, a long tail, 11
  options, a 40-line command, empty lists, a busy palette and a live-update
  button.
- Contrast check: 1200 pairs.

## v1.11.0

- Toast placement: `<uk-toast-region position="top-end">` (or
  `data-position`) takes `top` or `bottom` with `start`, `center` or `end`.
  `--uk-toast-inset` sets the gap to the viewport edges and
  `--uk-toast-offset` adds to the anchored edge. `toast({ position })` places
  a region it creates.
- Code and prose: `.uk-code` (a bare block, now global rather than part of
  the approval card), `.uk-codeblock` with a file-name head and actions,
  `.uk-code-inline`, and `.uk-prose`, which styles plain server HTML:
  headings, lists, quotes, inline code, `pre` and tables.
- Buttons: `.uk-btn--go` for the proceed action (new `--uk-go-fill` tokens),
  `data-state="armed"` and `data-state="copied"`. `data-confirm="Press
again to stop"` makes a two-step button that arms, fires `uk-confirm` on
  the second press, and disarms after four seconds, on Esc or on blur.
  `data-copy` and `data-copy-from` copy text and show "Copied" with a check.
  `arm()` and `markCopied()` do the same from script.
- Risk: `<uk-state-label state="risk-high">` (also `risk-medium` and
  `risk-low`) shows "High risk" and three, two or one filled bars.
- `ui-kit.js` carried two `sourceMappingURL` comments. It now has one, and
  `pnpm size` fails the build unless exactly one comment points at a map that
  ships. `ui-kit.js.map` has been a release asset since v1.0.0.
- Contrast check: 1182 pairs.

## v1.10.0

- `<uk-state-label state="tag" label="queued">` (or `.uk-state[data-tone="tag"]`
  in server HTML) shows a freeform word such as queued, medium or waiting as
  a neutral tag: no glyph, no tone, still with an optional timer.
- Toasts take a `link` option (`{ label, href, target }`), rendered as an
  anchor. A new tab gets `rel="noopener"`.
- Toasts report when they leave: an `onDismiss(reason)` option and a
  bubbling `uk-toast-dismiss` event, each with the reason (`timeout`,
  `close`, `action`, `link` or `api`). `dismiss()` takes an optional reason.
- `<uk-segmented value="needs">` pre-selects a radio from an attribute, and
  follows later changes to it.
- Forms (v1.6.0) and the disclosure (v1.7.0) already cover styled,
  accessible inputs, selects, textareas and `<details>`.

## v1.9.0

Tooling:

- `pnpm size` checks `dist/ui-kit.js`, `dist/ui-kit.css` and
  `build/css/tokens.css` (raw and gzip) against `size-budget.json` and runs in
  `make ci`.
- `pnpm test:a11y` runs axe (WCAG 2.1 A and AA) over the built gallery in
  light, dark, more-contrast and colour-blind modes. `pnpm test:visual` diffs
  every gallery section in both page themes against committed baselines;
  `make visual-update` regenerates them in the pinned Playwright image. CI runs
  both in a new `browser` job, in parallel with `check`.
- `examples/rust-status-page` is an axum app that serves a status page built
  from server HTML (sessions, approval, machines, spend, log), with a
  `rust-example` CI job.
- Accessibility fixes the new check found: light-theme muted, accent, done,
  needs and merged text and dark-theme merged text are slightly stronger so
  text on tinted backgrounds reaches 4.5:1; settled session rows, decided
  approvals, answered and sent question cards and offline machines now step
  back with the muted text colour instead of opacity; the locked approval
  actions carry `aria-disabled` while locked; the attention badge and hub tile
  take their names from their visible text; the question card no longer sets
  `aria-multiselectable` on a plain list; command palette group headings are
  presentational; the disabled input group keeps its prefix legible; line
  numbers in diffs use the muted text colour.
- Known gap: the session list is a listbox holding headers, toggles and
  row buttons, so the `nested-interactive` and `aria-required-children`
  checks are off for now. It needs a grid or tree model.

## v1.8.0

Agent surfaces:

- `<uk-transcript>` shows user and agent turns, a folded "Thought for 12s",
  tool calls that open to their input and output and say how they ended
  (Running, Succeeded, Failed, Denied), and the files each turn touched. It
  follows the tail at the bottom; scrolled up, "Jump to latest · N new"
  counts new turns. `addTurns()` batches announcements. `j`/`k` move between
  turns and `e` opens the focused tool call.
- `<uk-log>`: monospace lines with times and level words, line numbers, a
  Following/Paused toggle, wrap, a filter that marks matches, a level
  filter, a `max-lines` cap and copy. `write()` takes text or line objects
  and paints once per frame.
- `<uk-composer>`: a growing reply box. Mod+Enter sends. It has attachments
  as chips, a slash-command list, a character count, a `sending` state and
  `hold` for hold-to-send. It fires `uk-send`.
- `.uk-session-header`: agent, state, task, branch, machine, PR, elapsed
  time and actions. It wraps on narrow widths.
- `<uk-machine>` / `.uk-machine-card`: Online, Degraded or Offline with
  "Last seen", CPU, memory and disk with level words, and running sessions.
- `<uk-spend-meter>`: spend against budget, "Over budget by", and a
  per-agent breakdown in the chart palette with a text legend.
- `<uk-sparkline>`: an inline SVG trend with a spoken summary (last, min,
  max, rising or falling).
- `.uk-timeline`: session events with time, glyph, title and detail.
- `<uk-file-tree>`: a tree with A/M/D/R status words, folder counts, full
  keyboard support and `uk-select`.
- Contrast check: 1080 pairs.

## v1.7.0

Building blocks:

- `<uk-tooltip>` and `[data-tooltip]`: shows after 500ms of hover or at once
  on focus, and hides on Esc, blur or leave. Text only.
- `<uk-popover>` uses the native `popover` attribute, with a fallback, and
  flips above its trigger when there's no room below.
- `<uk-menu>` is a menu button with roving focus, typeahead, checkbox and
  radio items, group labels, shortcuts, disabled items and a destructive
  item. It fires `uk-select`.
- `<uk-dialog>` wraps the native modal `<dialog>` in three sizes, opens from
  `[data-dialog-open]` triggers and returns focus. The confirm kind can
  require a typed phrase. It fires `uk-close`.
- `<uk-tabs>` (classes `.uk-tabset`, `--underline`, `--pill`) gives roving
  focus, automatic or `manual` activation and count badges. The selected tab
  renders from server HTML.
- Feedback: skeleton, empty state, banners in four tones (icon and tone
  word, optional action and dismiss), progress bar and ring.
- `<uk-table>`: sticky header, dense rows, numeric columns, sortable headers
  with `aria-sort`, and row selection with a mixed header box. It fires
  `uk-selection`.
- Breadcrumb, pagination, avatar stack with a +N chip, disclosure and
  accordion, and divider.
- `openLayer` and `place` helpers for Esc layers and fixed positioning with
  a flip.

Fixes:

- The checkbox from v1.6.0 is renamed from `.uk-check` to `.uk-checkbox`,
  because `.uk-check` already styles PR checks.
- Clafoutis 1.4.2: no false deprecation warning for the custom `css`
  generator.
- Contrast check: 1008 pairs.

## v1.6.0

Forms:

- `<uk-field>` links a label, hint and error to its control, and checks the
  value with the browser's rules when you leave it. Messages come from
  `data-error-*` attributes. `.uk-form`, `.uk-form--inline` and
  `.uk-fieldset` lay forms out.
- Inputs, input groups (icon, text, kbd or button adornments), textareas and
  selects share one look in three sizes, with hover, focus, read-only,
  disabled and invalid states. `<uk-textarea>` grows with its text and
  counts characters when it has a `maxlength`.
- Checkboxes (including mixed), radios and switches are native inputs with a
  label and an optional description. A switch can show the words On and Off.
- `<uk-slider>` fills its track and keeps a value label in step.
- `<uk-search>` clears with a button or Esc, focuses on `/`, and fires a
  debounced `uk-search`.
- `<uk-combobox>` filters a server-rendered list, works by keyboard and
  mouse, holds several values as chips with `multiple`, and posts its values
  through hidden inputs.
- Every error shows an icon and text. Contrast check: 870 pairs.

## v1.5.0

Tokens:

- Layers (`--uk-z-*`, raised to tooltip), opacity steps, line widths
  (hairline, thick, focus), breakpoints, control sizes (sm, default, lg),
  row height and icon sizes.
- Field colours (`--uk-field-bg`, `-border`, `-border-hover`,
  `-placeholder`). Field borders reach 3:1 against the field and the page.
- Chart palettes: eight categorical colours that stay distinct for
  colour-blind readers, each at least 3:1 on canvas and surface, plus a
  five-step sequential ramp.
- Higher contrast: `x.contrast.json` and `x.contrast.dark.json` layers.
  They apply with `data-contrast="more"`, or automatically when the OS asks
  for more contrast (opt out with `data-contrast="default"`). `@scope` makes
  the nearest `data-theme` win, so nested themes stay correct.
- Density: the `x.comfortable.json` layer applies with
  `data-density="comfortable"`.
- The contrast check covers dark and light, colour-blind and
  higher-contrast: 804 pairs.
- Icons: 50 CSS-mask icons on a 24px grid (`.uk-icon[data-icon]`), with
  `ICON_NAMES` exported. `pnpm icons` regenerates them.
- Tailwind: a second Clafoutis plugin writes `tailwind.preset.js` (v3) and
  `tailwind.theme.css` (v4). Both point at the live `--uk-` variables, and
  `dark:` matches `data-theme="dark"`. Both files are release assets and
  package exports.
- Components use the layer and opacity tokens instead of raw numbers.
- Gallery: the page is light by default, with its own Light/Dark switch,
  plus Contrast and Density switches. New sections cover modes, icons,
  chart palettes and Tailwind.

## v1.4.0

Phone:

- PhoneInboxCard: inside `.uk-phone`, the question and approval cards use a
  17px body and 44px targets, stack their actions full width, and hide key
  hints while keeping option numbers. The command stays inline in mono.
  `.uk-lock` is the lock-screen notification of the same item, with up to
  two actions.
- Hold-to-send: QuestionCard options and its Send button inside
  `<uk-hold-button>` now act only on a full hold, like ApprovalCard
  decisions.
- HubTile: a square showing how many need you, the session that has waited
  longest, eight pips (loudest first, "+N" past eight) and a glow in the
  most urgent tone. A tap fires `uk-open` for the first waiting session.
  `summariseHub()` is exported.

## v1.3.0

Attention:

- AttentionBadge: "← 2 need you" with the jump shortcut, or "All clear".
  With `tab-title` it keeps "(N)" at the front of the tab title. It flashes
  once when the count rises and fires `uk-latest-needs` on click.
  `titleWithCount()` is exported for servers and other surfaces.
- AttentionRing: `data-attention` (or `="needs"`) puts a 2px ring with a
  soft glow on a waiting pane. `flash(el)` plays one 0.6s flash, and
  nothing under reduced motion.
- CommandPalette: 640px with a 14px radius. Hover is a 4% fill and the
  keyboard selection is the 12% accent. It also filters, with `s:` for
  state (id, section or tone), `a:` for agent, `m:` for machine and `#` for
  PR, showing chips and a match count. mod+K and `uk-palette` open it,
  mod+/ jumps to the shortcut sheet, and Enter fires `uk-command`.
  `parseQuery` and `matchesQuery` are exported.
- NotificationFeed: a 2.5px rail on unread items, mod+1–9 hints while the
  modifier is held, mark all read, and `uk-unread` counts. Replies show
  their delivery in words: Queued, Delivered, Read or Not sent.
- AmbientStrip: state glyphs loudest first, a needs count and a summary in
  words. It merges into one bar when every session is working, peeks after
  400ms, and has an edge variant.

## v1.2.0

Where we lead:

- HoldButton: wraps any button so it decides only after a 600ms hold
  (pointer, Space or Enter). A conic ring shows the progress. Releasing
  early does nothing, and a plain click never counts. Fires `uk-hold`.
- Always allow shows its rule: an ApprovalCard with a `.uk-policy` block
  opens the rule on the first press. The pattern is suggested from the
  command, the scope and expiry are chosen, and a line names the recent
  commands the pattern would also allow. The second press (or mod+↵)
  saves it, Esc backs out, and `uk-decision` carries `policy`.
- Decision buttons inside `<uk-hold-button>` need the hold, so Bypass can
  be hold-to-confirm.
- UsageMeter: "5h 6% · 3h43m │ 7d 37% · 5d20h", with "getting close" and
  "near limit" in words. Container queries drop the bars and resets, then
  fold the later windows into a "+N" chip. It sits in the ApprovalCard
  footer.
- BatchApprovalBar: approves every request matching one rule with a single
  hold. Requests can be unticked, the count follows, and `uk-batch` /
  `uk-batch-dismiss` report the outcome.
- Audit trail: `.uk-audit` rows show when, who, the decision, the exact
  input, and how it was decided (a key, a hold, or the rule). `auditRow()`
  builds one row from a decision.
- `commandPattern`, `matchesPattern`, `describeMatches` and `readPolicy` are
  exported.

## v1.1.0

Review and merge:

- ReviewCard and ReviewQueue: one queue of finished work across agents.
  Each card shows the verdict, risk, evidence and diff stat. J/K move, W
  walks through, F applies fixes, Enter opens the PR.
- PrBadge: the PR number plus a word, tinted by the loudest PR. Several
  PRs collapse to "3 PRs · 1 failing".
- PrPanel: the header is tinted by PR state, and Changes / Checks tabs
  sit below it. Blocking checks disable Merge. F fixes, mod+⇧M merges,
  mod+⇧A archives, and `auto-archive` archives after a merge.
- DiffView: parses unified diffs and shows them unified or split, with
  hunk headers in the working tint. Generated and test files start
  collapsed. Base and turn pickers emit `uk-diff-source`. `c` comments on
  a line, and mod+↵ sends every pending comment as one `uk-comments`
  event.
- `parseUnifiedDiff`, `splitRows` and `fileKind` are exported.

## v1.0.0

Inbox:

- SessionList sorts rows into fixed sections (Pinned, Needs you, Ready for
  review, Working, Completed, More). Needs you is a tinted box with the
  oldest waiting first. The order holds still for 1.5s after any press.
- SessionRow comes in compact and comfortable densities. Unread shows by
  weight and a dot, the question text is in the needs colour, the summary
  fades out, settled rows dim, and holding the modifier shows digit hints.
- New components:
  - CountHeader: counts that filter the list
  - PeekPanel: inline, and carried by ↑/↓
  - QuestionCard: numbered options, multi-select, undo, collapse
  - ApprovalCard: kind label, agent, input lock, keys on its buttons, and
    a decided line saying who and when
  - UndoBar: 2s window, Esc to undo
  - ShortcutSheet
- The keyboard map is exported as `KEYMAP`:
  - J/K or ↑/↓ move, 1–9 pick, Enter confirms, Space peeks
  - Esc works in layers
  - E clears, ⌫⌫ removes
  - mod+1–9 jumps to a row; mod+⇧U jumps to the latest needs-you, ⌃mod+U
    sends a session to the back of the queue
  - mod+⇧M merges, mod+⇧A archives, mod+K opens the palette, mod+/ opens
    the shortcut sheet
- The gallery has a live inbox demo with keymap highlighting and an event
  log.

## Foundation (unreleased)

- Tokens are defined as DTCG JSON and generated by a Clafoutis plugin into
  `tokens.css` and `tokens.json`. Dark is the default, with light,
  colour-blind (diffs) and forced-colours modes.
- A WCAG AA contrast checker covers every pairing the components render, in
  all four modes.
- New components: StatusGlyph (14 states, CSS masks, reduced-motion
  variant), StateLabel (with ticking age and overdue), Kbd and KeyHint,
  Toast, SegmentedControl, buttons and chips.
- The gallery deploys to GitHub Pages. CI runs format, lint, types,
  contrast, tests and build.
