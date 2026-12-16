import './question-card';
import '../hold-button/hold-button';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { QuestionCard } from './question-card';

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

function mount(multiple = false): QuestionCard {
  render(`
    <uk-question-card ${multiple ? 'multiple' : ''}>
      <h3 class="uk-qcard__question">Which?</h3>
      <ol class="uk-options">
        <li><button class="uk-option" data-value="a"><span class="uk-option__num"></span><span class="uk-option__body"><span class="uk-option__label">Alpha</span></span></button></li>
        <li><button class="uk-option" data-value="b"><span class="uk-option__num"></span><span class="uk-option__body"><span class="uk-option__label">Beta</span></span></button></li>
      </ol>
      <button data-action="send">Send</button>
    </uk-question-card>`);
  return document.querySelector('uk-question-card') as QuestionCard;
}

const press = (el: Element, key: string, code = key): void => {
  el.dispatchEvent(
    new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true })
  );
};

describe('<uk-question-card>', () => {
  it('numbers the options', () => {
    const card = mount();
    expect(
      [...card.querySelectorAll('.uk-option__num')].map(n => n.textContent)
    ).toEqual(['1', '2']);
  });

  it('sends a single pick after the undo window', () => {
    const card = mount();
    const answers: unknown[] = [];
    card.addEventListener('uk-answer', e =>
      answers.push((e as CustomEvent).detail)
    );
    press(card, '2', 'Digit2');
    expect(card.hasAttribute('data-answered')).toBe(true);
    expect(
      card.querySelector('[data-value="b"]')?.getAttribute('aria-pressed')
    ).toBe('true');
    vi.advanceTimersByTime(2000);
    expect(answers).toEqual([{ values: ['b'], labels: ['Beta'] }]);
    expect(card.hasAttribute('data-sent')).toBe(true);
    expect(card.textContent).toContain('Answer sent · Beta');
  });

  it('undoes with Esc', () => {
    const card = mount();
    const answers: unknown[] = [];
    card.addEventListener('uk-answer', e => answers.push(e));
    press(card, '1', 'Digit1');
    press(card, 'Escape');
    vi.advanceTimersByTime(3000);
    expect(answers).toEqual([]);
    expect(card.hasAttribute('data-answered')).toBe(false);
    expect(card.querySelector('[aria-pressed="true"]')).toBeNull();
  });

  it('toggles several picks and sends on Enter when multiple', () => {
    const card = mount(true);
    const answers: { values: string[] }[] = [];
    card.addEventListener('uk-answer', e =>
      answers.push((e as CustomEvent).detail)
    );
    press(card, '1', 'Digit1');
    press(card, '2', 'Digit2');
    expect(card.hasAttribute('data-answered')).toBe(false);
    press(card, 'Enter');
    vi.advanceTimersByTime(2000);
    expect(answers[0]?.values).toEqual(['a', 'b']);
  });

  it('a risky option inside a hold button needs the hold', () => {
    render(`
      <uk-question-card>
        <ol class="uk-options">
          <li><button class="uk-option" data-value="safe"><span class="uk-option__num"></span><span class="uk-option__body"><span class="uk-option__label">Safe</span></span></button></li>
          <li><uk-hold-button><button class="uk-option" data-value="prod"><span class="uk-option__num"></span><span class="uk-option__body"><span class="uk-option__label">Prod</span></span></button></uk-hold-button></li>
        </ol>
      </uk-question-card>`);
    const card = document.querySelector('uk-question-card') as QuestionCard;
    let answer: string[] = [];
    card.addEventListener(
      'uk-answer',
      e => (answer = (e as CustomEvent<{ values: string[] }>).detail.values)
    );
    press(card, '2', 'Digit2');
    const prod = card.querySelector('[data-value=prod]') as HTMLButtonElement;
    prod.click();
    expect(card.hasAttribute('data-answered')).toBe(false);
    prod.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, button: 0 })
    );
    vi.advanceTimersByTime(600);
    expect(card.hasAttribute('data-answered')).toBe(true);
    vi.advanceTimersByTime(2000);
    expect(answer).toEqual(['prod']);
  });
});

describe('<uk-question-card> with real-world content', () => {
  it('numbers options that stream in after it appears', async () => {
    const card = mount();
    const list = card.querySelector('.uk-options')!;
    for (const label of ['Gamma', 'Delta']) {
      list.insertAdjacentHTML(
        'beforeend',
        `<li><button class="uk-option"><span class="uk-option__num"></span><span class="uk-option__body"><span class="uk-option__label">${label}</span></span></button></li>`
      );
    }
    await Promise.resolve();
    const options = [...card.querySelectorAll<HTMLElement>('.uk-option')];
    expect(
      options.map(o => o.querySelector('.uk-option__num')?.textContent)
    ).toEqual(['1', '2', '3', '4']);
    expect(options[3]?.getAttribute('aria-pressed')).toBe('false');
    expect(options[3]?.getAttribute('type')).toBe('button');
  });

  it('numbers only the first nine of many options', () => {
    render(
      `<uk-question-card><ol class="uk-options">${Array.from(
        { length: 12 },
        (_, i) =>
          `<li><button class="uk-option"><span class="uk-option__num"></span><span class="uk-option__label">Option ${i + 1}</span></button></li>`
      ).join('')}</ol></uk-question-card>`
    );
    const nums = [...document.querySelectorAll('.uk-option__num')].map(
      n => n.textContent
    );
    expect(nums.slice(0, 9)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
    ]);
    expect(nums.slice(9)).toEqual(['', '', '']);
  });
});
