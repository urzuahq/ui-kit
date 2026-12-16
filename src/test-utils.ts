/**
 * Inserts markup the way a browser does for server HTML: the tree is built
 * first, then connected, so elements upgrade with their children present.
 */
export function render(html: string): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  const first = template.content.firstElementChild as HTMLElement;
  document.body.append(template.content);
  return first;
}
