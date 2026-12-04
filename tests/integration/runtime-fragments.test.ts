import { describe, expect, it, vi } from 'vitest';
import { bakeConfig } from './runtime-harness';

describe('bootstrapInlineRuntime — fragments (ADR 0011)', () => {
  it('wires the fragment client when the prelude is present and the wire slot names an endpoint', async () => {
    const { createFragmentStrategy, createRouteStrategy } = await import('@fragment/index');
    vi.stubGlobal('__LIVE_PREVIEW_FRAGMENT__', { createFragmentStrategy, createRouteStrategy });
    document.body.innerHTML =
      '<section data-payload-fragment="hero"><h1 data-payload-field="title">old</h1></section>';
    const tuple = [...bakeConfig()];
    tuple[17] = '/payload/fragment';
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: unknown }).__LIVE_PREVIEW_CONFIG__ = tuple;
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();
    expect(api?.inspect().fragments.handler).toBe(true);
    api?.destroy();
    vi.unstubAllGlobals();
  });
  it('wires the route strategy from the route prelude, with no fragment endpoint in sight', async () => {
    const { createRouteStrategy } = await import('@fragment/route');
    vi.stubGlobal('__LIVE_PREVIEW_ROUTE__', { createRouteStrategy });
    document.body.innerHTML =
      '<h1 data-payload-field="title" data-payload-strategy="route">old</h1>';
    const tuple = [...bakeConfig()];
    tuple[19] = true;
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: unknown }).__LIVE_PREVIEW_CONFIG__ = tuple;
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();
    expect(api?.inspect().route.handler).toBe(true);
    expect(api?.inspect().fragments.handler).toBe(false);
    api?.destroy();
    vi.unstubAllGlobals();
  });

  it('has no route strategy without the prelude, whatever the wire slot says', async () => {
    vi.stubGlobal('__LIVE_PREVIEW_ROUTE__', undefined);
    vi.stubGlobal('__LIVE_PREVIEW_FRAGMENT__', undefined);
    document.body.innerHTML = '';
    const tuple = [...bakeConfig()];
    tuple[19] = true;
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: unknown }).__LIVE_PREVIEW_CONFIG__ = tuple;
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();
    expect(api?.inspect().route.handler).toBe(false);
    api?.destroy();
    vi.unstubAllGlobals();
  });

  it('has no fragment client without the prelude, whatever the wire slot says', async () => {
    vi.stubGlobal('__LIVE_PREVIEW_FRAGMENT__', undefined);
    document.body.innerHTML = '';
    const tuple = [...bakeConfig()];
    tuple[17] = '/payload/fragment';
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: unknown }).__LIVE_PREVIEW_CONFIG__ = tuple;
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();
    expect(api?.inspect().fragments.handler).toBe(false);
    api?.destroy();
    vi.unstubAllGlobals();
  });

  it('refuses a stale route prelude when routeStrategy is explicitly false and no fragment endpoint is set', async () => {
    const { createRouteStrategy } = await import('@fragment/route');
    vi.stubGlobal('__LIVE_PREVIEW_ROUTE__', { createRouteStrategy });
    document.body.innerHTML = '';
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');

    for (const fragmentEndpoint of [undefined, '']) {
      const tuple = [...bakeConfig()];
      tuple[17] = fragmentEndpoint;
      tuple[19] = false;
      (globalThis as { __LIVE_PREVIEW_CONFIG__?: unknown }).__LIVE_PREVIEW_CONFIG__ = tuple;
      const api = bootstrapInlineRuntime();
      expect(api?.inspect().route.handler).toBe(false);
      expect(api?.inspect().fragments.handler).toBe(false);
      api?.destroy();
    }
    vi.unstubAllGlobals();
  });

  it('still wires fragment and route strategies when fragmentEndpoint is set alongside routeStrategy: false', async () => {
    const { createFragmentStrategy, createRouteStrategy } = await import('@fragment/index');
    vi.stubGlobal('__LIVE_PREVIEW_FRAGMENT__', { createFragmentStrategy, createRouteStrategy });
    document.body.innerHTML = '';
    const tuple = [...bakeConfig()];
    tuple[17] = '/payload/fragment';
    tuple[19] = false;
    (globalThis as { __LIVE_PREVIEW_CONFIG__?: unknown }).__LIVE_PREVIEW_CONFIG__ = tuple;
    const { bootstrapInlineRuntime } = await import('@core/session/runtime');
    const api = bootstrapInlineRuntime();
    expect(api?.inspect().fragments.handler).toBe(true);
    expect(api?.inspect().route.handler).toBe(true);
    api?.destroy();
    vi.unstubAllGlobals();
  });
});
