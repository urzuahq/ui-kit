/**
 * Every foreground/background pairing the components actually render.
 * `on` lists backgrounds top-first; the last must be opaque.
 * 4.5 = WCAG AA text, 3 = large text and non-text (glyphs, borders, focus).
 */
export interface ContrastPair {
  fg: string;
  on: string[];
  min: number;
  use: string;
}

const surfaces = ['bg.canvas', 'bg.surface', 'bg.raised', 'bg.sidebar'];
const tones = ['working', 'needs', 'done', 'error', 'merged'] as const;

function across(
  fg: string,
  min: number,
  use: string,
  bgs = surfaces
): ContrastPair[] {
  return bgs.map(bg => ({ fg, on: [bg], min, use }));
}

export const CONTRAST_PAIRS: ContrastPair[] = [
  ...across('text.primary', 4.5, 'body text'),
  ...across('text.secondary', 4.5, 'secondary text'),
  ...across('text.muted', 4.5, 'meta text (the floor for meaning)'),
  ...across('text.dim', 3, 'decorative meta: ages, key hints'),
  ...across('accent.text', 4.5, 'links'),
  ...across('focus.ring', 3, 'focus ring'),
  ...tones.flatMap(t => across(`status.${t}.text`, 4.5, `${t} label`)),
  ...tones.flatMap(t => across(`status.${t}.fill`, 3, `${t} glyph`)),
  ...across('status.idle.fill', 3, 'idle glyph'),
  ...across('status.idle.text', 4.5, 'idle label'),
  ...across('status.muted.fill', 3, 'muted glyph'),
  ...across('border.strong', 1.5, 'strong hairline (decorative)'),
  { fg: 'text.secondary', on: ['bg.inset', 'bg.surface'], min: 4.5, use: 'policy preview, chips' },
  { fg: 'text.muted', on: ['bg.inset', 'bg.surface'], min: 4.5, use: 'policy match line' },
  { fg: 'status.merged.text', on: ['status.merged.tint', 'bg.surface'], min: 4.5, use: 'always-allowed audit chip' },
  { fg: 'status.done.text', on: ['status.done.tint', 'bg.surface'], min: 4.5, use: 'allowed audit chip' },
  { fg: 'text.primary', on: ['accent.tint', 'bg.raised'], min: 4.5, use: 'palette keyboard selection' },
  { fg: 'text.muted', on: ['accent.tint', 'bg.raised'], min: 4.5, use: 'palette selection meta' },
  { fg: 'status.needs.text', on: ['status.needs.tint', 'bg.surface'], min: 4.5, use: 'attention badge, ambient count' },
  { fg: 'status.working.text', on: ['status.working.tint', 'bg.raised'], min: 4.5, use: 'palette filter chip' },
  { fg: 'text.primary', on: ['field.bg'], min: 4.5, use: 'field value' },
  { fg: 'field.placeholder', on: ['field.bg'], min: 4.5, use: 'field placeholder' },
  { fg: 'field.border', on: ['field.bg'], min: 3, use: 'field boundary' },
  ...across('field.border', 3, 'field boundary on page'),
  { fg: 'status.error.text', on: ['field.bg'], min: 4.5, use: 'field error text' },
  ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap(i =>
    across(`chart.cat.${i}`, 3, `chart series ${i}`, ['bg.canvas', 'bg.surface'])
  ),
  { fg: 'text.primary', on: ['bg.selected', 'bg.raised'], min: 4.5, use: 'selected row' },
  { fg: 'text.muted', on: ['bg.selected', 'bg.raised'], min: 4.5, use: 'selected row meta' },
  { fg: 'text.primary', on: ['bg.hover', 'bg.surface'], min: 4.5, use: 'hovered row' },
  { fg: 'text.primary', on: ['status.needs.tint', 'bg.canvas'], min: 4.5, use: 'needs-you section' },
  { fg: 'status.needs.text', on: ['status.needs.tint', 'bg.canvas'], min: 4.5, use: 'question in needs-you section' },
  { fg: 'text.muted', on: ['status.needs.tint', 'bg.canvas'], min: 4.5, use: 'meta in needs-you section' },
  { fg: 'text.on-fill', on: ['accent.fill'], min: 4.5, use: 'primary button' },
  { fg: 'text.on-fill', on: ['accent.fill-hover'], min: 4.5, use: 'primary button hover' },
  { fg: 'text.on-fill', on: ['destructive.fill'], min: 4.5, use: 'destructive button' },
  { fg: 'text.on-fill', on: ['destructive.fill-hover'], min: 4.5, use: 'destructive button hover' },
  { fg: 'text.primary', on: ['kbd.bg', 'bg.raised'], min: 4.5, use: 'key chip' },
  { fg: 'text.secondary', on: ['kbd.bg', 'bg.surface'], min: 4.5, use: 'key chip on surface' },
  { fg: 'diff.add.text', on: ['diff.add.bg', 'bg.surface'], min: 4.5, use: 'diff added line' },
  { fg: 'diff.del.text', on: ['diff.del.bg', 'bg.surface'], min: 4.5, use: 'diff deleted line' },
  { fg: 'diff.add.sign', on: ['diff.add.bg', 'bg.surface'], min: 3, use: 'diff + sign' },
  { fg: 'diff.del.sign', on: ['diff.del.bg', 'bg.surface'], min: 3, use: 'diff − sign' },
  { fg: 'diff.hunk.text', on: ['diff.hunk.bg', 'bg.surface'], min: 4.5, use: 'diff hunk header' },
  { fg: 'status.working.text', on: ['status.working.tint', 'bg.surface'], min: 4.5, use: 'working chip' },
  { fg: 'status.done.text', on: ['status.done.tint', 'bg.surface'], min: 4.5, use: 'done chip' },
  { fg: 'status.error.text', on: ['status.error.tint', 'bg.surface'], min: 4.5, use: 'error chip' },
  { fg: 'status.merged.text', on: ['status.merged.tint', 'bg.surface'], min: 4.5, use: 'merged chip' },
  { fg: 'accent.text', on: ['accent.tint', 'bg.raised'], min: 4.5, use: 'keyboard-selected palette row' },
  { fg: 'text.secondary', on: ['bg.inset', 'field.bg'], min: 4.5, use: 'read-only input, text adornment, combobox chip' },
  ...across('text.muted', 4.5, 'field hint, character count', ['field.bg']),
  ...across('status.error.text', 3, 'invalid control border', ['field.bg']),
  ...across('accent.fill', 3, 'checked box, switch track, slider fill', ['field.bg', ...surfaces]),
  { fg: 'text.secondary', on: ['bg.inset', 'field.bg'], min: 3, use: 'switch knob when off' },
  { fg: 'accent.base', on: ['bg.raised'], min: 3, use: 'combobox selected check' },
  { fg: 'text.primary', on: ['bg.hover', 'bg.raised'], min: 4.5, use: 'combobox active option' },
...['working', 'done', 'error'].flatMap(t => [
  { fg: 'text.primary', on: [`status.${t}.tint`, 'bg.canvas'], min: 4.5, use: 'banner text' },
  { fg: 'text.primary', on: [`status.${t}.tint`, 'bg.surface'], min: 4.5, use: 'banner text' },
]),
{ fg: 'text.primary', on: ['status.needs.tint', 'bg.surface'], min: 4.5, use: 'banner text' },
...['working', 'needs', 'done', 'error'].flatMap(t => [
  { fg: `status.${t}.fill`, on: [`status.${t}.tint`, 'bg.canvas'], min: 3, use: 'banner icon' },
  { fg: `status.${t}.fill`, on: [`status.${t}.tint`, 'bg.surface'], min: 3, use: 'banner icon' },
]),
{ fg: 'status.error.text', on: ['bg.hover', 'bg.raised'], min: 4.5, use: 'destructive menu item, hovered' },
{ fg: 'text.primary', on: ['bg.hover', 'bg.raised'], min: 4.5, use: 'hovered menu item, tab, sort button' },
{ fg: 'text.primary', on: ['bg.selected', 'bg.surface'], min: 4.5, use: 'pill tab, current page' },
{ fg: 'text.primary', on: ['bg.inset', 'bg.surface'], min: 4.5, use: 'zebra row, overflow avatar' },
{ fg: 'text.primary', on: ['bg.inset', 'bg.canvas'], min: 4.5, use: 'overflow avatar' },
{ fg: 'text.secondary', on: ['bg.hover', 'bg.surface'], min: 4.5, use: 'hovered row, quiet button' },
{ fg: 'accent.fill', on: ['bg.inset', 'bg.surface'], min: 3, use: 'progress bar and ring on their track' },
{ fg: 'accent.fill', on: ['bg.inset', 'bg.canvas'], min: 3, use: 'progress bar and ring on their track' },
{ fg: 'status.working.text', on: ['status.working.tint', 'bg.surface'], min: 4.5, use: 'file tree modified status' },
{ fg: 'diff.add.text', on: ['bg.inset', 'bg.surface'], min: 4.5, use: 'files-touched chip added count' },
{ fg: 'diff.del.text', on: ['bg.inset', 'bg.surface'], min: 4.5, use: 'files-touched chip deleted count' },
...tones.flatMap(t => ({ fg: `status.${t}.text`, on: ['bg.inset', 'bg.surface'], min: 4.5, use: `tool call ${t} status` })),
{ fg: 'text.primary', on: ['status.needs.tint', 'bg.surface'], min: 4.5, use: 'log filter match highlight' },
{ fg: 'text.secondary', on: ['accent.tint', 'bg.raised'], min: 4.5, use: 'user turn meta' },
{ fg: 'text.muted', on: ['field.bg'], min: 4.5, use: 'composer hint and counter' },
{ fg: 'status.error.text', on: ['status.error.tint', 'bg.surface'], min: 4.5, use: 'log error line level tag' },
  { fg: 'text.on-fill', on: ['go.fill'], min: 4.5, use: 'go button' },
  { fg: 'text.on-fill', on: ['go.fill-hover'], min: 4.5, use: 'go button hover' },
  ...across('go.fill', 3, 'go button boundary'),
  ...['bg.raised', 'bg.surface', 'bg.canvas'].map(bg => ({ fg: 'status.needs.text', on: ['status.needs.tint', bg], min: 4.5, use: 'armed button' })),
  ...across('status.done.text', 4.5, 'copied button', ['bg.raised']),
  ...['bg.raised', 'bg.surface', 'bg.canvas'].map(bg => ({ fg: 'status.error.text', on: ['status.error.tint', bg], min: 4.5, use: 'copy failed button' })),
  { fg: 'text.primary', on: ['bg.inset', 'bg.surface'], min: 4.5, use: 'inline code' },
  { fg: 'text.primary', on: ['bg.inset', 'bg.canvas'], min: 4.5, use: 'inline code' },
  { fg: 'text.secondary', on: ['bg.surface'], min: 4.5, use: 'code block head, prose table head' },
  ...across('border.strong', 1.5, 'risk bar, unfilled (decorative)'),
];
