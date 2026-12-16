import { define, nextId, whenParsed } from '../../core/dom';

export interface TabDetail {
  id: string;
  tab: HTMLElement;
}

/**
 * `<uk-tabs [manual]>` over a `[role="tablist"]` of `[role="tab"]` buttons
 * with `aria-controls` and matching `[role="tabpanel"]`s. Mark the selected
 * tab with `aria-selected="true"` in the server HTML and hide the other
 * panels with `hidden`; no script is needed for that state. Arrows, Home and
 * End move focus and select, or only focus with `manual` (Enter/Space then
 * selects). Fires `uk-tab`.
 */
export class Tabs extends HTMLElement {
  private list: HTMLElement | null = null;

  connectedCallback(): void {
    whenParsed(() => {
      this.list = this.querySelector<HTMLElement>('[role="tablist"]');
      if (!this.list) return;
      const tabs = this.tabs;
      for (const tab of tabs) {
        if (!tab.id) tab.id = nextId('uk-tab');
      }
      const current =
        tabs.find(t => t.getAttribute('aria-selected') === 'true') ??
        tabs.find(t => !t.hasAttribute('disabled'));
      if (current) this.select(current, false);
      this.list.addEventListener('click', this.onClick);
      this.list.addEventListener('keydown', this.onKeyDown);
    });
  }

  disconnectedCallback(): void {
    this.list?.removeEventListener('click', this.onClick);
    this.list?.removeEventListener('keydown', this.onKeyDown);
  }

  get manual(): boolean {
    return this.hasAttribute('manual');
  }

  private get tabs(): HTMLElement[] {
    return [
      ...(this.list?.querySelectorAll<HTMLElement>('[role="tab"]') ?? []),
    ];
  }

  private panelOf(tab: HTMLElement): HTMLElement | null {
    const id = tab.getAttribute('aria-controls');
    return id ? document.getElementById(id) : null;
  }

  select(tab: HTMLElement, announce = true): void {
    for (const t of this.tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = this.panelOf(t);
      if (panel) {
        panel.hidden = !on;
        if (!panel.getAttribute('aria-labelledby')) {
          panel.setAttribute('aria-labelledby', t.id);
        }
      }
    }
    if (announce) {
      this.dispatchEvent(
        new CustomEvent<TabDetail>('uk-tab', {
          detail: { id: tab.getAttribute('aria-controls') ?? tab.id, tab },
          bubbles: true,
        })
      );
    }
  }

  private onClick = (event: Event): void => {
    const tab = (event.target as HTMLElement).closest<HTMLElement>(
      '[role="tab"]'
    );
    if (tab && !tab.hasAttribute('disabled')) this.select(tab);
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    const tabs = this.tabs.filter(t => !t.hasAttribute('disabled'));
    const at = tabs.indexOf(
      (event.target as HTMLElement).closest<HTMLElement>(
        '[role="tab"]'
      ) as HTMLElement
    );
    if (at < 0) return;
    let next: number;
    switch (event.key) {
      case 'ArrowRight':
        next = (at + 1) % tabs.length;
        break;
      case 'ArrowLeft':
        next = (at - 1 + tabs.length) % tabs.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = tabs.length - 1;
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (this.manual) this.select(tabs[at] as HTMLElement);
        return;
      default:
        return;
    }
    event.preventDefault();
    const tab = tabs[next] as HTMLElement;
    if (this.manual) {
      for (const t of this.tabs) t.tabIndex = t === tab ? 0 : -1;
    } else {
      this.select(tab);
    }
    tab.focus();
  };
}

define('uk-tabs', Tabs);
