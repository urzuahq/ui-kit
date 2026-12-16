export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export function parseHex(hex: string): Rgba {
  const m = /^#([0-9a-f]{3,8})$/i.exec(hex.trim());
  const digits = m?.[1];
  if (!digits || ![3, 4, 6, 8].includes(digits.length)) {
    throw new Error(`Not a hex colour: ${hex}`);
  }
  const full =
    digits.length <= 4
      ? [...digits].map(ch => ch + ch).join('')
      : digits;
  const byte = (i: number): number => parseInt(full.slice(i, i + 2), 16);
  return {
    r: byte(0),
    g: byte(2),
    b: byte(4),
    a: full.length === 8 ? byte(6) / 255 : 1,
  };
}

/** Composites a possibly translucent colour over an opaque backdrop. */
export function over(top: Rgba, bottom: Rgba): Rgba {
  const mix = (t: number, b: number): number => t * top.a + b * (1 - top.a);
  return {
    r: mix(top.r, bottom.r),
    g: mix(top.g, bottom.g),
    b: mix(top.b, bottom.b),
    a: 1,
  };
}

export function luminance({ r, g, b }: Rgba): number {
  const lin = (c: number): number => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2.x contrast ratio. Backgrounds are composited bottom-up first. */
export function contrastRatio(fg: string, ...backgrounds: string[]): number {
  if (backgrounds.length === 0) throw new Error('Need a background');
  let backdrop: Rgba = { r: 0, g: 0, b: 0, a: 1 };
  const layers = [...backgrounds].reverse();
  const first = parseHex(layers[0] as string);
  if (first.a < 1) {
    throw new Error(`Bottom background must be opaque: ${layers[0]}`);
  }
  for (const bg of layers) backdrop = over(parseHex(bg), backdrop);
  const top = over(parseHex(fg), backdrop);
  const [hi, lo] = [luminance(top), luminance(backdrop)].sort((a, b) => b - a);
  return ((hi as number) + 0.05) / ((lo as number) + 0.05);
}
