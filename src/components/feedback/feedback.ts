import { define, el, whenParsed } from '../../core/dom';

/**
 * `<uk-banner class="uk-banner" data-tone="warning" dismissible>`. Adds a
 * dismiss button; pressing it hides the banner and fires `uk-dismiss`.
 */
export class Banner extends HTMLElement {
  connectedCallback(): void {
    whenParsed(() => {
      if (!this.hasAttribute('dismissible')) return;
      if (!this.querySelector('[data-dismiss]')) {
        this.append(
          el(
            'button',
            {
              class: 'uk-btn uk-btn--quiet uk-banner__dismiss',
              type: 'button',
              'data-dismiss': '',
              'aria-label': 'Dismiss',
            },
            el('span', {
              class: 'uk-icon',
              'data-icon': 'x',
              'aria-hidden': 'true',
            })
          )
        );
      }
      this.addEventListener('click', this.onClick);
    });
  }

  disconnectedCallback(): void {
    this.removeEventListener('click', this.onClick);
  }

  dismiss(): void {
    if (this.hidden) return;
    this.hidden = true;
    this.dispatchEvent(new CustomEvent('uk-dismiss', { bubbles: true }));
  }

  private onClick = (event: Event): void => {
    if ((event.target as HTMLElement).closest('[data-dismiss]')) this.dismiss();
  };
}

define('uk-banner', Banner);
