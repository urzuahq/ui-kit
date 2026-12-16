import { contrastRatio } from './contrast';
import { themeValues,type TokenLayers } from './load';
import { CONTRAST_PAIRS } from './pairs';

export interface ContrastResult {
  theme: string;
  fg: string;
  on: string[];
  ratio: number;
  min: number;
  use: string;
  pass: boolean;
}

const VARIANTS = [
  { name: 'dark', theme: 'dark', vision: 'default' },
  { name: 'light', theme: 'light', vision: 'default' },
  { name: 'dark+cvd', theme: 'dark', vision: 'cvd' },
  { name: 'light+cvd', theme: 'light', vision: 'cvd' },
] as const;

export function checkContrast(layers: TokenLayers): ContrastResult[] {
  return VARIANTS.flatMap(({ name, theme, vision }) => {
    const values = themeValues(layers, theme, vision);
    const get = (key: string): string => {
      const v = values[key];
      if (!v) throw new Error(`Contrast pair names unknown token ${key}`);
      return v;
    };
    return CONTRAST_PAIRS.map(pair => {
      const ratio = contrastRatio(get(pair.fg), ...pair.on.map(get));
      return {
        theme: name,
        fg: pair.fg,
        on: pair.on,
        ratio,
        min: pair.min,
        use: pair.use,
        pass: ratio >= pair.min,
      };
    });
  });
}
