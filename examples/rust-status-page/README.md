# Rust status page

A small axum app that renders one status page as plain server HTML and styles
it with the kit. There is no template engine and no front-end build: the page is
built from structs in `src/main.rs`, and every value goes through an `esc`
function before it reaches the markup.

## Run it

```sh
cargo run
```

It listens on http://127.0.0.1:3000. Set `PORT` to change that.

By default the page loads `ui-kit.css` and `ui-kit.js` from the pinned release
`v1.10.0`. To use a local build instead, point `UI_KIT_DIR` at a folder that
holds both files (for example `_site/` after `pnpm site`) and the app serves
them from `/static/`:

```sh
UI_KIT_DIR=../../_site cargo run
```

Move the tag in `KIT_TAG` when you upgrade the kit.

## What it shows

- A session list with five states: needs answer, needs approval, failed,
  working and merged. Each row names its state in words.
- An approval card with the exact command and two decisions.
- A machine card list: online, degraded and offline, with CPU and a level word.
- A spend meter, with a plain-text fallback until `ui-kit.js` upgrades it.
- A log with a level word on every line.

Everything except the spend meter and the log's follow controls is complete
without JavaScript.

## Checks

```sh
cargo test
cargo clippy -- -D warnings
```

CI builds this folder with `cargo build --locked`, so commit `Cargo.lock` when
the dependencies change.
