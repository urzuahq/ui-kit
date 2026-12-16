/** Numbered options (`.uk-option`) shared by QuestionCard and PeekPanel. */

export function optionsIn(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('.uk-option')];
}

export function optionValue(option: HTMLElement): string {
  return (
    option.dataset.value ??
    option.querySelector('.uk-option__label')?.textContent?.trim() ??
    option.textContent?.trim() ??
    ''
  );
}

export function optionLabel(option: HTMLElement): string {
  return (
    option.querySelector('.uk-option__label')?.textContent?.trim() ??
    optionValue(option)
  );
}

/** Numbers options 1–9 and makes them toggle buttons. */
export function prepareOptions(root: ParentNode): void {
  optionsIn(root).forEach((option, i) => {
    if (option.tagName === 'BUTTON') {
      (option as HTMLButtonElement).type = 'button';
    }
    if (!option.hasAttribute('aria-pressed')) {
      option.setAttribute('aria-pressed', 'false');
    }
    const num = option.querySelector('.uk-option__num');
    if (num && !num.textContent?.trim() && i < 9)
      num.textContent = String(i + 1);
  });
}

export function pickOption(
  root: ParentNode,
  index: number,
  multi = false
): HTMLElement | null {
  const options = optionsIn(root);
  const target = options[index];
  if (!target) return null;
  if (multi) {
    const on = target.getAttribute('aria-pressed') === 'true';
    target.setAttribute('aria-pressed', String(!on));
  } else {
    for (const option of options) {
      option.setAttribute('aria-pressed', String(option === target));
    }
  }
  return target;
}

export function pickedOptions(root: ParentNode): HTMLElement[] {
  return optionsIn(root).filter(o => o.getAttribute('aria-pressed') === 'true');
}

export function resetOptions(root: ParentNode): void {
  for (const option of optionsIn(root))
    option.setAttribute('aria-pressed', 'false');
}
