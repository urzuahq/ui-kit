import { handleEscape, pushEscape } from './keys';

let listening = false;

function onKeyDown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  if (handleEscape()) event.preventDefault();
}

/** Registers a dismissible layer on the shared Esc stack; returns its remover. */
export function openLayer(close: () => void): () => void {
  if (!listening && typeof document !== 'undefined') {
    document.addEventListener('keydown', onKeyDown);
    listening = true;
  }
  return pushEscape(() => {
    close();
    return true;
  });
}
