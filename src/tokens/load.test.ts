import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { cssName, layerOf, loadTokenLayers, themeValues } from './load';
import { renderTokensCss, renderTokensJson } from './render';

const dirs: string[] = [];

function fixture(files: Record<string, unknown>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uk-tokens-'));
  dirs.push(dir);
  for (const [name, json] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), JSON.stringify(json));
  }
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true });
});

describe('layerOf', () => {
  it.each([
    ['a/semantics.json', 'base'],
    ['a/semantics.dark.json', 'dark'],
    ['a/diff.cvd.json', 'cvd'],
    ['a/diff.cvd.dark.json', 'cvdDark'],
    ['a/system.forced.json', 'forced'],
  ])('%s → %s', (file, layer) => {
    expect(layerOf(file)).toBe(layer);
  });
});

describe('loadTokenLayers', () => {
  const dir = (): string =>
    fixture({
      'colors/palette.json': {
        palette: { blue: { $type: 'color', $value: '#3080ff' } },
      },
      'colors/semantics.json': {
        accent: { $type: 'color', $value: '{palette.blue}' },
        text: { primary: { $type: 'color', $value: '#111111' } },
      },
      'colors/semantics.dark.json': {
        text: { primary: { $type: 'color', $value: '#ffffff' } },
      },
      'motion/base.json': {
        ease: { out: { $type: 'cubicBezier', $value: [0.23, 1, 0.32, 1] } },
        font: { sans: { $type: 'fontFamily', $value: ['Inter Variable', 'system-ui'] } },
      },
    });

  it('resolves references and formats values for CSS', () => {
    const layers = loadTokenLayers(dir());
    expect(layers.base['accent']?.value).toBe('#3080ff');
    expect(layers.base['ease.out']?.value).toBe('cubic-bezier(0.23, 1, 0.32, 1)');
    expect(layers.base['font.sans']?.value).toBe('"Inter Variable", system-ui');
  });

  it('overlays dark on base for the dark theme', () => {
    const layers = loadTokenLayers(dir());
    expect(themeValues(layers, 'dark')['text.primary']).toBe('#ffffff');
    expect(themeValues(layers, 'light')['text.primary']).toBe('#111111');
  });

  it('renders dark as the default and light as an override', () => {
    const css = renderTokensCss(loadTokenLayers(dir()));
    const root = css.slice(0, css.indexOf("[data-theme='light'] {"));
    expect(root).toContain('--uk-text-primary: #ffffff;');
    expect(css).toMatch(/\[data-theme='light'\] \{[^}]*--uk-text-primary: #111111;/);
    expect(css).toContain('@media (forced-colors: active)');
    expect(css).toContain("@media (prefers-color-scheme: light)");
  });

  it('exports themes and the state table as JSON', () => {
    const json = JSON.parse(renderTokensJson(loadTokenLayers(dir())));
    expect(json.themes.dark['text.primary']).toBe('#ffffff');
    expect(json.states).toHaveLength(14);
  });

  it('throws on unknown references', () => {
    const bad = fixture({
      'a.json': { x: { $type: 'color', $value: '{nope}' } },
    });
    expect(() => loadTokenLayers(bad)).toThrow(/Unknown token reference/);
  });

  it('kebab-cases camelCase path parts', () => {
    expect(cssName('status.needsYou.fill')).toBe('status-needs-you-fill');
  });
});
