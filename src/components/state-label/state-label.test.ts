import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import { riskLevel } from './state-label';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-16T12:00:00Z'));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

function mount(html: string): HTMLElement {
  return render(html);
}

describe('<uk-state-label>', () => {
  it('always renders the word', () => {
    const label = mount('<uk-state-label state="ready"></uk-state-label>');
    expect(label.textContent).toContain('Ready for review');
    expect(label.dataset.tone).toBe('done');
  });

  it('shows a ticking age from `since`', () => {
    const label = mount(
      '<uk-state-label state="needs-answer" since="-720"></uk-state-label>'
    );
    const timer = label.querySelector('.uk-state__timer') as HTMLElement;
    expect(timer.textContent).toBe('12m');
    vi.advanceTimersByTime(60_000);
    expect(timer.textContent).toBe('13m');
  });

  it('marks itself overdue past the threshold', () => {
    const label = mount(
      '<uk-state-label state="needs-approval" since="-590" overdue-after="600"></uk-state-label>'
    );
    expect(label.hasAttribute('data-overdue')).toBe(false);
    vi.advanceTimersByTime(11_000);
    expect(label.hasAttribute('data-overdue')).toBe(true);
  });

  it('lets `label` override the word', () => {
    const label = mount(
      '<uk-state-label state="sleeping" label="Sleeping until 14:00"></uk-state-label>'
    );
    expect(label.querySelector('.uk-state__label')?.textContent).toBe(
      'Sleeping until 14:00'
    );
  });

  it('shows a freeform word as a neutral tag', () => {
    const label = mount(
      '<uk-state-label state="tag" label="queued"></uk-state-label>'
    );
    expect(label.textContent).toBe('queued');
    expect(label.dataset.tone).toBe('tag');
    expect((label.querySelector('uk-status-glyph') as HTMLElement).hidden).toBe(
      true
    );
    label.setAttribute('state', 'working');
    expect((label.querySelector('uk-status-glyph') as HTMLElement).hidden).toBe(
      false
    );
  });

  it('shows risk levels with words and bars', () => {
    const label = mount('<uk-state-label state="risk-high"></uk-state-label>');
    expect(label.textContent).toBe('High risk');
    expect(label.dataset.tone).toBe('error');
    expect(label.querySelector('.uk-risk')?.getAttribute('data-level')).toBe(
      'high'
    );
    label.setAttribute('state', 'risk-low');
    expect(label.textContent).toBe('Low risk');
    expect(label.querySelectorAll('.uk-risk')).toHaveLength(1);
    label.setAttribute('state', 'ready');
    expect(label.querySelector('.uk-risk')).toBeNull();
  });
});

describe('riskLevel', () => {
  it('maps booleans and words', () => {
    expect(riskLevel(true)).toBe('high');
    expect(riskLevel(false)).toBe('low');
    expect(riskLevel('Risky')).toBe('high');
    expect(riskLevel('safe')).toBe('low');
    expect(riskLevel(' medium ')).toBe('medium');
    expect(riskLevel('???')).toBeNull();
    expect(riskLevel(null)).toBeNull();
  });

  it('maps scores with thresholds', () => {
    expect(riskLevel(0.9)).toBe('high');
    expect(riskLevel(0.67)).toBe('high');
    expect(riskLevel(0.5)).toBe('medium');
    expect(riskLevel(0.1)).toBe('low');
    expect(riskLevel('0.8')).toBe('high');
    expect(riskLevel(5)).toBe('high');
    expect(riskLevel(NaN)).toBeNull();
  });

  it('never returns medium for two levels', () => {
    expect(riskLevel(0.5, { levels: 2 })).toBe('high');
    expect(riskLevel(0.49, { levels: 2 })).toBe('low');
    expect(riskLevel('medium', { levels: 2 })).toBeNull();
  });
});

describe('risk attribute', () => {
  it('maps a two-level word onto the bars', () => {
    const label = mount('<uk-state-label risk="risky"></uk-state-label>');
    expect(label.textContent).toContain('High risk');
    expect(label.querySelectorAll('.uk-risk i')).toHaveLength(3);
    const safe = mount('<uk-state-label risk="safe"></uk-state-label>');
    expect(safe.textContent).toContain('Low risk');
  });

  it('lets state win', () => {
    const label = mount(
      '<uk-state-label state="risk-low" risk="high"></uk-state-label>'
    );
    expect(label.textContent).toContain('Low risk');
  });
});
