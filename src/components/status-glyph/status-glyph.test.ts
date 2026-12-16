import './status-glyph';

import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  document.body.replaceChildren();
});

function mount(html: string): HTMLElement {
  document.body.innerHTML = html;
  return document.body.firstElementChild as HTMLElement;
}

describe('<uk-status-glyph>', () => {
  it('names itself after the state', () => {
    const glyph = mount(
      '<uk-status-glyph state="needs-answer"></uk-status-glyph>'
    );
    expect(glyph.getAttribute('role')).toBe('img');
    expect(glyph.getAttribute('aria-label')).toBe('Needs answer');
    expect(glyph.dataset.state).toBe('needs-answer');
  });

  it('follows state changes', () => {
    const glyph = mount('<uk-status-glyph state="working"></uk-status-glyph>');
    glyph.setAttribute('state', 'merged');
    expect(glyph.getAttribute('aria-label')).toBe('Merged');
    expect(glyph.dataset.state).toBe('merged');
  });

  it('adds the process axis to the name', () => {
    const glyph = mount(
      '<uk-status-glyph state="working" process="exited"></uk-status-glyph>'
    );
    expect(glyph.getAttribute('aria-label')).toBe('Working (process exited)');
    expect(glyph.dataset.process).toBe('exited');
  });

  it('falls back to idle for unknown states', () => {
    const glyph = mount('<uk-status-glyph state="bogus"></uk-status-glyph>');
    expect(glyph.dataset.state).toBe('idle');
  });

  it('hides from assistive tech when decorative', () => {
    const glyph = mount(
      '<uk-status-glyph state="done" decorative></uk-status-glyph>'
    );
    expect(glyph.getAttribute('aria-hidden')).toBe('true');
    expect(glyph.hasAttribute('role')).toBe(false);
  });
});
