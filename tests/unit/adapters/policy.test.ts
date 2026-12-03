import { describe, expect, it } from 'vitest';
import { injectIntoHead } from '@adapters/shared/html-inject';
import {
  buildPreviewCsp,
  createPreviewPolicy,
  previewIntentFor,
  normalizeCspMode,
} from '@adapters/shared/policy';
import { bindDecisionHooks } from '@adapters/shared/response';
import { inlineScriptConfig } from '@adapters/shared/policy-options';
import { buildLivePreviewCsp } from '@adapters/nuxt/adapter';
import { generateInlineScript } from '@inline/generator';
import { AUTHORIZED, authorizeAll } from './authorize-all';

/** The shared policy's decisions, pinned by name rather than through four framework fixtures. */

const ADMIN = 'https://admin.example.com';

function request(url = 'https://site.example.com/', headers: Record<string, string> = {}) {
  return new Request(url, { headers });
}

describe('previewIntentFor', () => {
  it('the default is query-only: an iframe destination or admin referer is not intent', () => {
    const options = { allowedOrigins: [ADMIN] };
    expect(previewIntentFor(request(), options)).toBe(false);
    expect(previewIntentFor(request('https://site.example.com/?preview=true'), options)).toBe(true);
    expect(
      previewIntentFor(
        request('https://site.example.com/', { 'sec-fetch-dest': 'iframe' }),
        options,
      ),
    ).toBe(false);
    expect(
      previewIntentFor(
        request('https://site.example.com/', { referer: `${ADMIN}/admin` }),
        options,
      ),
    ).toBe(false);
  });

  it('the broad signal set is opt-in via previewSignals', () => {
    const broad = {
      allowedOrigins: [ADMIN],
      previewSignals: ['query', 'fetch-dest', 'referer'] as const,
    };
    expect(
      previewIntentFor(request('https://site.example.com/', { 'sec-fetch-dest': 'iframe' }), broad),
    ).toBe(true);
    expect(
      previewIntentFor(request('https://site.example.com/', { referer: `${ADMIN}/admin` }), broad),
    ).toBe(true);
    expect(
      previewIntentFor(request('https://site.example.com/', { 'sec-fetch-dest': 'iframe' }), {
        allowedOrigins: [ADMIN],
      }),
    ).toBe(false);
  });

  it('counts nothing for the referer signal of a policy that names no origin', () => {
    const fromAdmin = request('https://site.example.com/', { referer: `${ADMIN}/admin` });

    expect(previewIntentFor(fromAdmin, { previewSignals: ['referer'] })).toBe(false);
  });

  it("treats inject: 'always' as intent on every request", () => {
    expect(previewIntentFor(request(), { inject: 'always' })).toBe(true);
  });

  it('honours a narrowed signal set', () => {
    const options = { allowedOrigins: [ADMIN], previewSignals: ['query'] as const };
    expect(
      previewIntentFor(
        request('https://site.example.com/', { 'sec-fetch-dest': 'iframe' }),
        options,
      ),
    ).toBe(false);
    expect(previewIntentFor(request('https://site.example.com/?preview=1'), options)).toBe(true);
  });
});

describe('normalizeCspMode', () => {
  it('reads unset and true as frame-ancestors only', () => {
    expect(normalizeCspMode(undefined)).toBe('frame-ancestors');
    expect(normalizeCspMode(true)).toBe('frame-ancestors');
    expect(normalizeCspMode('frame-ancestors')).toBe('frame-ancestors');
    expect(normalizeCspMode('full')).toBe('full');
    expect(normalizeCspMode(false)).toBe(false);
  });
});

describe('inlineScriptConfig', () => {
  // Each row is one adapter option and the key it travels under. An option the
  // adapter drops here never reaches the runtime, and nothing else notices.
  const WIRE = [
    [
      'allowedOrigins',
      ['https://admin.example.com'],
      'allowedOrigins',
      ['https://admin.example.com'],
    ],
    ['serverURL', 'https://cms.example.com', 'serverURL', 'https://cms.example.com'],
    ['apiRoute', '/api', 'apiRoute', '/api'],
    ['mergeDepth', 2, 'mergeDepth', 2],
    ['mergeTimeoutMs', 5000, 'mergeTimeoutMs', 5000],
    ['internalLinkPattern', '/{slug}/', 'internalLinkPattern', '/{slug}/'],
    ['revealEditedField', true, 'revealEditedField', true],
    ['debug', true, 'debug', true],
    ['debounceMs', 5, 'debounceMs', 5],
    ['heartbeatMs', 1000, 'heartbeatMs', 1000],
    ['enableVisibilityGate', false, 'enableVisibilityGate', false],
    ['visibilityGateThreshold', 200, 'visibilityGateThreshold', 200],
    ['skipUnchanged', false, 'skipUnchanged', false],
    ['scopeBindingsByOwner', true, 'scopeBindingsByOwner', true],
    ['enableReferrerDetection', true, 'enableReferrerDetection', true],
    ['enableLocalhostMatching', false, 'enableLocalhostMatching', false],
    ['eventSourcePolicy', 'any', 'eventSourcePolicy', 'any'],
    ['sanitizerPolicy', 'compat', 'sanitizerPolicy', 'compat'],
    ['fragments', { endpoint: '/payload/fragment' }, 'fragmentEndpoint', '/payload/fragment'],
    ['routeStrategy', true, 'routeStrategy', true],
    ['onUnfaithfulPatch', 'warn', 'onUnfaithfulPatch', 'warn'],
    ['autoBind', 'unique', 'autoBind', 'unique'],
    ['subfieldCoverage', 'declared', 'subfieldCoverage', 'declared'],
    ['hydration', 'manual', 'hydration', 'manual'],
  ] as const;

  it.each(WIRE)('puts %s on the wire', (option, value, wireKey, wireValue) => {
    // `mergeDepth` keeps the serverURL row from failing the explicit-depth rule.
    const config = inlineScriptConfig({ mergeDepth: 1, [option]: value });
    expect(config).toHaveProperty(wireKey, wireValue);
  });

  it.each(WIRE)('leaves %s off the wire when it is not given', (_option, _value, wireKey) => {
    expect(inlineScriptConfig({})).not.toHaveProperty(wireKey);
  });

  it('has the script refuse a gate threshold it could only write as null', () => {
    const config = inlineScriptConfig({ visibilityGateThreshold: Number.POSITIVE_INFINITY });
    expect(() => generateInlineScript(config)).toThrow(/enableVisibilityGate: false/u);
  });

  it('forwards only the options that were given, so runtime defaults stay the single source', () => {
    expect(inlineScriptConfig({})).toEqual({});
    expect(inlineScriptConfig({ debounceMs: 25, skipUnchanged: true })).toEqual({
      debounceMs: 25,
      skipUnchanged: true,
    });
  });

  it('does not forward adapter-only options into the runtime config', () => {
    expect(inlineScriptConfig({ inject: 'always', manageCsp: 'full', autoInject: false })).toEqual(
      {},
    );
  });

  it("keeps routeStrategy: 'after-save' beside fragments, since only that slot says when a route may run", () => {
    expect(
      inlineScriptConfig({ routeStrategy: 'after-save', fragments: { endpoint: '/f' } }),
    ).toMatchObject({ routeStrategy: 'after-save' });
    expect(inlineScriptConfig({ routeStrategy: 'after-save' })).toMatchObject({
      routeStrategy: 'after-save',
    });
  });

  it('asks for the route prelude only when no fragment endpoint carries the strategy already', () => {
    // The fragment prelude includes the route strategy; asking for both would
    // emit the larger one twice.
    expect(
      inlineScriptConfig({ routeStrategy: true, fragments: { endpoint: '/payload/fragment' } }),
    ).toEqual({ fragmentEndpoint: '/payload/fragment' });
  });

  it("hands the route of a page a framework hydrates to that framework's router (ADR 0007, row 40)", () => {
    for (const hydration of ['react', 'vue', 'sveltekit'] as const) {
      expect(inlineScriptConfig({}, { hydration })).toMatchObject({ routeStrategy: 'router' });
    }
    // What the project chose stands: no strategy, another one, or a fragment endpoint, whose
    // prelude carries the route with the 2.x timing.
    expect(inlineScriptConfig({ routeStrategy: false }, { hydration: 'react' })).toEqual({
      hydration: 'react',
    });
    expect(inlineScriptConfig({ routeStrategy: true }, { hydration: 'react' })).toMatchObject({
      routeStrategy: true,
    });
    expect(inlineScriptConfig({ fragments: { endpoint: '/f' } }, { hydration: 'react' })).toEqual({
      hydration: 'react',
      fragmentEndpoint: '/f',
    });
    // Asked for by name it travels beside a fragment endpoint, as `'after-save'` does.
    expect(
      inlineScriptConfig({ routeStrategy: 'router', fragments: { endpoint: '/f' } }),
    ).toMatchObject({ routeStrategy: 'router', fragmentEndpoint: '/f' });
    // A page nothing hydrates, Astro's, has no router to hand it to.
    expect(
      inlineScriptConfig({}, { softNavigationEvents: ['astro:page-load'] }),
    ).not.toHaveProperty('routeStrategy');
  });

  it('carries what the adapter knows about the page beside what the project configured', () => {
    // ADR 0015: the framework that hydrates the page is a fact the adapter
    // states, never an option a project sets, so it arrives on its own.
    expect(inlineScriptConfig({}, { hydration: 'react' })).toEqual({
      hydration: 'react',
      routeStrategy: 'router',
    });
    // A page this adapter cannot read says so itself, over what the adapter assumes.
    expect(inlineScriptConfig({ hydration: 'manual' }, { hydration: 'react' })).toEqual({
      hydration: 'manual',
      routeStrategy: 'router',
    });
    expect(inlineScriptConfig({ hydration: 'manual' })).toEqual({ hydration: 'manual' });
    expect(inlineScriptConfig({}, { softNavigationEvents: ['framework:navigated'] })).toEqual({
      softNavigationEvents: ['framework:navigated'],
    });
    expect(inlineScriptConfig({ debug: true }, {})).toEqual({ debug: true });
  });
});

describe('buildPreviewCsp', () => {
  it('adds frame-ancestors for the admin and any extras, keeping what the policy already had', () => {
    const csp = buildPreviewCsp(
      { allowedOrigins: [ADMIN], frameAncestorsExtra: ['https://embed.example.com'] },
      'n0nce',
      "default-src 'self'; img-src *",
      'frame-ancestors',
    );
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain('img-src *');
    expect(csp).toContain('frame-ancestors');
    expect(csp).toContain(ADMIN);
    expect(csp).toContain('https://embed.example.com');
    expect(csp).not.toContain('script-src');
  });

  it("adds a nonce-bound script-src only in 'full' mode", () => {
    const full = buildPreviewCsp(
      { strictDynamic: true, scriptSrcExtra: ['https://cdn.example.com'] },
      'n0nce',
      '',
      'full',
    );
    expect(full).toContain("'nonce-n0nce'");
    expect(full).toContain("'strict-dynamic'");
    expect(full).toContain('https://cdn.example.com');
  });

  it.each([
    ['frameAncestorsExtra', { frameAncestorsExtra: ['https://embed.example.com; script-src *'] }],
    ['scriptSrcExtra', { scriptSrcExtra: ['https://cdn.example.com, script-src *'] }],
    ['allowedOrigins', { allowedOrigins: [ADMIN, 'https://b.example.com;report-uri /x'] }],
    [
      'frameAncestorsExtra',
      { frameAncestorsExtra: ['https://embed.example.com\r\nX-Injected: 1'] },
    ],
  ])(
    'refuses an entry of %s that a CSP header cannot carry, at startup and when built',
    (name, extra) => {
      // `;` ends the directive and `,` the policy: the rest would become a directive of its own.
      const options = { allowedOrigins: [ADMIN], ...extra };
      expect(() => createPreviewPolicy({ ...AUTHORIZED, ...options })).toThrow(new RegExp(name));
      expect(() => createPreviewPolicy({ ...AUTHORIZED, ...options })).toThrow(
        'cannot carry: ";" ends a directive and "," a policy.',
      );
      expect(() => buildPreviewCsp(options, 'n0nce', '', 'full')).toThrow(new RegExp(name));
      expect(() => buildLivePreviewCsp(options, 'n0nce', '', 'full')).toThrow(new RegExp(name));
    },
  );

  it('keeps several space-separated sources in one entry, which a header carries', () => {
    const csp = buildPreviewCsp(
      {
        allowedOrigins: [ADMIN],
        frameAncestorsExtra: ['https://a.example.com https://b.example.com'],
      },
      'n0nce',
      '',
      'frame-ancestors',
    );
    expect(csp).toContain('https://a.example.com https://b.example.com');
  });
});

describe('injectIntoHead', () => {
  const TAG = '<script>x</script>';

  it('inserts the tag right after the opening head tag, attributes included', () => {
    expect(injectIntoHead('<html><head lang="en"><title>t</title></head></html>', TAG)).toBe(
      '<html><head lang="en"><script>x</script><title>t</title></head></html>',
    );
  });

  it.each([
    ['<meta charset="utf-8">'],
    ['<meta charset=utf-8>'],
    ['<meta http-equiv="Content-Type" content="text/html; charset=utf-8">'],
    ['<META CHARSET="UTF-8" />'],
  ])('inserts after the encoding declaration %s so it stays in the 1024-byte prescan', (meta) => {
    expect(injectIntoHead(`<html><head>${meta}<title>t</title></head></html>`, TAG)).toBe(
      `<html><head>${meta}${TAG}<title>t</title></head></html>`,
    );
  });

  it.each([
    ['an upper-case head tag', '<HEAD>', '</HEAD>', ''],
    ['a head tag with attributes over lines', '<head\n  lang="en">', '</head>', ''],
    [
      'a charset meta after other head content',
      '<head>',
      '</head>',
      '<title>t</title><meta charset="utf-8">',
    ],
    [
      'a content-type meta with spaces around =',
      '<head>',
      '</head>',
      '<meta http-equiv = "content-type" content="text/html; charset=utf-8">',
    ],
  ])('handles %s', (_case, open, close, before) => {
    const html = `<html>${open}${before}<link rel="x"></link>${close}</html>`;
    const at = before === '' ? open.length + '<html>'.length : html.indexOf(before) + before.length;
    expect(injectIntoHead(html, TAG)).toBe(`${html.slice(0, at)}${TAG}${html.slice(at)}`);
  });

  it('does not let a charset meta after </head> pull the tag out of the head', () => {
    const html = '<html><head><title>t</title></head><body><meta charset="utf-8"></body></html>';
    expect(injectIntoHead(html, TAG)).toBe(
      `<html><head>${TAG}<title>t</title></head><body><meta charset="utf-8"></body></html>`,
    );
  });

  it.each(['</HEAD>', '</Head >', '</HEAD\n>'])(
    'treats %s case-insensitively as the head closing boundary',
    (closing) => {
      const html = `<html><HEAD><title>t</title>${closing}<body><meta charset="utf-8"></body></html>`;
      expect(injectIntoHead(html, TAG)).toBe(
        `<html><HEAD>${TAG}<title>t</title>${closing}<body><meta charset="utf-8"></body></html>`,
      );
    },
  );

  it('does not mistake </header> for </head> when locating <meta charset>', () => {
    const html = '<html><head><header></header><meta charset="utf-8"></head></html>';
    expect(injectIntoHead(html, TAG)).toBe(
      `<html><head><header></header><meta charset="utf-8">${TAG}</head></html>`,
    );
  });

  it('still finds <meta charset> when the document omits </head>', () => {
    const html = '<html><head><meta charset="utf-8"><p>body</p></html>';
    expect(injectIntoHead(html, TAG)).toBe(
      `<html><head><meta charset="utf-8">${TAG}<p>body</p></html>`,
    );
  });

  it('ignores a charset meta outside the head and other meta tags', () => {
    expect(
      injectIntoHead(
        '<html><head><meta name="viewport" content="x"></head><meta charset="utf-8"></html>',
        TAG,
      ),
    ).toBe(
      '<html><head><script>x</script><meta name="viewport" content="x"></head><meta charset="utf-8"></html>',
    );
  });

  it('declines a document without a head, so a fragment is never prepended to', () => {
    expect(injectIntoHead('<div>fragment</div>', TAG)).toBeUndefined();
  });

  it('skips <head>, </head>, and <meta charset> tokens inside HTML comments', () => {
    expect(
      injectIntoHead('<!-- <head> banner --><html><head><meta charset="utf-8"></head></html>', TAG),
    ).toBe(`<!-- <head> banner --><html><head><meta charset="utf-8">${TAG}</head></html>`);

    expect(
      injectIntoHead(
        '<html><head><!-- <meta charset="latin1"> --><!-- </head> --><meta charset="utf-8"></head></html>',
        TAG,
      ),
    ).toBe(
      `<html><head><!-- <meta charset="latin1"> --><!-- </head> --><meta charset="utf-8">${TAG}</head></html>`,
    );

    expect(injectIntoHead('<!-- <head> unterminated', TAG)).toBeUndefined();
    expect(injectIntoHead('<!-- <head> only comment -->', TAG)).toBeUndefined();
  });
});

describe('createPreviewPolicy — decisions', () => {
  // What an adapter binds to the request before it asks for a decision.
  const bound = { authorize: () => authorizeAll(request()) };

  it('decides nothing for a request without intent', async () => {
    const policy = createPreviewPolicy({ authorizePreview: authorizeAll, allowedOrigins: [ADMIN] });
    expect(await policy.decide(request(), bound)).toMatchObject({
      isPreview: false,
      inject: false,
      cspMode: false,
      exposeNonce: false,
      authorization: null,
    });
  });

  it('injects and manages CSP for an intent request by default', async () => {
    const policy = createPreviewPolicy({ authorizePreview: authorizeAll, allowedOrigins: [ADMIN] });
    const decision = await policy.decide(request('https://site.example.com/?preview=true'), bound);
    expect(decision).toMatchObject({
      isPreview: true,
      inject: true,
      cspMode: 'frame-ancestors',
      exposeNonce: true,
      outcome: 'authorized',
    });
    expect(decision.authorization).toMatchObject({ strategy: 'verifier', subject: 'editor' });
  });

  it('reads a binder whose options have no hook as a refusal, not as a failure', async () => {
    // A policy does not start without a hook. Should options without one reach the binder
    // anyway, the decision is the refusal of a hook that returned nothing.
    const policy = createPreviewPolicy({ authorizePreview: authorizeAll, allowedOrigins: [ADMIN] });
    const intent = request('https://site.example.com/?preview=true');

    expect(await policy.decide(intent, bindDecisionHooks({}, intent))).toMatchObject({
      isPreview: true,
      authorization: null,
      outcome: 'invalid',
      inject: false,
    });
  });

  it("lets the adapter's content filter veto injection but never CSP", async () => {
    const policy = createPreviewPolicy({ authorizePreview: authorizeAll, allowedOrigins: [ADMIN] });
    const decision = await policy.decide(request('https://site.example.com/?preview=true'), {
      ...bound,
      shouldInject: () => false,
    });
    expect(decision.inject).toBe(false);
    expect(decision.cspMode).toBe('frame-ancestors');
  });

  it('consults the content filter only once intent is established', async () => {
    let calls = 0;
    const policy = createPreviewPolicy({ authorizePreview: authorizeAll, allowedOrigins: [ADMIN] });
    const shouldInject = (): boolean => {
      calls += 1;
      return true;
    };
    await policy.decide(request(), { ...bound, shouldInject });
    expect(calls).toBe(0);
    await policy.decide(request('https://site.example.com/?preview=true'), {
      ...bound,
      shouldInject,
    });
    expect(calls).toBe(1);
  });

  it('honours autoInject: false while still managing CSP', async () => {
    const policy = createPreviewPolicy({
      authorizePreview: authorizeAll,
      allowedOrigins: [ADMIN],
      autoInject: false,
    });
    const decision = await policy.decide(request('https://site.example.com/?preview=true'), bound);
    expect(decision.inject).toBe(false);
    expect(decision.cspMode).toBe('frame-ancestors');
  });

  it('turns CSP off entirely with manageCsp: false, even with intent', async () => {
    const policy = createPreviewPolicy({
      ...AUTHORIZED,
      manageCsp: false,
      inject: 'always',
    });
    expect((await policy.decide(request(), bound)).cspMode).toBe(false);
  });
});

describe('createPreviewPolicy — artefacts', () => {
  it('builds the script body once and stamps each tag with the nonce it is given', () => {
    const policy = createPreviewPolicy({ authorizePreview: authorizeAll, allowedOrigins: [ADMIN] });
    const a = policy.scriptTag('n1');
    const b = policy.scriptTag('n2');
    expect(a).toContain('nonce="n1"');
    expect(b).toContain('nonce="n2"');
    expect(a.replace('n1', '')).toBe(b.replace('n2', ''));
    expect(a).toContain('__LIVE_PREVIEW_CONFIG__');
  });

  it('issues a fresh nonce on each call', () => {
    const policy = createPreviewPolicy({ ...AUTHORIZED });
    expect(policy.nonce()).not.toBe(policy.nonce());
  });

  it('routes csp() through the same builder', () => {
    const policy = createPreviewPolicy({ authorizePreview: authorizeAll, allowedOrigins: [ADMIN] });
    expect(policy.csp('', 'n', 'frame-ancestors')).toBe(
      buildPreviewCsp({ allowedOrigins: [ADMIN] }, 'n', '', 'frame-ancestors'),
    );
  });
});
