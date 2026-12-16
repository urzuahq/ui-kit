import '../src/index';

import type { DecisionDetail } from '../src/components/approval-card/approval-card';
import {
  type AttentionBadge,
  flash,
} from '../src/components/attention/attention';
import { auditRow } from '../src/components/audit-trail/audit-trail';
import type { BatchDetail } from '../src/components/batch-approval/batch-approval';
import { syncIndeterminate } from '../src/components/choice/choice';
import type {
  CommandDetail,
  CommandPalette,
} from '../src/components/command-palette/command-palette';
import { ICON_NAMES } from '../src/components/icon/names';
import { renderKeymap } from '../src/components/shortcut-sheet/shortcut-sheet';
import { createTabTitle } from '../src/components/tab-title/tab-title';
import {
  toast,
  type ToastOptions,
  type ToastPosition,
  type ToastRegion,
} from '../src/components/toast/toast';
import {
  bindingFor,
  comboLabel,
  digitOf,
  handleEscape,
} from '../src/core/keys';
import { SECTIONS, STATES } from '../src/states';
import type { TokensJson } from '../src/tokens/render';

declare const __VERSION__: string;

let uid = 0;

function dedent(source: string): string {
  const lines = source.replace(/^\n+|\s+$/g, '').split('\n');
  const indent = Math.min(
    ...lines.filter(l => l.trim()).map(l => /^ */.exec(l)?.[0].length ?? 0)
  );
  return lines.map(l => l.slice(indent)).join('\n');
}

function expandStates(root: ParentNode): void {
  for (const node of [...root.querySelectorAll('[data-each-state]')]) {
    const template = node.outerHTML.replace(' data-each-state=""', '');
    const html = STATES.map(s =>
      template
        .replaceAll('{{id}}', s.id)
        .replaceAll('{{label}}', s.label)
        .replaceAll('{{tone}}', s.tone)
        .replaceAll('{{age}}', String(s.precedence * 97))
    ).join('');
    node.insertAdjacentHTML('afterend', html);
    node.remove();
  }
}

function render(template: HTMLTemplateElement): DocumentFragment {
  uid += 1;
  const html = template.innerHTML.replaceAll('{{uid}}', String(uid));
  const holder = document.createElement('template');
  holder.innerHTML = html;
  expandStates(holder.content);
  return holder.content;
}

function sourceOf(template: HTMLTemplateElement): string {
  const holder = document.createElement('template');
  holder.innerHTML = template.innerHTML.replaceAll('{{uid}}', '1');
  for (const node of holder.content.querySelectorAll('[data-each-state]')) {
    const first = STATES[3];
    if (!first) continue;
    node.outerHTML = node.outerHTML
      .replace(' data-each-state=""', '')
      .replaceAll('{{id}}', first.id)
      .replaceAll('{{label}}', first.label)
      .replaceAll('{{tone}}', first.tone)
      .replaceAll('{{age}}', '300');
  }
  return dedent(holder.innerHTML.replaceAll('=""', ''));
}

function mountDemos(): void {
  for (const template of document.querySelectorAll<HTMLTemplateElement>(
    'template.g-demo'
  )) {
    const demo = document.createElement('div');
    demo.className = 'g-demo';
    if (template.hasAttribute('data-plain')) {
      const pane = document.createElement('div');
      pane.className = 'g-pane g-pane--plain';
      pane.append(render(template));
      demo.append(pane);
    } else {
      for (const theme of ['dark', 'light']) {
        const pane = document.createElement('div');
        pane.className = 'g-pane';
        pane.dataset.theme = theme;
        pane.dataset.label = theme === 'dark' ? 'Dark' : 'Light';
        pane.append(render(template));
        demo.append(pane);
      }
      const details = document.createElement('details');
      details.className = 'g-source';
      const summary = document.createElement('summary');
      summary.textContent = 'HTML';
      const pre = document.createElement('pre');
      pre.className = 'g-code';
      pre.textContent = sourceOf(template);
      details.append(summary, pre);
      demo.append(details);
    }
    template.replaceWith(demo);
  }
}

function mountNav(): void {
  const nav = document.querySelector('[data-nav]');
  if (!nav) return;
  const groups = new Map<string, HTMLElement[]>();
  for (const section of document.querySelectorAll<HTMLElement>(
    '.g-section[id]'
  )) {
    const phase = section.dataset.phase ?? 'Other';
    groups.set(phase, [...(groups.get(phase) ?? []), section]);
  }
  for (const [phase, sections] of groups) {
    const heading = document.createElement('p');
    heading.className = 'uk-caps g-nav__phase';
    heading.textContent = phase;
    const list = document.createElement('ul');
    for (const section of sections) {
      const title = section.querySelector('h1, h2')?.textContent ?? section.id;
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#${section.id}`;
      link.textContent = section.id === 'overview' ? 'Overview' : title;
      item.append(link);
      list.append(item);
    }
    nav.append(heading, list);
  }
}

function mountStateTable(): void {
  const sectionLabel = new Map(SECTIONS.map(s => [s.id, s.label]));
  for (const table of document.querySelectorAll('[data-state-table]')) {
    table.innerHTML = `<thead><tr><th>#</th><th>State</th><th>Glyph</th><th>Tone</th><th>Motion</th><th>Section</th><th><code>state=</code></th></tr></thead>`;
    const body = document.createElement('tbody');
    for (const s of STATES) {
      const row = document.createElement('tr');
      row.innerHTML = `<td class="uk-num">${s.precedence}</td><td><uk-state-label state="${s.id}"></uk-state-label></td><td>${s.glyph}</td><td>${s.tone}</td><td>${s.motion}</td><td>${sectionLabel.get(s.section) ?? ''}</td><td><code>${s.id}</code></td>`;
      body.append(row);
    }
    table.append(body);
  }
}

async function mountTokens(): Promise<void> {
  const host = document.querySelector('[data-tokens]');
  if (!host) return;
  const tokens = (await (await fetch('tokens.json')).json()) as TokensJson;
  const groups = [
    'bg',
    'text',
    'border',
    'accent',
    'status',
    'diff',
    'field',
    'chart',
    'identity',
  ];
  for (const group of groups) {
    const keys = Object.keys(tokens.themes.dark).filter(
      k => k.startsWith(`${group}.`) && tokens.themes.dark[k]?.startsWith('#')
    );
    const block = document.createElement('div');
    block.className = 'g-token-group';
    block.innerHTML = `<h3>${group}</h3>`;
    const grid = document.createElement('div');
    grid.className = 'g-swatches';
    for (const key of keys) {
      const name = `--uk-${key.replaceAll('.', '-')}`;
      const cell = document.createElement('div');
      cell.className = 'g-swatch';
      cell.innerHTML = `<span class="g-swatch__chips"><span style="background:linear-gradient(${tokens.themes.dark[key]},${tokens.themes.dark[key]}),${tokens.themes.dark['bg.canvas']}"></span><span style="background:linear-gradient(${tokens.themes.light[key]},${tokens.themes.light[key]}),${tokens.themes.light['bg.canvas']}"></span></span><code>${name}</code><span class="g-swatch__values uk-mono">${tokens.themes.dark[key]} / ${tokens.themes.light[key]}</span>`;
      grid.append(cell);
    }
    block.append(grid);
    host.append(block);
  }
  const scale = document.createElement('div');
  scale.className = 'g-token-group';
  const dark = tokens.themes.dark;
  const rows = (prefix: string, draw: (v: string) => string): string =>
    Object.keys(dark)
      .filter(k => k.startsWith(prefix))
      .map(
        k =>
          `<div class="g-scale-row"><code>--uk-${k.replaceAll('.', '-')}</code><span class="uk-mono g-scale-value">${dark[k]}</span>${draw(dark[k] ?? '')}</div>`
      )
      .join('');
  scale.innerHTML = `
    <h3>type</h3>${rows('text.1', v => `<span style="font-size:${v}">Needs answer 12m</span>`)}${rows('text.2', v => `<span style="font-size:${v};letter-spacing:-0.01em">Needs answer</span>`)}
    <h3>space</h3>${rows('space.', v => `<span class="g-bar" style="width:${v}"></span>`)}
    <h3>radius</h3>${rows('radius.', v => `<span class="g-radius" style="border-radius:${v}"></span>`)}
    <h3>elevation</h3>${rows('shadow.', () => '')}
    <h3>motion</h3>${rows('duration.', () => '')}${rows('ease.', () => '')}
    <h3>sizes</h3>${rows('size.control', v => `<span class="g-bar" style="width:${v};height:${v}"></span>`)}${rows('size.row', () => '')}${rows('size.icon', v => `<span class="uk-icon" data-icon="sparkle" style="--uk-icon-size:${v}"></span>`)}
    <h3>layers</h3>${rows('z.', () => '')}
    <h3>opacity</h3>${rows('opacity.', v => `<span class="g-bar" style="width:48px;opacity:${v}"></span>`)}
    <h3>lines</h3>${rows('line.', v => `<span class="g-bar" style="width:48px;height:${v}"></span>`)}
    <h3>breakpoints</h3>${rows('breakpoint.', () => '')}`;
  host.append(scale);
}

function mountControls(): void {
  const root = document.documentElement;
  const remember = (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage can be blocked; the choice then lasts for this page only.
    }
  };
  const recall = (key: string, allowed: string[], fallback: string): string => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(key);
    } catch {
      saved = null;
    }
    return saved && allowed.includes(saved) ? saved : fallback;
  };
  const check = (name: string, value: string): void => {
    const radio = document.querySelector<HTMLInputElement>(
      `input[name="${name}"][value="${value}"]`
    );
    if (radio) radio.checked = true;
  };
  // The page and the demo panes are themed separately: the page defaults to light.
  const setPage = (theme: string): void => {
    root.dataset.theme = theme;
    remember('g-page', theme);
  };
  const setView = (view: string): void => {
    root.dataset.view = view;
    remember('g-view', view);
  };
  const page = recall('g-page', ['light', 'dark'], 'light');
  const view = recall('g-view', ['both', 'dark', 'light'], 'both');
  setPage(page);
  setView(view);
  check('g-page', page);
  check('g-view', view);
  document.addEventListener('change', event => {
    const input = event.target as HTMLInputElement;
    if (input.name === 'g-page') setPage(input.value);
    if (input.name === 'g-contrast') {
      if (input.value === 'more') root.dataset.contrast = 'more';
      else delete root.dataset.contrast;
    }
    if (input.name === 'g-density') {
      if (input.value === 'comfortable') root.dataset.density = 'comfortable';
      else delete root.dataset.density;
    }
    if (input.name === 'g-view') setView(input.value);
    if (input.name === 'g-vision') {
      if (input.value === 'cvd') root.dataset.vision = 'cvd';
      else delete root.dataset.vision;
    }
  });
  document.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLElement>(
      '[data-toast]'
    );
    if (!button?.dataset.toast) return;
    const options = JSON.parse(button.dataset.toast) as ToastOptions & {
      action?: { label: string; key?: string };
    };
    const show = options.position
      ? (opts: ToastOptions) => positioned(options.position!).show(opts)
      : toast;
    show({
      ...options,
      action: options.action
        ? {
            ...options.action,
            onSelect: () => toast({ message: 'Undone', duration: 1500 }),
          }
        : undefined,
      onDismiss: reason => {
        button.dataset.lastDismiss = reason;
      },
    });
  });
  document.addEventListener('click', event => {
    const button = (event.target as Element).closest('[data-g-live]');
    const row = button?.parentElement?.querySelector<HTMLElement>(
      '.uk-session[data-live]'
    );
    if (!row) return;
    row.dataset.state =
      row.dataset.state === 'working' ? 'needs-answer' : 'working';
    row.dataset.since = String(Date.now());
  });
  const tabTitle = createTabTitle();
  let tabCount = 0;
  document.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLElement>(
      '[data-tab-title]'
    );
    if (!button) return;
    const step = button.dataset.tabTitle;
    tabCount =
      step === 'inc'
        ? tabCount + 1
        : step === 'dec'
          ? Math.max(0, tabCount - 1)
          : 0;
    tabTitle.set(tabCount);
    for (const badge of document.querySelectorAll(
      'uk-counter-badge[id^="tt-"]'
    ))
      badge.setAttribute('count', String(tabCount));
  });
  for (const el of document.querySelectorAll('[data-version]')) {
    el.textContent = __VERSION__;
  }
}

function positioned(position: ToastPosition): ToastRegion {
  let region = document.querySelector<ToastRegion>(
    `uk-toast-region[position="${position}"]`
  );
  if (!region) {
    region = document.createElement('uk-toast-region') as ToastRegion;
    region.setAttribute('position', position);
    document.body.append(region);
  }
  return region;
}

function mountKeymaps(): void {
  for (const host of document.querySelectorAll(
    '[data-keymap], [data-keymap-static]'
  )) {
    host.append(renderKeymap());
  }
  for (const kbd of document.querySelectorAll<HTMLElement>('kbd[data-combo]')) {
    kbd.textContent = comboLabel(kbd.dataset.combo ?? '');
  }
}

function mountInbox(): void {
  const inbox = document.querySelector<HTMLElement>('[data-inbox]');
  const log = inbox?.querySelector('[data-log]');
  const map = inbox?.querySelector('[data-keymap]');
  if (!inbox || !log || !map) return;

  const write = (text: string): void => {
    const item = document.createElement('li');
    item.textContent = text;
    log.prepend(item);
    while (log.children.length > 8) log.lastElementChild?.remove();
  };

  const flash = (id: string): void => {
    const row = map.querySelector<HTMLElement>(`[data-binding="${id}"]`);
    if (!row) return;
    row.dataset.hit = '';
    setTimeout(() => delete row.dataset.hit, 600);
  };

  inbox.addEventListener('keydown', event => {
    const binding = bindingFor(event);
    if (binding) flash(binding.id);
    else if (digitOf(event, true)) flash('jump-row');
    else if (digitOf(event)) flash('pick');
  });

  const title = (event: Event): string =>
    (event as CustomEvent<{ row: HTMLElement }>).detail.row?.querySelector(
      '.uk-session__title'
    )?.textContent ?? '';

  const handlers: Record<string, (event: Event) => void> = {
    'uk-open': e => toast({ message: `Open ${title(e)}` }),
    'uk-answer': e => {
      const { row, answer } = (
        e as CustomEvent<{ row: HTMLElement; answer: string }>
      ).detail;
      row.dataset.state = 'working';
      delete row.dataset.unread;
      const summary = row.querySelector('.uk-session__summary');
      if (summary) {
        summary.removeAttribute('data-question');
        summary.textContent = `Got it: ${answer}. Working…`;
      }
      row.dataset.since = String(Date.now());
      toast({
        title: 'Delivered',
        message: `${title(e)} received your answer`,
        tone: 'done',
      });
    },
    'uk-merge': e => {
      const { row } = (e as CustomEvent<{ row: HTMLElement }>).detail;
      row.dataset.state = 'landing';
      setTimeout(() => (row.dataset.state = 'merged'), 1500);
    },
    'uk-to-back': e =>
      toast({ message: `${title(e)} moved to the back of the queue` }),
  };
  for (const type of [
    'uk-open',
    'uk-answer',
    'uk-clear',
    'uk-remove',
    'uk-archive',
    'uk-merge',
    'uk-to-back',
    'uk-shortcuts',
    'uk-palette',
  ]) {
    inbox.addEventListener(type, event => {
      const name = title(event);
      const answer = (event as CustomEvent<{ answer?: string }>).detail.answer;
      write(
        `${type}${name ? ` · ${name}` : ''}${answer ? ` · "${answer}"` : ''}`
      );
      handlers[type]?.(event);
    });
  }
  write('Click a row, then try J, K, Space, 1, Enter, E, Esc');
}

function mountAudit(): void {
  const prepend = (row: () => HTMLLIElement): void => {
    for (const list of document.querySelectorAll('.uk-audit[data-live]')) {
      list.prepend(row());
    }
  };
  document.addEventListener('uk-decision', event => {
    const card = event.target as Element;
    const d = (event as CustomEvent<DecisionDetail>).detail;
    prepend(() =>
      auditRow({
        at: d.at,
        by: d.by,
        decision: d.decision,
        what: card.querySelector('.uk-code')?.textContent?.trim() ?? '',
        agent: card.querySelector('.uk-agent')?.textContent?.trim(),
        via: d.policy?.pattern ? `${d.via} · rule ${d.policy.pattern}` : d.via,
      })
    );
  });
  document.addEventListener('uk-batch', event => {
    const d = (event as CustomEvent<BatchDetail>).detail;
    // Stands in for the server's reply, so the pending state shows briefly.
    setTimeout(() => d.confirm(), 900);
    prepend(() =>
      auditRow({
        at: d.at,
        by: d.by,
        decision: 'batch-allow',
        what: d.pattern,
        count: d.ids.length,
        via: 'hold',
      })
    );
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && handleEscape())
      event.preventDefault();
  });
}

function mountAttention(): void {
  const badge = document.querySelector<AttentionBadge>('#g-attn');
  document.addEventListener('click', event => {
    const target = event.target as Element;
    const step = target.closest<HTMLElement>('[data-attn]');
    if (step && badge) {
      badge.count = Math.max(0, badge.count + Number(step.dataset.attn));
    }
    const again = target.closest('[data-flash]');
    const ring = again?.closest('[data-attention]');
    if (ring) flash(ring);
  });
  for (const ring of document.querySelectorAll('[data-attention="needs"]')) {
    flash(ring);
  }
}

function mountPalette(): void {
  const palette = document.querySelector<CommandPalette>('#g-palette');
  const list = document.querySelector('#g-palette-list');
  if (!palette || !list) return;
  for (const section of document.querySelectorAll<HTMLElement>(
    '.g-section[id]'
  )) {
    const title = section.querySelector('h2')?.textContent ?? section.id;
    const item = document.createElement('li');
    item.className = 'uk-palette__item';
    item.dataset.id = section.id;
    item.dataset.keywords = section.dataset.phase ?? '';
    item.innerHTML = `<span class="uk-palette__title"></span><span class="uk-palette__meta"></span>`;
    (item.firstElementChild as HTMLElement).textContent = title;
    (item.lastElementChild as HTMLElement).textContent =
      section.dataset.phase ?? '';
    list.append(item);
  }
  palette.refresh();
  document.addEventListener('uk-command', event => {
    const { id } = (event as CustomEvent<CommandDetail>).detail;
    if (event.target === palette) {
      location.hash = id;
    } else {
      toast({ message: `Command: ${id}` });
    }
  });
}

function mountIcons(): void {
  const host = document.querySelector('[data-icons]');
  if (!host) return;
  for (const name of ICON_NAMES) {
    const cell = document.createElement('div');
    cell.className = 'g-icon';
    cell.innerHTML = `<span class="uk-icon uk-icon--lg" data-icon="${name}" aria-hidden="true"></span><code>${name}</code>`;
    host.append(cell);
  }
}

mountIcons();
mountDemos();
syncIndeterminate(document);
mountAudit();
mountAttention();
mountPalette();
mountKeymaps();
mountInbox();
mountStateTable();
mountNav();
mountControls();
void mountTokens();

const only = new URLSearchParams(location.search).get('only');
if (only) {
  const keep = new Set(only.split(','));
  for (const section of document.querySelectorAll<HTMLElement>(
    '.g-section[id]'
  )) {
    section.hidden = !keep.has(section.id);
  }
}
