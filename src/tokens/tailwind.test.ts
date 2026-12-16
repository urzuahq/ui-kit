import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { loadTokenLayers } from './load';
import {
  renderTailwindPreset,
  renderTailwindThemeCss,
  tailwindTheme,
} from './tailwind';

const layers = loadTokenLayers(path.resolve(__dirname, '../../tokens'));

describe('tailwindTheme', () => {
  const theme = tailwindTheme(layers);

  it('points colours at the live variables', () => {
    expect(theme.colors?.accent).toMatchObject({
      fill: 'var(--uk-accent-fill)',
      'fill-hover': 'var(--uk-accent-fill-hover)',
    });
    expect((theme.colors?.status as Record<string, unknown>).needs).toMatchObject({
      tint: 'var(--uk-status-needs-tint)',
    });
  });

  it('maps scales to their Tailwind sections', () => {
    expect(theme.spacing?.['12']).toBe('var(--uk-space-12)');
    expect(theme.fontSize?.['13']).toBe('var(--uk-text-13)');
    expect(theme.zIndex?.modal).toBe('var(--uk-z-modal)');
    expect(theme.screens?.md).toBe('768px');
  });
});

describe('renderers', () => {
  it('writes a v3 preset with a data-theme dark variant', () => {
    const js = renderTailwindPreset(layers);
    expect(js).toContain('export default');
    expect(js).toContain(`"[data-theme='dark']"`);
  });

  it('writes a v4 @theme block', () => {
    const css = renderTailwindThemeCss(layers);
    expect(css).toContain('@theme inline {');
    expect(css).toContain('--color-bg-canvas: var(--uk-bg-canvas);');
    expect(css).toContain('--breakpoint-md: 768px;');
    expect(css).not.toContain('DEFAULT');
  });
});
