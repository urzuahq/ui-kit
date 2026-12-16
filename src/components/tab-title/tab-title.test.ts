import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import { createTabTitle } from './tab-title';

beforeEach(() => {
  document.title = 'Inbox';
});
afterEach(() => document.body.replaceChildren());

describe('createTabTitle', () => {
  it('prefixes a positive count and leaves zero alone', () => {
    const t = createTabTitle();
    t.set(3);
    expect(document.title).toBe('(3) Inbox');
    t.set(0);
    expect(document.title).toBe('Inbox');
  });

  it('never stacks prefixes', () => {
    const t = createTabTitle();
    t.set(3);
    t.set(3);
    t.set(4);
    expect(document.title).toBe('(4) Inbox');
  });

  it('adopts a base title changed by the page', () => {
    const t = createTabTitle();
    t.set(2);
    document.title = 'Settings';
    t.set(2);
    expect(document.title).toBe('(2) Settings');
    t.restore();
    expect(document.title).toBe('Settings');
  });

  it('restores the original title', () => {
    const t = createTabTitle();
    t.set(5);
    t.restore();
    expect(document.title).toBe('Inbox');
  });

  it('uses a fixed base and custom format', () => {
    const t = createTabTitle({
      base: 'App',
      format: (n, b) => `${b} [${n}]`,
    });
    t.set(7);
    expect(document.title).toBe('App [7]');
    t.restore();
    expect(document.title).toBe('App');
  });

  it('treats junk counts as zero', () => {
    const t = createTabTitle();
    t.set(NaN);
    expect(document.title).toBe('Inbox');
  });
});

describe('<uk-tab-title>', () => {
  it('drives the title and restores on removal', () => {
    const el = render('<uk-tab-title count="3"></uk-tab-title>');
    expect(document.title).toBe('(3) Inbox');
    el.setAttribute('count', '0');
    expect(document.title).toBe('Inbox');
    el.setAttribute('count', '9');
    expect(document.title).toBe('(9) Inbox');
    el.remove();
    expect(document.title).toBe('Inbox');
  });

  it('takes a base attribute', () => {
    const el = render('<uk-tab-title count="2" base="Runs"></uk-tab-title>');
    expect(document.title).toBe('(2) Runs');
    el.remove();
    expect(document.title).toBe('Runs');
  });

  it('never stacks on a count another writer put there', () => {
    document.title = '(2) Inbox';
    const t = createTabTitle();
    t.set(1);
    expect(document.title).toBe('(1) Inbox');
    document.title = '(5) Inbox';
    t.set(3);
    expect(document.title).toBe('(3) Inbox');
    t.restore();
    expect(document.title).toBe('Inbox');
  });
});
