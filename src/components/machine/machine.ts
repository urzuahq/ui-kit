import { define, el } from '../../core/dom';
import { formatAge, onTick, parseSince } from '../../core/time';
import type { UsageLevel } from '../usage-meter/usage-meter';
import { usageLevel } from '../usage-meter/usage-meter';

export type MachineStatus = 'online' | 'degraded' | 'offline';

export const MACHINE_STATUS: Record<
  MachineStatus,
  { label: string; glyph: string }
> = {
  online: { label: 'Online', glyph: 'ready' },
  degraded: { label: 'Degraded', glyph: 'unverified' },
  offline: { label: 'Offline', glyph: 'offline' },
};

export const LEVEL_TEXT: Record<UsageLevel, string> = {
  ok: '',
  warn: 'getting close',
  high: 'near limit',
};

/** Percent used (0–100) to the usage-meter bands: 70% and 90%. */
export function machineLevel(percent: number): UsageLevel {
  return usageLevel(percent / 100);
}

export function lastSeenText(ms: number): string {
  return ms < 5000 ? 'just now' : `${formatAge(ms)} ago`;
}

const METERS = [
  ['cpu', 'CPU'],
  ['memory', 'Memory'],
  ['disk', 'Disk'],
] as const;

function status(value: string | null): MachineStatus {
  return value === 'degraded' || value === 'offline' ? value : 'online';
}

function meter(label: string, percent: number): HTMLElement {
  const pct = Math.round(Math.max(0, Math.min(100, percent)));
  const level = machineLevel(pct);
  const row = el(
    'div',
    { class: 'uk-machine-card__meter', 'data-level': level },
    el('dt', { class: 'uk-machine-card__label' }, label),
    el(
      'dd',
      { class: 'uk-machine-card__reading' },
      el('span', {
        class: 'uk-machine-card__bar',
        'aria-hidden': 'true',
        style: `--uk-usage: ${pct}%`,
      }),
      el('span', { class: 'uk-machine-card__pct' }, `${pct}%`)
    )
  );
  if (level !== 'ok') {
    row
      .querySelector('dd')
      ?.append(
        el('span', { class: 'uk-machine-card__level' }, LEVEL_TEXT[level])
      );
  }
  return row;
}

/**
 * `<uk-machine name="build-02" status="degraded" since="-240" cpu="93" memory="48" disk="71" sessions="3">`
 * Renders the `.uk-machine-card` markup and keeps "Last seen 4m ago" ticking.
 * With no `name` it adopts server markup and only ticks `.uk-machine-card__ago[data-at]`.
 */
export class Machine extends HTMLElement {
  static observedAttributes = [
    'name',
    'status',
    'since',
    'cpu',
    'memory',
    'disk',
    'sessions',
  ];

  private stop: (() => void) | null = null;
  /** Resolved once, so a relative `since` ("-240") keeps ageing. */
  private at: number | null = null;

  connectedCallback(): void {
    this.at = parseSince(this.getAttribute('since'));
    this.classList.add('uk-machine-card');
    if (this.hasAttribute('name')) this.render();
    this.stop = onTick(this.tick);
    this.tick(Date.now());
  }

  disconnectedCallback(): void {
    this.stop?.();
    this.stop = null;
  }

  attributeChangedCallback(name: string): void {
    if (name === 'since') this.at = parseSince(this.getAttribute('since'));
    if (!this.isConnected) return;
    if (this.hasAttribute('name')) this.render();
    this.tick(Date.now());
  }

  private render(): void {
    const st = status(this.getAttribute('status'));
    const info = MACHINE_STATUS[st];
    this.dataset.status = st;
    const meters = METERS.flatMap(([attr, label]) => {
      const raw = this.getAttribute(attr);
      return raw === null || raw === '' ? [] : [meter(label, Number(raw))];
    });
    const parts: HTMLElement[] = [
      el(
        'header',
        { class: 'uk-machine-card__head' },
        el(
          'h3',
          { class: 'uk-machine-card__name' },
          this.getAttribute('name') ?? ''
        ),
        el(
          'span',
          { class: 'uk-machine-card__status' },
          el('span', {
            class: 'uk-glyph',
            'data-state': info.glyph,
            'aria-hidden': 'true',
          }),
          info.label
        )
      ),
      el(
        'p',
        { class: 'uk-machine-card__seen' },
        'Last seen ',
        el('span', { class: 'uk-machine-card__ago' })
      ),
    ];
    if (meters.length > 0) {
      parts.push(el('dl', { class: 'uk-machine-card__meters' }, ...meters));
    }
    const sessions = this.getAttribute('sessions');
    if (sessions !== null && sessions !== '') {
      const n = Number(sessions);
      parts.push(
        el(
          'p',
          { class: 'uk-machine-card__sessions' },
          el('strong', {}, String(n)),
          n === 1 ? ' running session' : ' running sessions'
        )
      );
    }
    this.replaceChildren(...parts);
  }

  private tick = (now: number): void => {
    for (const ago of this.querySelectorAll<HTMLElement>(
      '.uk-machine-card__ago'
    )) {
      const at = this.at ?? Number(ago.dataset.at);
      if (Number.isFinite(at) && at > 0)
        ago.textContent = lastSeenText(now - at);
    }
  };
}

define('uk-machine', Machine);
