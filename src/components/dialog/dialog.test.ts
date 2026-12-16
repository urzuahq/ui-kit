import './dialog';

import { afterEach, describe, expect, it } from 'vitest';

import { render } from '../../test-utils';
import type { DialogCloseDetail, UkDialog } from './dialog';

afterEach(() => document.body.replaceChildren());

function mount(extra = ''): UkDialog {
  return render(`
    <uk-dialog id="dlg" size="sm" ${extra}>
      <dialog class="uk-dialog uk-dialog--confirm" aria-labelledby="dlg-t">
        <div class="uk-dialog__head">
          <h2 id="dlg-t">Delete worker</h2>
          <button class="uk-btn uk-btn--quiet" data-dialog-close value="cancel" aria-label="Close">x</button>
        </div>
        <div class="uk-dialog__body"><p>This cannot be undone.</p></div>
        <div class="uk-dialog__foot">
          <button class="uk-btn" data-dialog-close value="cancel">Cancel</button>
          <button class="uk-btn uk-btn--danger" data-dialog-close data-dialog-confirm value="confirm" ${extra ? 'disabled' : ''}>Delete</button>
        </div>
      </dialog>
    </uk-dialog>`) as UkDialog;
}

const wait = (): Promise<void> => new Promise(r => setTimeout(r, 0));

describe('<uk-dialog>', () => {
  it('adds the size class and opens and closes with a return value', async () => {
    const host = mount();
    const seen: string[] = [];
    host.addEventListener('uk-close', e =>
      seen.push((e as CustomEvent<DialogCloseDetail>).detail.returnValue)
    );
    expect(host.dialog?.classList.contains('uk-dialog--sm')).toBe(true);
    host.open();
    expect(host.isOpen).toBe(true);
    (host.querySelector('[value="confirm"]') as HTMLElement).click();
    await wait();
    expect(host.isOpen).toBe(false);
    expect(seen).toEqual(['confirm']);
  });

  it('opens from a data-dialog-open trigger and restores focus', async () => {
    const host = mount();
    const trigger = render(
      '<button data-dialog-open="dlg">Delete billing-worker</button>'
    );
    trigger.focus();
    trigger.click();
    expect(host.isOpen).toBe(true);
    (
      host.querySelector('.uk-dialog__head [data-dialog-close]') as HTMLElement
    ).click();
    await wait();
    expect(document.activeElement).toBe(trigger);
  });

  it('reports a native cancel (Esc) as closed with an empty value', async () => {
    const host = mount();
    const seen: string[] = [];
    host.addEventListener('uk-close', e =>
      seen.push((e as CustomEvent<DialogCloseDetail>).detail.returnValue)
    );
    host.open();
    host.dialog?.close();
    await wait();
    expect(seen).toEqual(['']);
  });

  it('keeps confirm disabled until the typed text matches', () => {
    const host = mount('confirm-text="delete billing-worker"');
    const confirm = host.querySelector(
      '[data-dialog-confirm]'
    ) as HTMLButtonElement;
    const input = host.querySelector('input') as HTMLInputElement;
    host.open();
    expect(confirm.disabled).toBe(true);
    input.value = 'delete billing';
    input.dispatchEvent(new Event('input'));
    expect(confirm.disabled).toBe(true);
    input.value = 'delete billing-worker';
    input.dispatchEvent(new Event('input'));
    expect(confirm.disabled).toBe(false);
  });

  it('clears the typed text when reopened', async () => {
    const host = mount('confirm-text="delete billing-worker"');
    const input = host.querySelector('input') as HTMLInputElement;
    host.open();
    input.value = 'delete billing-worker';
    input.dispatchEvent(new Event('input'));
    host.close('cancel');
    await wait();
    host.open();
    expect(input.value).toBe('');
    expect(
      (host.querySelector('[data-dialog-confirm]') as HTMLButtonElement)
        .disabled
    ).toBe(true);
  });
});
