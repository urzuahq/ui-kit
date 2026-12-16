SHELL := /bin/bash
# Load NVM and the Node version from .nvmrc when NVM is installed.
NODE := export NVM_DIR="$${NVM_DIR:-$$HOME/.nvm}"; [ -s "$$NVM_DIR/nvm.sh" ] && . "$$NVM_DIR/nvm.sh" && nvm use >/dev/null 2>&1; true

.PHONY: help init install tokens build site serve test size a11y visual visual-update contrast lint-check lint-fix format-check format-fix type-check check-all fix-all ci pre-commit clean

help:
	@echo "Usage: make [target]"
	@echo ""
	@echo "Setup:"
	@echo "  make init         - install dependencies and the pre-commit hook"
	@echo ""
	@echo "Build:"
	@echo "  make tokens       - format tokens/ and regenerate build/css with Clafoutis"
	@echo "  make build        - bundle dist/ui-kit.{js,css,d.ts}"
	@echo "  make site         - build the gallery into _site/"
	@echo "  make serve        - build and serve the gallery on :4173"
	@echo ""
	@echo "Checks:"
	@echo "  make test         - unit tests (vitest + happy-dom)"
	@echo "  make contrast     - WCAG AA check over every token pairing"
	@echo "  make size         - bundle sizes against size-budget.json (run make build first)"
	@echo "  make a11y         - axe over the built gallery (run make site first)"
	@echo "  make visual       - screenshot diffs against tests/visual baselines (run make site first)"
	@echo "  make visual-update - regenerate baselines inside the pinned Playwright image"
	@echo "  make check-all    - lint + format + type-check"
	@echo "  make fix-all      - lint fix + format fix"
	@echo "  make ci           - everything CI runs"
	@echo ""
	@echo "  make clean        - remove node_modules, dist, _site"

init:
	$(NODE) && pnpm install

install: init

tokens:
	$(NODE) && pnpm clafoutis format --tokens tokens && pnpm tokens

build:
	$(NODE) && pnpm build

site: build
	$(NODE) && pnpm site

serve: site
	cd _site && python3 -m http.server 4173 --bind 127.0.0.1

test:
	$(NODE) && pnpm test

contrast:
	$(NODE) && pnpm contrast

size:
	$(NODE) && pnpm size

a11y: site
	$(NODE) && pnpm test:a11y

visual: site
	$(NODE) && pnpm test:visual

# Baselines must come from the same image CI runs in, or fonts differ.
visual-update: site
	docker run --rm --ipc=host --user "$$(id -u):$$(id -g)" -e HOME=/tmp \
		-v "$$PWD":/work -w /work \
		mcr.microsoft.com/playwright:v$$(node -p "require('@playwright/test/package.json').version")-noble \
		node_modules/.bin/playwright test tests/visual --update-snapshots

lint-check:
	$(NODE) && pnpm lint:check

lint-fix:
	$(NODE) && pnpm lint:write

format-check:
	$(NODE) && pnpm format:check

format-fix:
	$(NODE) && pnpm format:write

type-check:
	$(NODE) && pnpm type-check

check-all: lint-check format-check type-check

fix-all: lint-fix format-fix

ci: check-all
	$(NODE) && pnpm tokens:check && pnpm contrast && pnpm test && pnpm build && pnpm size && pnpm site

pre-commit:
	@echo "→ Lint"; $(NODE) && pnpm -s lint:check || { echo "✗ Lint failed. Run 'make fix-all'."; exit 1; }
	@echo "→ Types"; $(NODE) && pnpm -s type-check || { echo "✗ Type check failed."; exit 1; }
	@echo "→ Format"; $(NODE) && pnpm -s format:check >/dev/null || { echo "✗ Formatting failed. Run 'make fix-all'."; exit 1; }
	@echo "→ Contrast"; $(NODE) && pnpm -s contrast >/dev/null || { echo "✗ Contrast failed. Run 'make contrast'."; exit 1; }
	@echo "✓ Pre-commit checks passed"

clean:
	pnpm clean && rm -rf node_modules
