import './diff-view';

import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import type { DiffComment, DiffView } from './diff-view';

const PATCH = `diff --git a/src/a.ts b/src/a.ts
--- a/src/a.ts
+++ b/src/a.ts
@@ -1,2 +1,2 @@
-const a = 1;
+const a = 2;
 export { a };
diff --git a/pnpm-lock.yaml b/pnpm-lock.yaml
--- a/pnpm-lock.yaml
+++ b/pnpm-lock.yaml
@@ -1 +1 @@
-x
+y
`;

afterEach(() => document.body.replaceChildren());

function mount(): DiffView {
  return render(
    `<uk-diff-view turns="T1,Current"><pre class="uk-diff__source">${PATCH}</pre></uk-diff-view>`
  ) as DiffView;
}

const press = (target: Element, init: KeyboardEventInit): void => {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  );
};

describe('<uk-diff-view>', () => {
  it('renders files with +/− signs and collapses generated files', () => {
    const view = mount();
    const files = view.querySelectorAll<HTMLElement>('.uk-diff__file');
    expect(files).toHaveLength(2);
    expect(files[0]?.hasAttribute('data-collapsed')).toBe(false);
    expect(files[1]?.hasAttribute('data-collapsed')).toBe(true);
    expect(
      view.querySelector('.uk-diff__line[data-kind="add"] .uk-diff__sign')
        ?.textContent
    ).toBe('+');
  });

  it('expands a collapsed file from its header', () => {
    const view = mount();
    (
      view.querySelectorAll<HTMLElement>('.uk-diff__filehead')[1] as HTMLElement
    ).click();
    expect(
      view.querySelectorAll('.uk-diff__file[data-collapsed]')
    ).toHaveLength(0);
  });

  it('batches comments and sends them with mod+Enter', () => {
    const view = mount();
    const sent: DiffComment[][] = [];
    view.addEventListener('uk-comments', e =>
      sent.push((e as CustomEvent).detail.comments)
    );
    press(view, { key: 'j', code: 'KeyJ' });
    press(view, { key: 'c', code: 'KeyC' });
    const box = view.querySelector(
      '.uk-diff__editor textarea'
    ) as HTMLTextAreaElement;
    box.value = 'Why 2?';
    press(box, { key: 'Enter', code: 'Enter' });
    expect(view.pending).toEqual([
      { file: 'src/a.ts', line: 1, side: 'new', text: 'Why 2?' },
    ]);
    expect(view.querySelector('.uk-diff__send')?.textContent).toContain(
      'Send 1 comment'
    );
    press(view, { key: 'Enter', code: 'Enter', ctrlKey: true });
    expect(sent).toEqual([
      [{ file: 'src/a.ts', line: 1, side: 'new', text: 'Why 2?' }],
    ]);
    expect(view.pending).toEqual([]);
    expect(view.querySelector('.uk-diff__note')?.textContent).toContain('Sent');
  });

  it('switches to split layout', () => {
    const view = mount();
    view.setAttribute('layout', 'split');
    expect(view.querySelector('.uk-diff__line')?.children).toHaveLength(4);
  });
});
