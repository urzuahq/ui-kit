import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { checkContrast } from './check';
import { contrastRatio, parseHex } from './contrast';
import { loadTokenLayers } from './load';

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });

  it('composites translucent layers before measuring', () => {
    const solid = contrastRatio('#ffffff', '#808080');
    expect(contrastRatio('#ffffff80', '#000000')).toBeLessThan(solid + 2);
    expect(contrastRatio('#ffffff', '#ffffff80', '#000000')).toBeCloseTo(
      contrastRatio('#ffffff', '#808080'),
      1
    );
  });

  it('rejects a translucent bottom layer', () => {
    expect(() => contrastRatio('#fff', '#ffffff80')).toThrow(/opaque/);
  });

  it('parses short and alpha hex', () => {
    expect(parseHex('#abc')).toEqual({ r: 170, g: 187, b: 204, a: 1 });
    expect(parseHex('#00000080').a).toBeCloseTo(0.502, 2);
  });
});

describe('kit tokens', () => {
  it('meet WCAG AA for every pairing the components render', () => {
    const layers = loadTokenLayers(path.resolve(import.meta.dirname, '../../tokens'));
    const failures = checkContrast(layers).filter(r => !r.pass);
    expect(failures).toEqual([]);
  });
});
