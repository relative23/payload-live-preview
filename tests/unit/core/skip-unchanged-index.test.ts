import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventEmitter } from '@events/emitter';
import { ElementCache, hasSameBindingPresentation } from '@core/bindings/cache';
import { LivePreviewRuntime } from '@core/session/lifecycle';
import { RuntimeState } from '@core/session/runtime-state';
import type { CachedElement, FieldRenderer } from '@core/types';
import { createTextRenderer } from '@field-types/text';

/**
 * Incremental field-index fast path under `skipUnchanged: true`: proves that
 * steady-state keystrokes resolve only affected top-level keys (plus sibling
 * attributes, localized keys, and unsettled elements) while resetting cleanly
 * across owner switches, locale changes, `transformValue`, and presentation
 * rebuilds.
 */

class IO implements IntersectionObserver {
  readonly root: Element | Document | null = null;
  readonly rootMargin = '';
  readonly thresholds: readonly number[] = [];
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

const TRUSTED = 'https://admin.example.com';

function fireMessage(data: unknown): void {
  window.dispatchEvent(new MessageEvent('message', { data, origin: TRUSTED }));
}

function recordingRenderer(writes: string[]): FieldRenderer {
  return {
    name: 'text',
    render(target, value) {
      const printed = typeof value === 'string' ? value : '<object>';
      writes.push(`${target.fieldName}=${printed}`);
      target.element.textContent = printed;
    },
  };
}

const PAGE = `
  <h1 data-payload-field="title">t</h1>
  <p data-payload-field="subtitle">s</p>
  <p data-payload-field="priceLabel">p</p>
`;

function createRuntime(
  writes: string[],
  options: Record<string, unknown> = {},
): LivePreviewRuntime {
  return new LivePreviewRuntime({
    skipUnchanged: true,
    eventSourcePolicy: 'any',
    renderers: { text: recordingRenderer(writes) },
    originMatcher: (origin) => origin === TRUSTED,
    readyTargets: [TRUSTED],
    emitter: new EventEmitter(),
    debounceMs: 0,
    heartbeatMs: 10 * 60_000,
    enableVisibilityGate: false,
    enableA11y: false,
    warn: () => {},
    ...options,
  });
}

async function update(data: Record<string, unknown>): Promise<void> {
  fireMessage({ type: 'payload-live-preview', data });
  await vi.advanceTimersByTimeAsync(20);
}

beforeEach(() => {
  vi.useFakeTimers();
  globalThis.IntersectionObserver = IO;
  document.body.innerHTML = PAGE;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('skipUnchanged incremental field index', () => {
  it('updates dotted paths and sibling href/src/alt bindings while skipping unrelated fields', async () => {
    document.body.innerHTML = `
      <h1 data-payload-field="hero.title">t</h1>
      <p data-payload-field="hero.subtitle">sub</p>
      <a data-payload-field="ctaLabel" data-payload-href="ctaHref">go</a>
      <img data-payload-field="photo" data-payload-src="photoSrc" data-payload-alt="photoAlt" />
      <p data-payload-field="footer">f</p>
    `;
    const writes: string[] = [];
    const runtime = createRuntime(writes, {
      renderers: {
        text: recordingRenderer(writes),
        url: recordingRenderer(writes),
        image: recordingRenderer(writes),
      },
    });
    runtime.start();

    const base = {
      hero: { title: 'Hello', subtitle: 'Sub' },
      ctaLabel: 'Buy',
      ctaHref: '/buy',
      photo: 'p',
      photoSrc: '/a.jpg',
      photoAlt: 'A',
      footer: 'Foot',
    };
    await update(base);
    expect(writes).toHaveLength(5);

    // Changing only `hero` updates `hero.title`, skips unchanged `hero.subtitle` and the other 3 bindings.
    writes.length = 0;
    await update({ ...base, hero: { title: 'Hi', subtitle: 'Sub' } });
    expect(writes).toEqual(['hero.title=Hi']);
    expect(runtime.inspect().revisions.skippedUnchanged).toBe(4);

    // Changing only a sibling (`ctaHref`, `photoSrc`, `photoAlt`) updates just that binding.
    writes.length = 0;
    await update({ ...base, hero: { title: 'Hi', subtitle: 'Sub' }, ctaHref: '/shop' });
    expect(writes).toEqual(['ctaLabel=Buy']);
    expect(runtime.inspect().revisions.skippedUnchanged).toBe(8);

    writes.length = 0;
    await update({
      ...base,
      hero: { title: 'Hi', subtitle: 'Sub' },
      ctaHref: '/shop',
      photoSrc: '/b.jpg',
    });
    expect(writes).toEqual(['photo=p']);

    writes.length = 0;
    await update({
      ...base,
      hero: { title: 'Hi', subtitle: 'Sub' },
      ctaHref: '/shop',
      photoSrc: '/b.jpg',
      photoAlt: 'B',
    });
    expect(writes).toEqual(['photo=p']);
    runtime.destroy();
  });

  it('handles localized field suffixes and explicit binding locales on the indexed path', async () => {
    document.body.innerHTML = `
      <h1 data-payload-field="title">t</h1>
      <p data-payload-field="tagline" data-payload-locale="fr">tag</p>
      <p data-payload-field="footer">f</p>
    `;
    const writes: string[] = [];
    const runtime = createRuntime(writes);
    runtime.start();

    fireMessage({
      type: 'payload-live-preview',
      locale: 'de',
      data: { title_de: 'Hallo', tagline_fr: 'Bonjour', footer: 'Unten' },
    });
    await vi.advanceTimersByTimeAsync(20);
    expect(writes).toEqual(['title=Hallo', 'tagline=Bonjour', 'footer=Unten']);

    // Update localized message-locale key `title_de` only.
    writes.length = 0;
    fireMessage({
      type: 'payload-live-preview',
      locale: 'de',
      data: { title_de: 'Servus', tagline_fr: 'Bonjour', footer: 'Unten' },
    });
    await vi.advanceTimersByTimeAsync(20);
    expect(writes).toEqual(['title=Servus']);
    expect(runtime.inspect().revisions.skippedUnchanged).toBe(2);

    // Update explicit binding-locale key `tagline_fr` while message locale stays `de`.
    writes.length = 0;
    fireMessage({
      type: 'payload-live-preview',
      locale: 'de',
      data: { title_de: 'Servus', tagline_fr: 'Salut', footer: 'Unten' },
    });
    await vi.advanceTimersByTimeAsync(20);
    expect(writes).toEqual(['tagline=Salut']);
    expect(runtime.inspect().revisions.skippedUnchanged).toBe(4);
    runtime.destroy();
  });

  it('resets incremental scope on owner switch and counts only in-scope skips', async () => {
    document.body.innerHTML = `
      <section data-payload-owner="global:header">
        <h1 data-payload-field="title">h</h1>
        <p data-payload-field="note">n</p>
      </section>
      <section data-payload-owner="global:footer">
        <h2 data-payload-field="title">f</h2>
        <p data-payload-field="note">fn</p>
      </section>
    `;
    const writes: string[] = [];
    const runtime = createRuntime(writes, { scopeBindingsByOwner: true });
    runtime.start();

    fireMessage({
      type: 'payload-live-preview',
      globalSlug: 'header',
      data: { title: 'Same', note: 'N1' },
    });
    await vi.advanceTimersByTimeAsync(20);
    expect(writes).toEqual(['title=Same', 'note=N1']);

    // Consecutive update on the same owner hits the indexed fast path (skips `note`).
    writes.length = 0;
    fireMessage({
      type: 'payload-live-preview',
      globalSlug: 'header',
      data: { title: 'Header2', note: 'N1' },
    });
    await vi.advanceTimersByTimeAsync(20);
    expect(writes).toEqual(['title=Header2']);
    expect(runtime.inspect().revisions.skippedUnchanged).toBe(1);

    // Switching to another owner with the exact same values must NOT skip its bindings.
    writes.length = 0;
    fireMessage({
      type: 'payload-live-preview',
      globalSlug: 'footer',
      data: { title: 'Header2', note: 'N1' },
    });
    await vi.advanceTimersByTimeAsync(20);
    expect(writes).toEqual(['title=Header2', 'note=N1']);

    // Unattributable message (ownerKeys === null) applies and skips nothing.
    writes.length = 0;
    const skipsBefore = runtime.inspect().revisions.skippedUnchanged;
    fireMessage({ type: 'payload-live-preview', data: { title: 'Unscoped', note: 'N1' } });
    await vi.advanceTimersByTimeAsync(20);
    expect(writes).toEqual([]);
    expect(runtime.inspect().revisions.skippedUnchanged).toBe(skipsBefore);
    runtime.destroy();
  });

  it('does not inflate skippedUnchanged for absent fields and delivers them once populated', async () => {
    const writes: string[] = [];
    const runtime = createRuntime(writes);
    runtime.start();

    await update({ title: 'A' });
    expect(writes).toEqual(['title=A']);

    // `subtitle` and `priceLabel` remain absent; only `title` is unchanged -> 1 skip, not 3.
    writes.length = 0;
    await update({ title: 'A' });
    expect(writes).toEqual([]);
    expect(runtime.inspect().revisions.skippedUnchanged).toBe(1);

    // Once `subtitle` arrives, it is rendered immediately.
    writes.length = 0;
    await update({ title: 'A', subtitle: 'Now here' });
    expect(writes).toEqual(['subtitle=Now here']);
    expect(runtime.inspect().revisions.skippedUnchanged).toBe(2);
    runtime.destroy();
  });

  it('re-renders when transformValue is configured even if raw fields did not move', async () => {
    const writes: string[] = [];
    let suffix = 1;
    const runtime = createRuntime(writes, {
      transformValue: (_field: string, value: unknown) => `${String(value)}-${String(suffix)}`,
    });
    runtime.start();

    await update({ title: 'A', subtitle: 'B', priceLabel: 'C' });
    writes.length = 0;
    suffix = 2;
    await update({ title: 'A', subtitle: 'B', priceLabel: 'C' });
    expect(writes).toEqual(['title=A-2', 'subtitle=B-2', 'priceLabel=C-2']);
    runtime.destroy();
  });

  it('re-renders when a rebuilt binding changes presentation attributes such as data-payload-attribute', async () => {
    document.body.innerHTML = `<a data-payload-field="title">initial</a>`;
    const writes: string[] = [];
    const runtime = createRuntime(writes, {
      renderers: { url: recordingRenderer(writes), text: recordingRenderer(writes) },
    });
    runtime.start();

    await update({ title: 'same' });
    expect(writes).toEqual(['title=same']);

    const el = document.querySelector('[data-payload-field="title"]')!;
    el.setAttribute('data-payload-attribute', 'title');
    await vi.advanceTimersByTimeAsync(250);

    await update({ title: 'same' });
    expect(el.getAttribute('title')).toBe('same');
    runtime.destroy();
  });

  it('tracks multiple elements sharing a field name until every element settles, including under owner scoping', async () => {
    document.body.innerHTML = `
      <section data-payload-owner="global:header">
        <h1 data-payload-field="title">first</h1>
        <h2 data-payload-field="title"><span>wrapped</span></h2>
        <p data-payload-field="missing">m</p>
      </section>
    `;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const runtime = new LivePreviewRuntime({
      eventSourcePolicy: 'any',
      renderers: { text: createTextRenderer() },
      originMatcher: (origin) => origin === TRUSTED,
      readyTargets: [TRUSTED],
      emitter: new EventEmitter(),
      debounceMs: 0,
      heartbeatMs: 10 * 60_000,
      enableVisibilityGate: false,
      enableA11y: false,
      warn: () => {},
      skipUnchanged: true,
      scopeBindingsByOwner: true,
    });
    runtime.start();

    const first = document.querySelector('h1')!;
    const second = document.querySelector('h2')!;
    // First message: `h1` writes, `h2` is refused (structured child), `missing` is absent.
    fireMessage({ type: 'payload-live-preview', globalSlug: 'header', data: { title: 'Hello' } });
    await vi.advanceTimersByTimeAsync(20);
    expect(first.textContent).toBe('Hello');
    expect(second.firstElementChild?.textContent).toBe('wrapped');

    // Unwrap `h2` and send the same `title` again: `title` stayed unsettled because `h2` had not settled.
    second.replaceChildren();
    fireMessage({ type: 'payload-live-preview', globalSlug: 'header', data: { title: 'Hello' } });
    await vi.advanceTimersByTimeAsync(20);
    expect(second.textContent).toBe('Hello');

    // Next message with `missing` populated lands on the indexed owner-scoped path.
    fireMessage({
      type: 'payload-live-preview',
      globalSlug: 'header',
      data: { title: 'Hello', missing: 'Found' },
    });
    await vi.advanceTimersByTimeAsync(20);
    expect(document.querySelector('[data-payload-field="missing"]')?.textContent).toBe('Found');

    warn.mockRestore();
    runtime.destroy();
  });

  it('settles cleanly even when an unsettled entry is already settled or its field left the cache', () => {
    const cache = new ElementCache();
    cache.buildFromRoot(document.body);
    const title = cache.get('title')![0]!;
    const state = new RuntimeState();

    // Settling an element whose owner has no unsettled set is a safe no-op.
    state.settleElement(cache, title);
    expect(state.unsettledByOwner.size).toBe(0);

    // Settling an element whose field was removed from the cache clears its unsettled record.
    state.markUnsettled(title);
    cache.remove(title.element);
    state.settleElement(cache, title);
    expect(state.unsettledByOwner.size).toBe(0);

    // Two owners sharing a field name settle independently and scope unsettled lookups by owner.
    document.body.innerHTML = `
      <section data-payload-owner="global:header"><h1 data-payload-field="title">h</h1></section>
      <section data-payload-owner="global:footer"><h2 data-payload-field="title">f</h2></section>
    `;
    cache.buildFromRoot(document.body);
    const [headerTitle, footerTitle] = cache.get('title')!;
    state.markUnsettled(headerTitle!);
    state.markUnsettled(footerTitle!);
    state.lastAppliedIdentity.set(headerTitle!.element, 'v1');
    state.settleElement(cache, headerTitle!);
    expect(state.unsettledByOwner.has('global:header')).toBe(false);
    expect(state.unsettledByOwner.has('global:footer')).toBe(true);

    const headerCandidates = new Set<string>();
    state.addUnsettledInScope(['global:header'], headerCandidates);
    expect([...headerCandidates]).toEqual([]);
    const footerCandidates = new Set<string>();
    state.addUnsettledInScope(['global:footer'], footerCandidates);
    expect([...footerCandidates]).toEqual(['title']);
  });

  it('keeps applied identity across a cache rebuild when binding presentation did not change', async () => {
    const writes: string[] = [];
    const runtime = createRuntime(writes);
    runtime.start();

    await update({ title: 'A', subtitle: 'B', priceLabel: 'C' });
    expect(writes).toHaveLength(3);

    // Adding a new binding triggers `rebuildCache`; existing bindings keep their applied identity.
    const extra = document.createElement('span');
    extra.setAttribute('data-payload-field', 'extra');
    document.body.append(extra);
    await vi.advanceTimersByTimeAsync(250);

    writes.length = 0;
    await update({ title: 'A', subtitle: 'B', priceLabel: 'C', extra: 'E' });
    expect(writes).toEqual(['extra=E']);
    runtime.destroy();
  });

  it('uses the field index instead of scanning every cached binding on steady-state keystrokes', async () => {
    const indexSpy = vi.spyOn(ElementCache.prototype, 'fieldNamesForChanged');
    const writes: string[] = [];
    const runtime = createRuntime(writes);
    runtime.start();

    // Baseline requires a full pass (no indexed lookup).
    await update({ title: 'A', subtitle: 'B', priceLabel: 'C' });
    expect(indexSpy).toHaveBeenCalledTimes(0);

    // Subsequent keystroke changing one field uses the indexed path.
    await update({ title: 'A2', subtitle: 'B', priceLabel: 'C' });
    expect(indexSpy).toHaveBeenCalledTimes(1);
    expect(runtime.inspect().revisions.skippedUnchanged).toBe(2);

    // Changing locale forces a full scan again; the next edit at the new locale returns to indexed.
    fireMessage({
      type: 'payload-live-preview',
      locale: 'de',
      data: { title: 'A2', subtitle: 'B', priceLabel: 'C' },
    });
    await vi.advanceTimersByTimeAsync(20);
    expect(indexSpy).toHaveBeenCalledTimes(1);

    fireMessage({
      type: 'payload-live-preview',
      locale: 'de',
      data: { title: 'A3', subtitle: 'B', priceLabel: 'C' },
    });
    await vi.advanceTimersByTimeAsync(20);
    expect(indexSpy).toHaveBeenCalledTimes(2);

    indexSpy.mockRestore();
    runtime.destroy();
  });

  it.each([
    ['fieldType', { fieldType: 'number' as const }],
    ['explicitFieldType', { explicitFieldType: true }],
    ['targetAttribute', { targetAttribute: 'title' }],
    ['hrefField', { hrefField: 'ctaUrl' }],
    ['srcField', { srcField: 'imgUrl' }],
    ['altField', { altField: 'imgAlt' }],
    ['arrayTemplate', { arrayTemplate: '<li>{{name}}</li>' }],
    ['arraySeparator', { arraySeparator: ' | ' }],
    ['format', { format: 'number:2' }],
    ['hidesWhenEmpty', { hidesWhenEmpty: true }],
  ] as const)('hasSameBindingPresentation detects a change in %s', (_label, delta) => {
    const base: CachedElement = {
      element: document.createElement('span'),
      fieldName: 'title',
      fieldType: 'text',
      explicitFieldType: false,
    };
    expect(hasSameBindingPresentation(base, { ...base })).toBe(true);
    expect(hasSameBindingPresentation(base, { ...base, ...delta })).toBe(false);
  });
});
