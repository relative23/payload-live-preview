import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  generateInlineScript,
  generateLoaderScript,
  wrapWithScriptTag,
  runtimeBuildInfo,
  type InlineScriptConfig,
} from '@inline/generator';
import { INLINE_CONFIG_KEYS } from '@/runtime/types/inline-config';
import { ROUTE_SOURCE } from '@inline/route.generated';

class InlineIntersectionObserver implements IntersectionObserver {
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

function generatedConfig(script: string): unknown[] {
  const match = /var __LIVE_PREVIEW_CONFIG__=(\[[^;]*\]);/.exec(script);
  if (match?.[1] === undefined) throw new Error('generated config missing');
  const evaluated = runInNewContext(match[1], {}) as unknown;
  if (!Array.isArray(evaluated)) throw new Error('generated config is not an array');
  return evaluated;
}

describe('generateInlineScript', () => {
  it('keeps the established 1.0.x runtime marker for consumer presence checks', () => {
    const script = generateInlineScript();

    expect(script).toContain('var __LIVE_PREVIEW_CONFIG__=');
    expect(script).not.toContain('__PLL_CONFIG__');
  });

  it('emits a self-contained string without redundant build metadata', () => {
    const script = generateInlineScript();
    expect(script.startsWith(`var __LIVE_PREVIEW_CONFIG__=[${','.repeat(24)}"v2"];\n`)).toBe(true);
    expect(script).not.toContain(runtimeBuildInfo().generatedAt);
  });

  it('injects the configuration object literal', () => {
    const script = generateInlineScript({
      allowedOrigins: ['https://admin.example.com'],
      debug: true,
      debounceMs: 250,
      enableA11y: false,
      heartbeatMs: 60_000,
    });
    const config = generatedConfig(script);
    expect(config[0]).toEqual(['https://admin.example.com']);
    expect(config[4]).toBe(true);
    expect(config[5]).toBe(250);
    expect(config[6]).toBe(false);
    expect(config[7]).toBe(60_000);
  });

  it('does not duplicate runtime defaults in the generated config', () => {
    const script = generateInlineScript();
    // Every slot empty but the last, which names the defaults they resolve to.
    expect(generatedConfig(script)).toEqual([...Array<undefined>(24).fill(undefined), 'v2']);
  });

  it('carries owner scoping in its own trailing wire slot', () => {
    const script = generateInlineScript({ scopeBindingsByOwner: true });
    const config = generatedConfig(script);

    // Appending keeps every existing slot at its established index, so a page
    // still serving an older config literal keeps its meaning.
    expect(config).toHaveLength(25);
    expect(config[13]).toBe(true);
    expect(config.slice(0, 13).every((value) => value === undefined)).toBe(true);
  });

  it('carries skipUnchanged in its own trailing wire slot', () => {
    const script = generateInlineScript({ skipUnchanged: true });
    const config = generatedConfig(script);

    expect(config).toHaveLength(25);
    expect(config[14]).toBe(true);
    expect(config.slice(0, 14).every((value) => value === undefined)).toBe(true);
  });

  it('carries the fragment endpoint in its own trailing wire slot and emits the fragment prelude ahead of the runtime', () => {
    const script = generateInlineScript({ fragmentEndpoint: '/payload/fragment' });
    const config = generatedConfig(script);

    expect(config).toHaveLength(25);
    expect(config[17]).toBe('/payload/fragment');
    expect(config.slice(0, 17).every((value) => value === undefined)).toBe(true);
    expect(script).not.toBe(generateInlineScript());
    expect(script).toContain('var __LIVE_PREVIEW_FRAGMENT__=');
    expect(generateInlineScript()).not.toContain('var __LIVE_PREVIEW_FRAGMENT__=');
  });

  it('carries hydration in its own trailing wire slot and emits only that framework prelude', () => {
    // ADR 0015 + 3.0.0-rc.6: each framework hydration waiter ships as an opt-in
    // prelude so pages on other frameworks or static sites never pay for it.
    const reactScript = generateInlineScript({ hydration: 'react' });
    const config = generatedConfig(reactScript);

    expect(config).toHaveLength(25);
    expect(config[23]).toBe('react');
    expect(config.slice(0, 23).every((value) => value === undefined)).toBe(true);
    expect(reactScript).toContain('var __LIVE_PREVIEW_HYDRATION__=');
    expect(reactScript).toContain('__REACT_DEVTOOLS_GLOBAL_HOOK__');
    expect(reactScript).not.toContain('__vue_app__');
    expect(generateInlineScript()).not.toContain('var __LIVE_PREVIEW_HYDRATION__=');

    const vueScript = generateInlineScript({ hydration: 'vue' });
    expect(generatedConfig(vueScript)[23]).toBe('vue');
    expect(vueScript).toContain('var __LIVE_PREVIEW_HYDRATION__=');
    expect(vueScript).toContain('__vue_app__');
    expect(vueScript).not.toContain('__REACT_DEVTOOLS_GLOBAL_HOOK__');

    const svelteScript = generateInlineScript({ hydration: 'sveltekit' });
    expect(generatedConfig(svelteScript)[23]).toBe('sveltekit');
    expect(svelteScript).toContain('var __LIVE_PREVIEW_HYDRATION__=');
    expect(svelteScript).toContain('__sveltekit_');

    const manualScript = generateInlineScript({ hydration: 'manual' });
    expect(generatedConfig(manualScript)[23]).toBe('manual');
    expect(manualScript).toContain('var __LIVE_PREVIEW_HYDRATION__=');
  });

  it('emits the auto-bind prelude only when autoBind is unique', () => {
    const withAutoBind = generateInlineScript({ autoBind: 'unique' });
    expect(withAutoBind).toContain('var __LIVE_PREVIEW_AUTO_BIND__=');
    expect(generateInlineScript()).not.toContain('var __LIVE_PREVIEW_AUTO_BIND__=');
    expect(generateInlineScript({ autoBind: 'off' })).not.toContain(
      'var __LIVE_PREVIEW_AUTO_BIND__=',
    );

    const loaderWithAutoBind = generateLoaderScript(
      { autoBind: 'unique', hydration: 'vue' },
      { runtimeSrc: '/_lp/runtime.js' },
    );
    expect(loaderWithAutoBind).toContain('var __LIVE_PREVIEW_AUTO_BIND__=');
    expect(loaderWithAutoBind).toContain('var __LIVE_PREVIEW_HYDRATION__=');

    // React loader bundles the armed hook + waiter directly, avoiding a second prelude copy.
    const reactLoader = generateLoaderScript(
      { hydration: 'react' },
      { runtimeSrc: '/_lp/runtime.js' },
    );
    expect(reactLoader).not.toContain('var __LIVE_PREVIEW_HYDRATION__=');
    expect(reactLoader).toContain('__LIVE_PREVIEW_HYDRATION__');
  });

  it('emits the route prelude alone when routeStrategy is set without a fragment endpoint', () => {
    const script = generateInlineScript({ routeStrategy: true });
    const config = generatedConfig(script);

    expect(config).toHaveLength(25);
    expect(config[19]).toBe(true);
    expect(script).toContain('var __LIVE_PREVIEW_ROUTE__=');
    expect(script).not.toContain('var __LIVE_PREVIEW_FRAGMENT__=');
  });

  it('emits the fragment prelude alone when both are asked for; it already carries the route strategy', () => {
    const script = generateInlineScript({
      fragmentEndpoint: '/payload/fragment',
      routeStrategy: true,
    });

    expect(script).toContain('var __LIVE_PREVIEW_FRAGMENT__=');
    expect(script).not.toContain('var __LIVE_PREVIEW_ROUTE__=');
  });

  it('keeps a page that asks for neither byte-identical to before', () => {
    const script = generateInlineScript();

    expect(script).not.toContain('var __LIVE_PREVIEW_ROUTE__=');
    expect(script).not.toContain('var __LIVE_PREVIEW_FRAGMENT__=');
  });

  it('leaves the fragment client out of the route prelude', () => {
    // The point of the split. The codes name it better than a byte count: the
    // endpoint's refusal (LP0803) and its superseded response (LP0804) cannot
    // occur without a fragment endpoint, so their absence proves the request,
    // protocol and abort machinery stayed behind.
    const routeOnly = generateInlineScript({ routeStrategy: true }).split('\n')[1] ?? '';
    const withFragments = generateInlineScript({ fragmentEndpoint: '/f' }).split('\n')[1] ?? '';

    expect(new Set(routeOnly.match(/LP0[0-9]{3}/gu) ?? [])).toEqual(
      new Set(['LP0801', 'LP0802', 'LP0805', 'LP0810']),
    );
    expect(routeOnly.length).toBeLessThan(withFragments.length);
  });

  it('ships no diagnostic-code table in the prelude, only the codes the fragment client reports', () => {
    const prelude = generateInlineScript({ fragmentEndpoint: '/payload/fragment' }).split('\n')[1];
    // The prelude re-exports DIAGNOSTIC_CODES through the fragment barrel, so
    // only tree-shaking keeps the frozen table — a full kilobyte, doctor codes
    // included — out of every fragment-enabled page.
    expect(prelude).toContain('__LIVE_PREVIEW_FRAGMENT__');
    expect(new Set(prelude?.match(/LP0[0-9]{3}/gu) ?? [])).toEqual(
      new Set(['LP0801', 'LP0802', 'LP0803', 'LP0804', 'LP0805', 'LP0810']),
    );
  });

  it("carries the route prelude for routeStrategy: 'after-save', and not without a strategy", () => {
    // The prelude's own bytes, not the global's name: the runtime names that global as well.
    expect(generateInlineScript({ routeStrategy: 'after-save' })).toContain(ROUTE_SOURCE);
    expect(generateInlineScript({ routeStrategy: 'router' })).toContain(ROUTE_SOURCE);
    expect(generateInlineScript({ routeStrategy: false })).not.toContain(ROUTE_SOURCE);
    expect(generateInlineScript()).not.toContain(ROUTE_SOURCE);
  });

  it('no longer accepts the 1.x nonce option; the nonce belongs to wrapWithScriptTag', () => {
    // @ts-expect-error -- removed in 2.0 (ADR 0007 §2); ignored at runtime.
    const withNonce = generateInlineScript({ nonce: 'abc123' });
    expect(withNonce).toBe(generateInlineScript());
  });

  it('refuses serverURL without mergeDepth under the 2.0 defaults, like the client and the adapters', () => {
    expect(() => generateInlineScript({ serverURL: 'https://cms.example.com' })).toThrow(
      /mergeDepth/u,
    );
    expect(() =>
      generateLoaderScript({ serverURL: 'https://cms.example.com' }, { runtimeSrc: '/x.js' }),
    ).toThrow(/mergeDepth/u);
  });

  it('treats null like an omitted option', () => {
    const nullish = {
      serverURL: null,
      debounceMs: null,
      debug: true,
    } as unknown as InlineScriptConfig;
    const config = generatedConfig(generateInlineScript(nullish));
    expect(config).toHaveLength(25);
    expect(config.slice(0, 4).every((value) => value === undefined)).toBe(true);
    expect(config[4]).toBe(true);
    expect(generateInlineScript(nullish).split('\n', 1)[0]).not.toContain('null');
    expect(() =>
      generateInlineScript({
        serverURL: 'https://cms.example.com',
        mergeDepth: null,
      } as unknown as InlineScriptConfig),
    ).toThrow(/mergeDepth/u);
  });

  it('writes the slots in INLINE_CONFIG_KEYS order, the one table the runtime destructures', () => {
    expect(INLINE_CONFIG_KEYS).toHaveLength(32);
    expect(INLINE_CONFIG_KEYS.indexOf('fragmentEndpoint')).toBe(17);
    expect(INLINE_CONFIG_KEYS.indexOf('revealEditedField')).toBe(18);
    expect(INLINE_CONFIG_KEYS.indexOf('routeStrategy')).toBe(19);
    expect(INLINE_CONFIG_KEYS.indexOf('onUnboundChange')).toBe(20);
    expect(INLINE_CONFIG_KEYS.indexOf('onUnfaithfulPatch')).toBe(21);
    expect(INLINE_CONFIG_KEYS.indexOf('autoBind')).toBe(22);
    expect(INLINE_CONFIG_KEYS.indexOf('hydration')).toBe(23);
    expect(INLINE_CONFIG_KEYS.indexOf('defaults')).toBe(24);
    expect(INLINE_CONFIG_KEYS.indexOf('softNavigationEvents')).toBe(25);
    expect(INLINE_CONFIG_KEYS.indexOf('subfieldCoverage')).toBe(26);
    expect(INLINE_CONFIG_KEYS.indexOf('mergeTimeoutMs')).toBe(27);
    expect(INLINE_CONFIG_KEYS.indexOf('internalLinkPattern')).toBe(28);
    expect(INLINE_CONFIG_KEYS.indexOf('enableVisibilityGate')).toBe(29);
    expect(INLINE_CONFIG_KEYS.indexOf('enableReferrerDetection')).toBe(30);
    expect(INLINE_CONFIG_KEYS.indexOf('enableLocalhostMatching')).toBe(31);
    // Four slots are retired: `onUnboundChange` and the three `disable…` switches held them until
    // 3.0. Each keeps its number and stays empty.
    const retired = [
      INLINE_CONFIG_KEYS.indexOf('disableVisibilityGate'),
      INLINE_CONFIG_KEYS.indexOf('disableReferrerDetection'),
      INLINE_CONFIG_KEYS.indexOf('disableLocalhostMatching'),
      INLINE_CONFIG_KEYS.indexOf('onUnboundChange'),
    ];
    expect(retired).toEqual([8, 11, 12, 20]);
    const every = Object.fromEntries(
      INLINE_CONFIG_KEYS.flatMap((key, index) =>
        retired.includes(index) ? [] : [[key, `slot-${String(index)}`]],
      ),
    ) as unknown as InlineScriptConfig;
    expect(generatedConfig(generateInlineScript({ ...every, mergeDepth: 1 }))).toEqual(
      INLINE_CONFIG_KEYS.map((key, index) =>
        key === 'mergeDepth' ? 1 : retired.includes(index) ? undefined : `slot-${String(index)}`,
      ),
    );
  });

  it('names the defaults it resolved against in slot 24, before appended rows', () => {
    const slot = INLINE_CONFIG_KEYS.indexOf('defaults');
    expect(slot).toBe(24);
    expect(generatedConfig(generateInlineScript())[slot]).toBe('v2');
    expect(generatedConfig(generateInlineScript({ defaults: 'v2' }))[slot]).toBe('v2');
  });

  it('appends soft-navigation events without shifting the defaults slot', () => {
    const config = generatedConfig(
      generateInlineScript({ softNavigationEvents: ['astro:page-load'] }),
    );
    expect(config[24]).toBe('v2');
    expect(config[25]).toEqual(['astro:page-load']);
  });

  it('writes a row only where it was given: the runtime already defaults to the table', () => {
    const row = (config: unknown[], key: (typeof INLINE_CONFIG_KEYS)[number]): unknown =>
      config[INLINE_CONFIG_KEYS.indexOf(key)];
    // The 1.x rows written out, as `pll migrate` writes them for the removed `defaults: 'v1'`;
    // `null` counts as omitted.
    const written = generatedConfig(
      generateInlineScript({
        enableReferrerDetection: true,
        eventSourcePolicy: 'any',
        sanitizerPolicy: 'compat',
        skipUnchanged: null,
      } as unknown as InlineScriptConfig),
    );
    expect(row(written, 'enableReferrerDetection')).toBe(true);
    expect(row(written, 'disableReferrerDetection')).toBeUndefined();
    expect(row(written, 'eventSourcePolicy')).toBe('any');
    expect(row(written, 'sanitizerPolicy')).toBe('compat');
    expect(row(written, 'skipUnchanged')).toBeUndefined();

    // The 2.0 rows stay off the wire: the runtime already defaults to them.
    expect(
      generatedConfig(generateInlineScript())
        .slice(0, -1)
        .every((v) => v === undefined),
    ).toBe(true);
  });

  it('carries the marker on every path that writes a configuration', () => {
    const paths: Readonly<Record<string, string>> = {
      inline: generateInlineScript(),
      'fragment prelude': generateInlineScript({ fragmentEndpoint: '/payload/fragment' }),
      'route prelude': generateInlineScript({ routeStrategy: true }),
      loader: generateLoaderScript({}, { runtimeSrc: '/runtime.js' }),
      'loader armed for React': generateLoaderScript(
        { hydration: 'react' },
        { runtimeSrc: '/runtime.js' },
      ),
    };
    for (const [path, script] of Object.entries(paths)) {
      expect(generatedConfig(script).at(-1), path).toBe('v2');
    }
  });

  it('serializes explicit falsy overrides instead of dropping them', () => {
    const script = generateInlineScript({
      debug: false,
      debounceMs: 0,
      enableA11y: false,
      heartbeatMs: 0,
    });

    const config = generatedConfig(script);
    expect(config[4]).toBe(false);
    expect(config[5]).toBe(0);
    expect(config[6]).toBe(false);
    expect(config[7]).toBe(0);
  });

  it('preserves omitted interior options as undefined so runtime defaults apply', () => {
    const script = generateInlineScript({ debug: true, debounceMs: 25 });
    const config = generatedConfig(script);

    expect(config[1]).toBeUndefined();
    expect(config[2]).toBeUndefined();
    expect(config[3]).toBeUndefined();
    expect(config[4]).toBe(true);
    expect(config[5]).toBe(25);
    expect(script.split('\n', 1)[0]).not.toContain('null');
  });

  it('bakes the serverURL merge config when provided', () => {
    const script = generateInlineScript({
      serverURL: 'https://cms.example.com',
      mergeDepth: 2,
    });
    const config = generatedConfig(script);
    expect(config[1]).toBe('https://cms.example.com');
    expect(config[3]).toBe(2);
  });

  it('escapes `<` in config values so `</script>` cannot break the tag', () => {
    const script = generateInlineScript({
      allowedOrigins: ['https://admin.example.com/</script><script>alert(1)'],
    });
    expect(script).not.toContain('</script><script>');
    expect(script).toContain('\\u003C');
  });

  it('forwards visibility-gate options into the runtime config', () => {
    const script = generateInlineScript({
      enableVisibilityGate: false,
      visibilityGateThreshold: 200,
      intersectionRootMargin: '500px',
    });
    const config = generatedConfig(script);
    expect(config[29]).toBe(false);
    expect(config[8]).toBeUndefined();
    expect(config[9]).toBe(200);
    expect(config[10]).toBe('500px');
  });

  // JSON writes these as null, and the runtime would take its default without a word.
  it('refuses a number the wire cannot carry, and names the option', () => {
    for (const threshold of [Number.POSITIVE_INFINITY, Number.NaN]) {
      expect(() => generateInlineScript({ visibilityGateThreshold: threshold })).toThrow(
        /`visibilityGateThreshold` is (Infinity|NaN).*`enableVisibilityGate: false`/u,
      );
    }
    expect(() => generateInlineScript({ debounceMs: Number.POSITIVE_INFINITY })).toThrow(
      new Error(
        '[live-preview] `debounceMs` is Infinity, which the inline configuration writes as null, ' +
          'so the runtime would never see it. Pass a finite number.',
      ),
    );
  });

  it('forwards origin-detection toggles into the runtime config', () => {
    const script = generateInlineScript({
      enableReferrerDetection: true,
      enableLocalhostMatching: false,
    });
    const config = generatedConfig(script);
    expect(config[30]).toBe(true);
    expect(config[31]).toBe(false);
    expect(config[11]).toBeUndefined();
    expect(config[12]).toBeUndefined();
  });

  it('includes the build-time runtime IIFE', () => {
    const script = generateInlineScript();
    // esbuild emits either a `(function(){})()` or `(()=>{})()` IIFE.
    expect(script).toMatch(/\(\(\)=>|\(function/);
    // It must contain references to message-bus and lifecycle features.
    expect(script).toMatch(/postMessage|payload-live-preview/);
  });

  it('keeps the minified ready handshake boolean on the public wire', () => {
    const posted: unknown[] = [];
    const parent = {
      postMessage: (message: unknown) => {
        posted.push(message);
      },
    } as unknown as Window;
    const topDescriptor = Object.getOwnPropertyDescriptor(window, 'top');
    const parentDescriptor = Object.getOwnPropertyDescriptor(window, 'parent');
    const intersectionObserverDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      'IntersectionObserver',
    );

    Object.defineProperty(window, 'top', { configurable: true, value: parent });
    Object.defineProperty(window, 'parent', { configurable: true, value: parent });
    globalThis.IntersectionObserver = InlineIntersectionObserver;

    try {
      const script = generateInlineScript({
        allowedOrigins: ['https://admin.example.com'],
        debounceMs: 0,
        enableA11y: false,
        heartbeatMs: 0,
        enableVisibilityGate: false,
        enableReferrerDetection: false,
        enableLocalhostMatching: false,
      });

      runInNewContext(script, {
        AbortController,
        clearTimeout,
        console,
        document,
        IntersectionObserver: InlineIntersectionObserver,
        MutationObserver,
        navigator,
        performance,
        setTimeout,
        URL,
        window,
        Window,
      });

      expect(posted).toContainEqual({
        type: 'payload-live-preview',
        ready: true,
        protocolVersion: 4,
      });
      expect(typeof (posted[0] as { ready?: unknown } | undefined)?.ready).toBe('boolean');
    } finally {
      const api = (window as unknown as { __livePreview?: { destroy: () => void } }).__livePreview;
      api?.destroy();
      Reflect.deleteProperty(window, '__livePreview');
      if (topDescriptor !== undefined) Object.defineProperty(window, 'top', topDescriptor);
      if (parentDescriptor !== undefined) Object.defineProperty(window, 'parent', parentDescriptor);
      if (intersectionObserverDescriptor === undefined) {
        Reflect.deleteProperty(globalThis, 'IntersectionObserver');
      } else {
        Object.defineProperty(globalThis, 'IntersectionObserver', intersectionObserverDescriptor);
      }
    }
  });

  it('bakes the auto-start path without a second runtime global', () => {
    const script = generateInlineScript();
    expect(script).not.toContain('__INLINE_BUILD__');
  });
});

describe('wrapWithScriptTag', () => {
  it('wraps the body in <script>…</script>', () => {
    const wrapped = wrapWithScriptTag('alert(1)');
    expect(wrapped).toBe('<script>alert(1)</script>');
  });

  it('adds nonce attribute when provided', () => {
    const wrapped = wrapWithScriptTag('alert(1)', { nonce: 'abc123' });
    expect(wrapped).toBe('<script nonce="abc123">alert(1)</script>');
  });

  it('rejects nonces with invalid characters', () => {
    expect(() => wrapWithScriptTag('x', { nonce: 'bad"injection' })).toThrow(
      new RangeError('nonce contains characters CSP does not allow'),
    );
    expect(() => wrapWithScriptTag('x', { nonce: '<script>' })).toThrow(RangeError);
  });
});

describe('runtimeBuildInfo', () => {
  it('exposes generatedAt and size from the build', () => {
    const info = runtimeBuildInfo();
    expect(typeof info.generatedAt).toBe('string');
    expect(typeof info.size).toBe('number');
    expect(info.size).toBeGreaterThan(0);
  });
});
