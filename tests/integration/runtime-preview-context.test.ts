import { describe, expect, it, vi } from 'vitest';
import { type BakedConfigTuple, TRUSTED, bakeConfig } from './runtime-harness';

describe('bootstrapInlineRuntime — preview context', () => {
  it('exposes window.__livePreview with the expected shape', async () => {
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig();
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();
    expect(api).toBeDefined();
    expect(api?.version).toMatch(/^\d+\.\d+\.\d+/);
    expect(typeof api?.destroy).toBe('function');
    expect(typeof api?.refresh).toBe('function');
    expect(typeof api?.refreshAfterNavigation).toBe('function');
    expect(typeof api?.enumerateOrigins).toBe('function');
    expect(typeof api?.inspect).toBe('function');
    expect(window.__livePreview).toBe(api);
    api?.destroy();
  });
  it('inspect() reports the page the inline runtime is actually bound to', async () => {
    // The inline runtime is what every adapter injects, so this is the only
    // path an adapter user can reach a snapshot through — there is no client
    // object to call a method on. Shipping the API to the client alone was
    // exactly the F-36 mistake.
    document.body.innerHTML =
      '<div data-payload-owner="global:home">' +
      '<h1 data-payload-field="title">t</h1>' +
      '<p data-payload-field="subtitle">s</p>' +
      '</div>';
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig();
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();

    const snapshot = api?.inspect();
    expect(snapshot?.started).toBe(true);
    expect(snapshot?.bindings.fieldNames).toEqual(['subtitle', 'title']);
    expect(snapshot?.bindings.owners).toEqual(['global:home']);
    expect(snapshot?.origins.trusted.length).toBeGreaterThan(0);
    expect(snapshot?.version).toBe(api?.version);
    api?.destroy();
  });
  it('inspect() reports the origin the runtime locked onto', async () => {
    document.body.innerHTML = '<h1 data-payload-field="title">old</h1>';
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig();
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();

    expect(api?.inspect().origins.locked).toBeUndefined();
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'payload-live-preview', data: { title: 'new' } },
        origin: TRUSTED,
      }),
    );
    await vi.advanceTimersByTimeAsync(100);

    expect(api?.inspect().origins.locked).toBe(TRUSTED);
    expect(api?.inspect().revisions.accepted).toBe(1);
    api?.destroy();
  });
  it('destroy() clears window.__livePreview so a re-bootstrap starts fresh', async () => {
    document.body.innerHTML = '<h1 data-payload-field="title">old</h1>';
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig();
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');

    const first = bootstrapInlineRuntime();
    expect(window.__livePreview).toBe(first);
    first?.destroy();
    // The global handle must be gone, not a dead API.
    expect(window.__livePreview).toBeUndefined();

    // A second bootstrap must produce a NEW, live runtime — not return
    // the destroyed one — and actually process updates.
    const second = bootstrapInlineRuntime();
    expect(second).toBeDefined();
    expect(second).not.toBe(first);
    expect(window.__livePreview).toBe(second);
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'payload-live-preview', data: { title: 'after rebootstrap' } },
        origin: TRUSTED,
      }),
    );
    await vi.advanceTimersByTimeAsync(50);
    expect(document.querySelector('h1')?.textContent).toBe('after rebootstrap');
    second?.destroy();
  });
  it('rolls back a started runtime when publishing the global handle fails', async () => {
    document.body.innerHTML = '<h1 data-payload-field="title">stable</h1>';
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig();
    const originalDefineProperty = Object.defineProperty;
    const publishError = new Error('global handle is not configurable');
    const defineProperty = vi
      .spyOn(Object, 'defineProperty')
      .mockImplementation((target, property, descriptor) => {
        if (target === window && property === '__livePreview') throw publishError;
        return originalDefineProperty(target, property, descriptor);
      });

    try {
      const { bootstrapInlineRuntime } = await import('@core/session/runtime');

      expect(() => bootstrapInlineRuntime()).toThrow(publishError);
      expect(window.__livePreview).toBeUndefined();
      expect(vi.getTimerCount()).toBe(0);

      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'payload-live-preview', data: { title: 'leaked update' } },
          origin: TRUSTED,
        }),
      );
      await vi.advanceTimersByTimeAsync(50);

      expect(document.querySelector('h1')?.textContent).toBe('stable');
    } finally {
      defineProperty.mockRestore();
    }
  });
  it('processes a valid postMessage and updates the DOM', async () => {
    document.body.innerHTML = '<h1 data-payload-field="title">old</h1>';
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig();
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'payload-live-preview', data: { title: 'new title' } },
        origin: TRUSTED,
      }),
    );
    await vi.advanceTimersByTimeAsync(50);
    expect(document.querySelector('h1')?.textContent).toBe('new title');
    api?.destroy();
  });
  it('survives a back/forward-cache restore instead of going quiet', async () => {
    document.body.innerHTML = '<h1 data-payload-field="title">old</h1>';
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig();
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();

    const send = async (title: string): Promise<void> => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'payload-live-preview', data: { title } },
          origin: TRUSTED,
        }),
      );
      await vi.advanceTimersByTimeAsync(50);
    };

    await send('before hide');
    expect(document.querySelector('h1')?.textContent).toBe('before hide');

    window.dispatchEvent(new Event('pagehide'));
    await send('while frozen');
    // The ingress is released while the document is away, so nothing lands.
    expect(document.querySelector('h1')?.textContent).toBe('before hide');

    // A restore never re-runs this script. Without the lifecycle the runtime
    // would stay released here and the preview would look broken with no error.
    const restore = new Event('pageshow');
    Object.defineProperty(restore, 'persisted', { value: true });
    window.dispatchEvent(restore);

    await send('after restore');
    expect(document.querySelector('h1')?.textContent).toBe('after restore');
    api?.destroy();
  });
  it('ignores an ordinary pageshow, which already re-ran this script', async () => {
    document.body.innerHTML = '<h1 data-payload-field="title">old</h1>';
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig();
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();

    // No `persisted` flag: a normal load. Resuming would rebuild a cache the
    // bootstrap above just built.
    window.dispatchEvent(new Event('pageshow'));
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'payload-live-preview', data: { title: 'still live' } },
        origin: TRUSTED,
      }),
    );
    await vi.advanceTimersByTimeAsync(50);
    expect(document.querySelector('h1')?.textContent).toBe('still live');
    api?.destroy();
  });
  it('unbinds the lifecycle on destroy so a dead runtime cannot resurrect', async () => {
    document.body.innerHTML = '<h1 data-payload-field="title">old</h1>';
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig();
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();
    api?.destroy();

    const restore = new Event('pageshow');
    Object.defineProperty(restore, 'persisted', { value: true });
    window.dispatchEvent(restore);
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'payload-live-preview', data: { title: 'must not land' } },
        origin: TRUSTED,
      }),
    );
    await vi.advanceTimersByTimeAsync(50);
    expect(document.querySelector('h1')?.textContent).toBe('old');
  });
  it('enumerateOrigins returns the trusted origin', async () => {
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig();
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();
    expect(api?.enumerateOrigins()).toContain(TRUSTED);
    api?.destroy();
  });
  it('refresh() rebuilds the cache for newly added bindings', async () => {
    document.body.innerHTML = '<p data-payload-field="title">old</p>';
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig();
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();
    const newEl = document.createElement('span');
    newEl.setAttribute('data-payload-field', 'subtitle');
    newEl.textContent = '-';
    document.body.appendChild(newEl);
    api?.refresh();
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'payload-live-preview', data: { subtitle: 'refreshed' } },
        origin: TRUSTED,
      }),
    );
    await vi.advanceTimersByTimeAsync(50);
    expect(document.querySelector('span')?.textContent).toBe('refreshed');
    api?.destroy();
  });
  it('keeps refresh cache-only and uses the additive navigation method for replay', async () => {
    document.body.innerHTML = '<p data-payload-field="title">published</p>';
    const { MessageBus } = await import('@core/protocol/message-bus');
    const sendReady = vi.spyOn(MessageBus, 'sendReady');
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig({ skipUnchanged: true });
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'payload-live-preview', data: { title: 'unsaved' } },
        origin: TRUSTED,
      }),
    );
    await vi.advanceTimersByTimeAsync(50);
    const element = document.querySelector('p');
    if (element === null) throw new Error('binding missing');
    element.textContent = 'published on next route';

    api?.refresh();
    await vi.advanceTimersByTimeAsync(50);
    expect(element.textContent).toBe('published on next route');
    expect(sendReady).toHaveBeenCalledTimes(1);

    api?.refreshAfterNavigation();
    await vi.advanceTimersByTimeAsync(50);
    expect(element.textContent).toBe('unsaved');
    expect(sendReady).toHaveBeenCalledTimes(2);
    api?.destroy();
    sendReady.mockRestore();
  });
  it('replays the current unsaved state after the configured soft-navigation event', async () => {
    document.body.innerHTML = '<h1 data-payload-field="title">first route</h1>';
    const unsaved = 'unsaved in the admin';
    const { MessageBus } = await import('@core/protocol/message-bus');
    let answered = false;
    const sendReady = vi.spyOn(MessageBus, 'sendReady').mockImplementation(() => {
      if (answered) return;
      answered = true;
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'payload-live-preview', data: { title: unsaved } },
          origin: TRUSTED,
        }),
      );
    });
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig({ skipUnchanged: true, softNavigationEvents: ['astro:page-load'] });
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();

    await vi.advanceTimersByTimeAsync(50);
    expect(document.querySelector('h1')?.textContent).toBe(unsaved);
    expect(sendReady).toHaveBeenCalledTimes(1);

    const retained = document.querySelector('h1');
    if (retained === null) throw new Error('binding missing');
    // A router may preserve the element but put its server value back. The
    // repeated snapshot is byte-identical to the previous one, so only a true
    // navigation replay can beat skipUnchanged here.
    retained.textContent = 'published on the second route';
    document.dispatchEvent(new Event('astro:after-swap'));
    document.dispatchEvent(new Event('astro:page-load'));
    await vi.advanceTimersByTimeAsync(50);

    expect(document.querySelector('h1')).toBe(retained);
    expect(retained.textContent).toBe(unsaved);
    // The navigation asks once, but Payload answers only the first startup
    // handshake. The retained snapshot is replayed locally.
    expect(sendReady).toHaveBeenCalledTimes(2);

    api?.destroy();
    document.dispatchEvent(new Event('astro:after-swap'));
    document.dispatchEvent(new Event('astro:page-load'));
    await vi.advanceTimersByTimeAsync(50);
    expect(sendReady).toHaveBeenCalledTimes(2);
    sendReady.mockRestore();
  });
  it("hands Astro's swap to the runtime before the page load", async () => {
    document.body.innerHTML = '<h1 data-payload-field="title">first route</h1>';
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig({ softNavigationEvents: ['astro:page-load'] });
    const { LivePreviewRuntime } = await import('@core/session/lifecycle');
    const leaveRoute = vi.spyOn(LivePreviewRuntime.prototype, 'leaveRoute');
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();

    document.dispatchEvent(new Event('astro:after-swap'));
    expect(leaveRoute).toHaveBeenCalledOnce();

    api?.destroy();
    document.dispatchEvent(new Event('astro:after-swap'));
    expect(leaveRoute).toHaveBeenCalledOnce();
    leaveRoute.mockRestore();
  });
  it('destroy tears down the listener so subsequent messages are ignored', async () => {
    document.body.innerHTML = '<h1 data-payload-field="title">stable</h1>';
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig();
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();
    api?.destroy();
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'payload-live-preview', data: { title: 'should not apply' } },
        origin: TRUSTED,
      }),
    );
    await vi.advanceTimersByTimeAsync(50);
    expect(document.querySelector('h1')?.textContent).toBe('stable');
  });
  it('emits a console warning when production is unconfigured', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig({
        additionalOrigins: [],
        enableReferrerDetection: false,
        enableLocalhostMatching: false,
      });
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();
    expect(warn).toHaveBeenCalled();
    expect((warn.mock.calls[0]?.[0] as string).includes('No trusted origin')).toBe(true);
    api?.destroy();
    warn.mockRestore();
  });
  it('still bootstraps when the default console warning sink throws', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {
      throw new Error('console unavailable');
    });
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: BakedConfigTuple }).__LIVE_PREVIEW_CONFIG__ =
      bakeConfig({
        additionalOrigins: [],
        enableReferrerDetection: false,
        enableLocalhostMatching: false,
      });
    try {
      const { bootstrapInlineRuntime } = await import('@core/session/runtime');
      const api = bootstrapInlineRuntime();

      expect(api).toBeDefined();
      api?.destroy();
    } finally {
      warn.mockRestore();
    }
  });
});
