import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { toast } from './toast';

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('toast()', () => {
  it('creates one region and announces politely', () => {
    toast({ message: 'Copied' });
    toast({ message: 'Again' });
    expect(document.querySelectorAll('uk-toast-region')).toHaveLength(1);
    expect(document.querySelector('.uk-toast')?.getAttribute('role')).toBe(
      'status'
    );
  });

  it('uses an alert role for errors', () => {
    const { element } = toast({ message: 'Down', tone: 'error' });
    expect(element.getAttribute('role')).toBe('alert');
  });

  it('leaves after its duration', () => {
    const { element } = toast({ message: 'Bye', duration: 1000 });
    vi.advanceTimersByTime(1000);
    expect(element.hasAttribute('data-leaving')).toBe(true);
    vi.advanceTimersByTime(200);
    expect(element.isConnected).toBe(false);
  });

  it('pauses while hovered', () => {
    const { element } = toast({ message: 'Stay', duration: 1000 });
    vi.advanceTimersByTime(500);
    element.dispatchEvent(new Event('pointerenter'));
    vi.advanceTimersByTime(5000);
    expect(element.hasAttribute('data-leaving')).toBe(false);
    element.dispatchEvent(new Event('pointerleave'));
    vi.advanceTimersByTime(600);
    expect(element.hasAttribute('data-leaving')).toBe(true);
  });

  it('runs the action and dismisses', () => {
    const onSelect = vi.fn();
    const { element } = toast({
      message: 'Sent',
      action: { label: 'Undo', key: 'Esc', onSelect },
    });
    (element.querySelector('button') as HTMLButtonElement).click();
    expect(onSelect).toHaveBeenCalledOnce();
    expect(element.hasAttribute('data-leaving')).toBe(true);
  });

  it('stays until dismissed when duration is 0', () => {
    const { element, dismiss } = toast({ message: 'Sticky', duration: 0 });
    vi.advanceTimersByTime(60_000);
    expect(element.hasAttribute('data-leaving')).toBe(false);
    dismiss();
    expect(element.hasAttribute('data-leaving')).toBe(true);
  });

  it('renders a link that dismisses when followed', () => {
    const onDismiss = vi.fn();
    const { element } = toast({
      message: 'PR opened',
      link: { label: 'View PR', href: '/pr/482', target: '_blank' },
      onDismiss,
    });
    const link = element.querySelector('a') as HTMLAnchorElement;
    expect(link.textContent).toBe('View PR');
    expect(link.getAttribute('href')).toBe('/pr/482');
    expect(link.rel).toBe('noopener');
    link.addEventListener('click', e => e.preventDefault());
    link.click();
    expect(onDismiss).toHaveBeenCalledWith('link');
  });

  it('reports why it left, once, by callback and event', () => {
    const onDismiss = vi.fn();
    const heard: string[] = [];
    document.addEventListener('uk-toast-dismiss', e =>
      heard.push((e as CustomEvent<{ reason: string }>).detail.reason)
    );
    const timed = toast({ message: 'Saved', duration: 500, onDismiss });
    vi.advanceTimersByTime(600);
    timed.dismiss();
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledWith('timeout');
    const closed = toast({ message: 'Hi', duration: 0 });
    (
      closed.element.querySelector('[aria-label="Dismiss"]') as HTMLElement
    ).click();
    expect(heard).toEqual(['timeout', 'close']);
  });

  it('places a new region where asked', () => {
    toast({ message: 'Saved', position: 'top-end' });
    const region = document.querySelector('uk-toast-region') as HTMLElement;
    expect(region.getAttribute('position')).toBe('top-end');
  });
});
