/**
 * HTML cannot set a checkbox's indeterminate state, so server markup uses
 * `data-indeterminate`, which the CSS draws. Call this to mirror it onto the
 * property so assistive tech announces "mixed", and again after changes.
 */
export function syncIndeterminate(root: ParentNode = document): void {
  for (const input of root.querySelectorAll<HTMLInputElement>(
    '.uk-checkbox__input[data-indeterminate]'
  )) {
    input.indeterminate = true;
  }
}

/** Sets or clears the mixed state on one checkbox, attribute and property together. */
export function setIndeterminate(
  input: HTMLInputElement,
  mixed: boolean
): void {
  input.indeterminate = mixed;
  input.toggleAttribute('data-indeterminate', mixed);
}
