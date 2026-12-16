import './file-tree';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test-utils';
import type { FileTree, SelectDetail } from './file-tree';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

const row = (name: string, status = ''): string =>
  `<span class="uk-tree__row"><span class="uk-tree__name">${name}</span>${
    status
      ? `<span class="uk-tree__status" data-status="${status}"><span aria-hidden="true">${status}</span><span class="uk-sr-only">word</span></span>`
      : ''
  }</span>`;

const HTML = `
<uk-file-tree>
  <ul class="uk-tree" role="tree" aria-label="Changed files">
    <li role="treeitem" aria-expanded="true" data-path="src">${row('src')}
      <ul role="group">
        <li role="treeitem" data-path="src/app.ts" data-status="M">${row('app.ts', 'M')}</li>
        <li role="treeitem" data-path="src/new.ts" data-status="A">${row('new.ts', 'A')}</li>
        <li role="treeitem" aria-expanded="false" data-path="src/lib">${row('lib')}
          <ul role="group" hidden>
            <li role="treeitem" data-path="src/lib/old.ts" data-status="D">${row('old.ts', 'D')}</li>
          </ul>
        </li>
      </ul>
    </li>
    <li role="treeitem" data-path="README.md" data-status="R">${row('README.md', 'R')}</li>
  </ul>
</uk-file-tree>`;

function mount(): {
  tree: FileTree;
  paths: string[];
  at: (p: string) => HTMLElement;
} {
  const tree = render(HTML) as FileTree;
  const paths: string[] = [];
  tree.addEventListener('uk-select', e =>
    paths.push((e as CustomEvent<SelectDetail>).detail.path)
  );
  return {
    tree,
    paths,
    at: p => tree.querySelector(`[data-path="${p}"]`) as HTMLElement,
  };
}

function key(target: Element, k: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key: k,
    bubbles: true,
    cancelable: true,
  });
  target.dispatchEvent(event);
  return event;
}

describe('<uk-file-tree>', () => {
  it('uses a roving tabindex with one stop', () => {
    const { tree, at } = mount();
    const stops = tree.items.filter(i => i.tabIndex === 0);
    expect(stops).toEqual([at('src')]);
    expect(tree.items.filter(i => i.tabIndex === -1)).toHaveLength(
      tree.items.length - 1
    );
  });

  it('counts changes per folder', () => {
    const { at } = mount();
    expect(
      at('src').querySelector(':scope > .uk-tree__row .uk-tree__count')
        ?.textContent
    ).toBe('3 changed');
    expect(
      at('src/lib').querySelector(':scope > .uk-tree__row .uk-tree__count')
        ?.textContent
    ).toBe('1 changed');
  });

  it('keeps collapsed folders hidden and skips them with the arrows', () => {
    const { tree, at } = mount();
    expect(tree.visible.map(i => i.dataset.path)).toEqual([
      'src',
      'src/app.ts',
      'src/new.ts',
      'src/lib',
      'README.md',
    ]);
    at('src').focus();
    key(at('src'), 'ArrowDown');
    expect(document.activeElement).toBe(at('src/app.ts'));
    expect(at('src/app.ts').tabIndex).toBe(0);
    expect(at('src').tabIndex).toBe(-1);
    key(at('src/lib'), 'ArrowDown');
    expect(document.activeElement).toBe(at('README.md'));
    key(at('README.md'), 'ArrowDown');
    expect(document.activeElement).toBe(at('README.md'));
    key(at('README.md'), 'ArrowUp');
    expect(document.activeElement).toBe(at('src/lib'));
  });

  it('jumps with Home and End', () => {
    const { at } = mount();
    key(at('src'), 'End');
    expect(document.activeElement).toBe(at('README.md'));
    key(at('README.md'), 'Home');
    expect(document.activeElement).toBe(at('src'));
  });

  it('expands with Right, enters the folder, and collapses with Left', () => {
    const { at } = mount();
    const lib = at('src/lib');
    const group = lib.querySelector('[role="group"]') as HTMLElement;
    key(lib, 'ArrowRight');
    expect(lib.getAttribute('aria-expanded')).toBe('true');
    expect(group.hidden).toBe(false);
    key(lib, 'ArrowRight');
    expect(document.activeElement).toBe(at('src/lib/old.ts'));
    key(at('src/lib/old.ts'), 'ArrowLeft');
    expect(document.activeElement).toBe(lib);
    key(lib, 'ArrowLeft');
    expect(lib.getAttribute('aria-expanded')).toBe('false');
    expect(group.hidden).toBe(true);
    key(lib, 'ArrowLeft');
    expect(document.activeElement).toBe(at('src'));
  });

  it('selects a file on Enter and fires uk-select', () => {
    const { tree, at, paths } = mount();
    key(at('src/app.ts'), 'Enter');
    expect(paths).toEqual(['src/app.ts']);
    expect(at('src/app.ts').getAttribute('aria-selected')).toBe('true');
    expect(tree.selected).toBe('src/app.ts');
    key(at('README.md'), 'Enter');
    expect(at('src/app.ts').hasAttribute('aria-selected')).toBe(false);
    expect(paths).toEqual(['src/app.ts', 'README.md']);
  });

  it('toggles a folder on Enter and click without selecting', () => {
    const { at, paths } = mount();
    key(at('src/lib'), 'Enter');
    expect(at('src/lib').getAttribute('aria-expanded')).toBe('true');
    (at('src/lib').querySelector('.uk-tree__row') as HTMLElement).click();
    expect(at('src/lib').getAttribute('aria-expanded')).toBe('false');
    expect(paths).toEqual([]);
  });

  it('selects on click', () => {
    const { at, paths } = mount();
    (at('src/new.ts').querySelector('.uk-tree__name') as HTMLElement).click();
    expect(paths).toEqual(['src/new.ts']);
    expect(document.activeElement).toBe(at('src/new.ts'));
  });

  it('jumps by typing a name, cycling on repeats', () => {
    const { at } = mount();
    key(at('src'), 'n');
    expect(document.activeElement).toBe(at('src/new.ts'));
    vi.advanceTimersByTime(1000);
    key(at('src/new.ts'), 'r');
    expect(document.activeElement).toBe(at('README.md'));
    vi.advanceTimersByTime(1000);
    key(at('README.md'), 'a');
    expect(document.activeElement).toBe(at('src/app.ts'));
  });

  it('matches a multi-letter prefix typed quickly', () => {
    const { at } = mount();
    key(at('src'), 'l');
    expect(document.activeElement).toBe(at('src/lib'));
    key(at('src/lib'), 'i');
    expect(document.activeElement).toBe(at('src/lib'));
  });

  it('leaves modified keys alone', () => {
    const { at } = mount();
    const event = new KeyboardEvent('keydown', {
      key: 'n',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    at('src').dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});
