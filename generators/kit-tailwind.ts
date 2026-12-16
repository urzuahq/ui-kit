import fs from 'node:fs';
import path from 'node:path';

import type { GeneratorPlugin } from '@clafoutis/cli';

import { loadTokenLayers } from '../src/tokens/load';
import {
  renderTailwindPreset,
  renderTailwindThemeCss,
} from '../src/tokens/tailwind';

/** Clafoutis plugin: a Tailwind v3 preset and a v4 theme, both reading the `--uk-` variables. */
export const generate: GeneratorPlugin = async ({ tokensDir, outputDir }) => {
  const layers = loadTokenLayers(tokensDir);
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(
    path.join(outputDir, 'preset.js'),
    renderTailwindPreset(layers)
  );
  fs.writeFileSync(
    path.join(outputDir, 'theme.css'),
    renderTailwindThemeCss(layers)
  );
};
