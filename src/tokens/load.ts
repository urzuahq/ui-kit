import fs from 'node:fs';
import path from 'node:path';

export type Layer =
  | 'base'
  | 'dark'
  | 'cvd'
  | 'cvdDark'
  | 'contrast'
  | 'contrastDark'
  | 'comfortable'
  | 'forced';

export interface FlatToken {
  name: string;
  type: string;
  value: string;
  raw: unknown;
}

export type TokenMap = Record<string, FlatToken>;
export type TokenLayers = Record<Layer, TokenMap>;

interface DtcgNode {
  $type?: string;
  $value?: unknown;
  [key: string]: unknown;
}

/**
 * File suffix decides the layer: `x.json` base (light), `x.dark.json`,
 * `x.cvd.json`, `x.cvd.dark.json`, `x.contrast.json`, `x.contrast.dark.json`,
 * `x.comfortable.json` (density) and `x.forced.json`.
 */
export function layerOf(file: string): Layer {
  if (file.endsWith('.cvd.dark.json')) return 'cvdDark';
  if (file.endsWith('.contrast.dark.json')) return 'contrastDark';
  if (file.endsWith('.contrast.json')) return 'contrast';
  if (file.endsWith('.comfortable.json')) return 'comfortable';
  if (file.endsWith('.cvd.json')) return 'cvd';
  if (file.endsWith('.forced.json')) return 'forced';
  if (file.endsWith('.dark.json')) return 'dark';
  return 'base';
}

function listJson(dir: string): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap(entry => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return listJson(full);
      return entry.name.endsWith('.json') ? [full] : [];
    })
    .sort();
}

function walk(
  node: DtcgNode,
  trail: string[],
  inheritedType: string | undefined,
  out: Map<string, { type: string; raw: unknown }>
): void {
  const type = node.$type ?? inheritedType;
  if ('$value' in node) {
    out.set(trail.join('.'), { type: type ?? 'string', raw: node.$value });
    return;
  }
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith('$') || typeof child !== 'object' || child === null) {
      continue;
    }
    walk(child as DtcgNode, [...trail, key], type, out);
  }
}

export function toCssValue(type: string, raw: unknown): string {
  if (type === 'fontFamily' && Array.isArray(raw)) {
    return raw
      .map(f => (/^[\w-]+$/.test(String(f)) ? String(f) : `"${f}"`))
      .join(', ');
  }
  if (type === 'cubicBezier' && Array.isArray(raw)) {
    return `cubic-bezier(${raw.join(', ')})`;
  }
  return String(raw);
}

export function cssName(tokenPath: string): string {
  return tokenPath
    .split('.')
    .map(part => part.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase())
    .join('-');
}

function resolveRefs(
  raw: unknown,
  lookup: (ref: string) => unknown,
  seen: Set<string> = new Set()
): unknown {
  if (typeof raw !== 'string') return raw;
  const whole = /^\{([^}]+)\}$/.exec(raw);
  if (whole?.[1]) {
    const ref = whole[1];
    if (seen.has(ref)) throw new Error(`Circular token reference: ${ref}`);
    return resolveRefs(lookup(ref), lookup, new Set([...seen, ref]));
  }
  return raw.replace(/\{([^}]+)\}/g, (_, ref: string) =>
    String(resolveRefs(lookup(ref), lookup, new Set([...seen, ref])))
  );
}

/** Reads a DTCG token directory into flat, reference-resolved layers. */
export function loadTokenLayers(tokensDir: string): TokenLayers {
  const rawLayers: Record<Layer, Map<string, { type: string; raw: unknown }>> =
    {
      base: new Map(),
      dark: new Map(),
      cvd: new Map(),
      cvdDark: new Map(),
      contrast: new Map(),
      contrastDark: new Map(),
      comfortable: new Map(),
      forced: new Map(),
    };

  for (const file of listJson(tokensDir)) {
    const json = JSON.parse(fs.readFileSync(file, 'utf8')) as DtcgNode;
    walk(json, [], undefined, rawLayers[layerOf(file)]);
  }

  const layers = {} as TokenLayers;
  for (const layer of Object.keys(rawLayers) as Layer[]) {
    const own = rawLayers[layer];
    const lookup = (ref: string): unknown => {
      const hit =
        own.get(ref) ??
        (layer === 'cvdDark' || layer === 'contrastDark'
          ? rawLayers.dark.get(ref)
          : undefined) ??
        rawLayers.base.get(ref);
      if (!hit) throw new Error(`Unknown token reference {${ref}} in ${layer}`);
      return hit.raw;
    };
    const map: TokenMap = {};
    for (const [tokenPath, { type, raw }] of own) {
      const resolved = resolveRefs(raw, lookup);
      map[tokenPath] = {
        name: cssName(tokenPath),
        type,
        value: toCssValue(type, resolved),
        raw: resolved,
      };
    }
    layers[layer] = map;
  }
  return layers;
}

/** The full set of values a theme resolves to, e.g. dark = base overlaid with dark. */
export function themeValues(
  layers: TokenLayers,
  theme: 'light' | 'dark',
  vision: 'default' | 'cvd' = 'default',
  contrast: 'default' | 'more' = 'default'
): Record<string, string> {
  const stack: TokenMap[] = [layers.base];
  if (theme === 'dark') stack.push(layers.dark);
  if (vision === 'cvd') stack.push(theme === 'dark' ? layers.cvdDark : layers.cvd);
  if (contrast === 'more') {
    stack.push(theme === 'dark' ? layers.contrastDark : layers.contrast);
  }
  const out: Record<string, string> = {};
  for (const map of stack) {
    for (const [tokenPath, token] of Object.entries(map)) {
      out[tokenPath] = token.value;
    }
  }
  return out;
}
