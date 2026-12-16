import fs from 'node:fs';
import path from 'node:path';

import type { GeneratorPlugin } from '@clafoutis/cli';

import { loadTokenLayers } from '../src/tokens/load';
import { renderTokensCss, renderTokensJson } from '../src/tokens/render';

/** Clafoutis plugin: dark-default CSS custom properties plus a JSON export. */
export const generate: GeneratorPlugin = async ({ tokensDir, outputDir }) => {
  const layers = loadTokenLayers(tokensDir);
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(path.join(outputDir, 'tokens.css'), renderTokensCss(layers));
  fs.writeFileSync(
    path.join(outputDir, 'tokens.json'),
    renderTokensJson(layers)
  );
};
