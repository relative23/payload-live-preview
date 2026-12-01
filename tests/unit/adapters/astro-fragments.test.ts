import { describe, expect, it, vi } from 'vitest';
import { createFragmentEndpoint, type FragmentRegistry } from '@adapters/astro/fragments';
import {
  authorizePreviewRequest,
  issuePreviewToken,
  PreviewConfigurationError,
  type AuthorizedPreviewContext,
} from '@security/preview-authorization';
import type { PreviewAuthorizationHookResult } from '@adapters/shared/options';
import { parseFragmentRequest } from '@/runtime/types/fragment-protocol';
import tableRequest from '../../fixtures/fragment/lexical-table-request.json' with { type: 'json' };

// `astro` is a peer this package does not install; the default renderer
// imports `astro/container` lazily, so the container is stood in for here.
const container = vi.hoisted(() => ({ create: vi.fn<() => Promise<unknown>>() }));
const bridge = vi.hoisted(() => ({ component: {} }));
vi.mock('astro/container', () => ({ experimental_AstroContainer: container }));
vi.mock('@adapters/astro/FragmentBridge.astro', () => ({ default: bridge.component }));

/** ADR 0011's abuse model: registered boundaries only, authorized and same-origin only. */

const SITE = 'https://site.example.com';
const SECRET = 'fragment-endpoint-secret-that-is-long-enough-1234';
const Hero = { name: 'Hero' };
const registry: FragmentRegistry = {
  hero: {
    component: Hero,
    props: (input) => ({
      title: typeof input.fields['title'] === 'string' ? input.fields['title'] : '',
      locale: input.locale,
    }),
  },
};
const render = vi.fn((component: object, props: Record<string, unknown>) =>
  Promise.resolve(`<h1>${String(props['title'])} (${(component as { name: string }).name})</h1>`),
);

async function token(path = '/page'): Promise<string> {
  return issuePreviewToken({ audience: SITE, path }, { secret: SECRET });
}

function endpoint(overrides: Record<string, unknown> = {}) {
  return createFragmentEndpoint({
    registry,
    authorize: { type: 'signed-token', secret: SECRET, audience: SITE },
    render,
    ...overrides,
  });
}

async function post(
  body: unknown,
  init: { headers?: Record<string, string>; method?: string; raw?: string } = {},
): Promise<Response> {
  return endpoint()({
    request: new Request(`${SITE}/payload/fragment`, {
      method: init.method ?? 'POST',
      headers: {
        'content-type': 'application/json',
        'sec-fetch-site': 'same-origin',
        origin: SITE,
        ...init.headers,
      },
      ...(init.method === 'GET' ? {} : { body: init.raw ?? JSON.stringify(body) }),
    }),
  });
}

async function validBody(overrides: Record<string, unknown> = {}) {
  return {
    fragment: 'hero',
    route: '/page',
    search: `?preview=true&previewToken=${await token()}`,
    revision: 3,
    locale: 'de',
    globalSlug: 'home',
    fields: { title: 'Hallo' },
    ...overrides,
  };
}

describe('createFragmentEndpoint — the happy path', () => {
  it('renders a registered boundary for an authorized preview and answers with no-store JSON', async () => {
    const response = await post(await validBody());
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-payload-fragment-version')).toBe('1');
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toMatchObject({
      html: '<h1>Hallo (Hero)</h1>',
      boundary: { id: 'hero' },
      revision: 3,
      metadata: { renderer: 'custom' },
    });
    expect(render).toHaveBeenLastCalledWith(
      Hero,
      { title: 'Hallo', locale: 'de' },
      expect.objectContaining({ id: 'hero', route: '/page', globalSlug: 'home' }),
    );
  });
});

describe('createFragmentEndpoint — refusals carry no information', () => {
  it('405 for anything but POST', async () => {
    const response = await post(undefined, { method: 'GET' });
    expect(response.status).toBe(405);
    expect(await response.json()).toEqual({ error: 'method' });
  });

  it('403 for a cross-site fetch or a foreign origin', async () => {
    expect(
      (await post(await validBody(), { headers: { 'sec-fetch-site': 'cross-site' } })).status,
    ).toBe(403);
    expect(
      (await post(await validBody(), { headers: { origin: 'https://evil.example' } })).status,
    ).toBe(403);
  });

  it('honours allowedOrigins behind TLS termination while still refusing cross-site and same-site fetches', async () => {
    const internalRequest = async (headers: Record<string, string>) =>
      new Request('http://127.0.0.1:3000/payload/fragment', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: SITE,
          ...headers,
        },
        body: JSON.stringify(await validBody()),
      });

    // Without allowedOrigins, the public HTTPS origin mismatches the internal HTTP request URL.
    expect(
      (await endpoint()({ request: await internalRequest({ 'sec-fetch-site': 'same-origin' }) }))
        .status,
    ).toBe(403);

    const proxied = endpoint({ allowedOrigins: [SITE] });
    // Allowed behind TLS termination for same-origin, none, or browsers that omit Sec-Fetch-Site.
    for (const headers of [
      { 'sec-fetch-site': 'same-origin' },
      { 'sec-fetch-site': 'none' },
      {},
    ] as Record<string, string>[]) {
      expect((await proxied({ request: await internalRequest(headers) })).status).toBe(200);
    }
    // Never widens cross-origin acceptance when Sec-Fetch-Site reports cross-site or same-site.
    for (const fetchSite of ['cross-site', 'same-site']) {
      expect(
        (await proxied({ request: await internalRequest({ 'sec-fetch-site': fetchSite }) })).status,
      ).toBe(403);
    }
  });

  it.each([
    '//evil.example/page',
    '/page?injected=1',
    '/page#fragment',
    '/page\\escape',
    '/page\x00null',
    '/page\x1fctrl',
    '/page\x7fdel',
    '/../secret',
    '/a/../b',
    '/./page',
    '/a/.',
    '/..',
    '/.',
  ])('400 for unsafe route shape %j', async (badRoute) => {
    expect(parseFragmentRequest(await validBody({ route: badRoute }))).toBeNull();
    const response = await post(await validBody({ route: badRoute }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'shape' });
  });

  it.each(['/posts/v3.0', '/.well-known/check', '/a/..b', '/a/b..', '/~user/page'])(
    'accepts valid routes containing dots or printable ASCII that are not traversal segments: %s',
    async (safeRoute) => {
      const body = await validBody({
        route: safeRoute,
        search: `?preview=true&previewToken=${await token(safeRoute)}`,
      });
      expect(parseFragmentRequest(body)).not.toBeNull();
      const response = await post(body);
      expect(response.status).toBe(200);
      expect(render).toHaveBeenLastCalledWith(
        Hero,
        { title: 'Hallo', locale: 'de' },
        expect.objectContaining({ route: safeRoute }),
      );
    },
  );

  it('415 for a non-JSON content type, 413 over the body limit, 400 for the wrong shape', async () => {
    expect(
      (await post(await validBody(), { headers: { 'content-type': 'text/plain' } })).status,
    ).toBe(415);
    const big = await validBody({ fields: { title: 'x'.repeat(70_000) } });
    expect((await post(big)).status).toBe(413);
    expect((await post({ fragment: '../etc/passwd' })).status).toBe(400);
    const deep = await validBody({ fields: JSON.parse('{"a":'.repeat(70) + '1' + '}'.repeat(70)) });
    expect((await post(deep)).status).toBe(400);
  });

  /**
   * Testlauf B, F3: eight bytes that are not JSON were refused as
   * "413 Payload Too Large" — the refusal was right, the reason was not, and a
   * reason that misleads is the one thing a deliberately generic refusal must
   * not do. Both words already exist; only which one is spoken changed.
   */
  it('tells a body that is not JSON apart from one that is too large', async () => {
    for (const raw of ['not json', '', '{"fragment":"hero"']) {
      const response = await post(undefined, { raw });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: 'shape' });
    }
    const tooLarge = await post(await validBody({ fields: { title: 'x'.repeat(70_000) } }));
    expect(tooLarge.status).toBe(413);
    expect(await tooLarge.json()).toEqual({ error: 'body' });
  });

  it('403 without a valid token, and for a token issued for another route', async () => {
    const noToken = await post(await validBody({ search: '?preview=true' }));
    expect(noToken.status).toBe(403);
    expect(await noToken.json()).toEqual({ error: 'unauthorized' });
    const otherRoute = await post(
      await validBody({ search: `?preview=true&previewToken=${await token('/elsewhere')}` }),
    );
    expect(otherRoute.status).toBe(403);
    expect(render).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ route: '/elsewhere' }),
    );
  });

  it.each([
    ['matching locale', { locale: 'de' }, { locale: 'de' }, 200],
    ['different locale', { locale: 'de' }, { locale: 'en' }, 403],
    ['missing locale', { locale: 'de' }, { locale: undefined }, 403],
    ['unscoped locale', {}, { locale: undefined }, 200],
  ] as const)(
    '%s is checked without treating an omitted request locale as a wildcard',
    async (_label, scope, bodyOverride, status) => {
      const handler = createFragmentEndpoint({
        registry,
        authorize: { type: 'verifier', verify: () => ({ subject: 'editor', scope }) },
        render,
      });
      const body = await validBody(bodyOverride);
      const response = await handler({ request: fragmentRequest(body) });

      expect(response.status).toBe(status);
      if (status === 403) expect(await response.json()).toEqual({ error: 'unauthorized' });
    },
  );

  it('404 for an id that is not in the registry, prototype names included', async () => {
    expect((await post(await validBody({ fragment: 'missing' }))).status).toBe(404);
    expect((await post(await validBody({ fragment: 'constructor' }))).status).toBe(404);
    expect((await post(await validBody({ fragment: 'toString' }))).status).toBe(404);
  });

  it('500 without details when the renderer throws or times out', async () => {
    const failing = createFragmentEndpoint({
      registry,
      authorize: { type: 'signed-token', secret: SECRET, audience: SITE },
      render: () => Promise.reject(new Error('template exploded: /srv/app/Hero.astro')),
    });
    const body = await validBody();
    const request = new Request(`${SITE}/payload/fragment`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: SITE },
      body: JSON.stringify(body),
    });
    const response = await failing({ request });
    expect(response.status).toBe(500);
    expect(await response.text()).toBe('{"error":"render"}');

    const slow = createFragmentEndpoint({
      registry,
      authorize: { type: 'signed-token', secret: SECRET, audience: SITE },
      render: () => new Promise(() => {}),
      limits: { timeoutMs: 10 },
    });
    const timedOut = await slow({
      request: new Request(`${SITE}/payload/fragment`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: SITE },
        body: JSON.stringify(body),
      }),
    });
    expect(timedOut.status).toBe(500);
  });
});

/** The middleware hook on the endpoint (ADR 0006): same callback, same verdict rules, called with the page request. */

const STRATEGY = { type: 'signed-token', secret: SECRET, audience: SITE } as const;

async function realContext(): Promise<AuthorizedPreviewContext> {
  const result = await authorizePreviewRequest(new Request(`${SITE}/page`), {
    type: 'verifier',
    verify: () => ({ subject: 'editor' }),
  });
  if (!result.authorized) throw new Error('expected authorization');
  return result.context;
}

function fragmentRequest(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${SITE}/payload/fragment`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: SITE, ...headers },
    body: JSON.stringify(body),
  });
}

describe('createFragmentEndpoint — authorizePreview, the middleware hook', () => {
  it('accepts the hook and calls it with the page request the fragment belongs to', async () => {
    const hook = vi.fn((request: Request) => authorizePreviewRequest(request, STRATEGY));
    const handler = createFragmentEndpoint({ registry, authorizePreview: hook, render });
    const body = await validBody();
    const response = await handler({
      request: fragmentRequest(body, { cookie: 'payload-token=abc' }),
    });
    expect(response.status).toBe(200);
    expect(hook).toHaveBeenCalledOnce();
    const seen = hook.mock.calls[0]?.[0];
    expect(seen?.url).toBe(`${SITE}/page${body.search}`);
    expect(seen?.headers.get('cookie')).toBe('payload-token=abc');
  });

  type Row = readonly [
    string,
    (context: AuthorizedPreviewContext) => PreviewAuthorizationHookResult,
    number,
  ];
  // The page adapters' rules, verbatim: only a real context authorizes.
  const verdicts: readonly Row[] = [
    ['a bare context', (context) => context, 200],
    [
      'a full authorized verdict',
      (context) => ({ authorized: true, outcome: 'authorized', context }),
      200,
    ],
    ['null', () => null, 403],
    ['undefined', () => undefined, 403],
    ['a refusal verdict', () => ({ authorized: false, outcome: 'expired', context: null }), 403],
    [
      'an { authorized: true } literal',
      () => ({ authorized: true }) as PreviewAuthorizationHookResult,
      403,
    ],
    ['a copy of a context', (context) => ({ ...context }), 403],
    [
      'a JSON round trip of a context',
      (context) => JSON.parse(JSON.stringify(context)) as PreviewAuthorizationHookResult,
      403,
    ],
    [
      'a wrapped copy',
      (context) => ({ authorized: true, outcome: 'authorized', context: { ...context } }),
      403,
    ],
    [
      'a throwing hook',
      () => {
        throw new Error('idp down');
      },
      403,
    ],
  ];

  it.each(verdicts)('%s → %i, as the page adapters decide', async (_label, result, status) => {
    const context = await realContext();
    const handler = createFragmentEndpoint({
      registry,
      authorizePreview: () => result(context),
      render,
    });
    // No token in the search: the hook alone decides.
    const response = await handler({
      request: fragmentRequest(await validBody({ search: '?preview=true' })),
    });
    expect(response.status).toBe(status);
    if (status === 403) expect(await response.json()).toEqual({ error: 'unauthorized' });
  });

  it('re-throws a PreviewConfigurationError so a misconfigured hook is loud', async () => {
    const handler = createFragmentEndpoint({
      registry,
      authorizePreview: () => Promise.reject(new PreviewConfigurationError('secret too short')),
      render,
    });
    await expect(handler({ request: fragmentRequest(await validBody()) })).rejects.toThrow(
      PreviewConfigurationError,
    );
  });

  const exclusive = [
    [
      'both',
      { authorize: STRATEGY, authorizePreview: () => null },
      /`authorizePreview` or `authorize`, not both/u,
    ],
    ['neither', {}, /needs `authorizePreview` \(the middleware hook\) or `authorize`/u],
  ] as const;

  it.each(exclusive)(
    '%s given: throws at construction, naming both options',
    (_label, given, message) => {
      expect(() => createFragmentEndpoint({ registry, render, ...given })).toThrow(message);
    },
  );
});

describe('createFragmentEndpoint — the default renderer', () => {
  it('retries the container after a failed creation instead of caching the rejection', async () => {
    // A rejected container promise kept for the process would turn one bad
    // start (astro not resolvable yet, a transient error) into a permanent 500.
    const renderToString = vi.fn(() => Promise.resolve('<h1>Hallo (container)</h1>'));
    container.create
      .mockRejectedValueOnce(new Error('container failed to start'))
      .mockResolvedValueOnce({ renderToString });
    const handler = createFragmentEndpoint({ registry, authorize: STRATEGY });
    const first = await handler({ request: fragmentRequest(await validBody()) });
    expect(first.status).toBe(500);
    const second = await handler({ request: fragmentRequest(await validBody()) });
    expect(second.status).toBe(200);
    expect(container.create).toHaveBeenCalledTimes(2);
    expect(await second.json()).toMatchObject({
      html: '<h1>Hallo (container)</h1>',
      metadata: { renderer: 'astro-container' },
    });
    expect(renderToString).toHaveBeenCalledWith(bridge.component, {
      locals: {
        __payloadLivePreviewFragment: {
          component: Hero,
          props: { title: 'Hallo', locale: 'de' },
        },
      },
    });
  });
});

describe('fragment field depth', () => {
  function fieldsAt(depth: number): Record<string, unknown> {
    let value: unknown = 0;
    for (let level = 1; level < depth; level += 1) value = [value];
    return { a: value };
  }

  it('accepts the anonymized reported table at depth 15 and renders it with a cap of 24', async () => {
    expect(parseFragmentRequest(tableRequest, 14)).toBeNull();
    expect(parseFragmentRequest(tableRequest, 15)).not.toBeNull();
    for (const limits of [undefined, { fieldDepth: 24 }]) {
      const response = await endpoint({ limits })({
        request: fragmentRequest(await validBody({ fields: tableRequest.fields })),
      });
      expect(response.status).toBe(200);
    }
  });

  it('bounds the default at 64 and supports stricter limits, including zero', () => {
    expect(parseFragmentRequest({ ...tableRequest, fields: fieldsAt(64) })).not.toBeNull();
    expect(parseFragmentRequest({ ...tableRequest, fields: fieldsAt(65) })).toBeNull();
    expect(parseFragmentRequest({ ...tableRequest, fields: fieldsAt(24) }, 24)).not.toBeNull();
    expect(parseFragmentRequest({ ...tableRequest, fields: fieldsAt(25) }, 24)).toBeNull();
    expect(parseFragmentRequest({ ...tableRequest, fields: {} }, 0)).not.toBeNull();
    expect(parseFragmentRequest({ ...tableRequest, fields: { a: 0 } }, 0)).toBeNull();
  });

  it.each([-1, 0.5, 65, 20_000, NaN, Infinity, '24', null])(
    'rejects invalid fieldDepth %s during endpoint creation',
    (fieldDepth) => {
      expect(() => endpoint({ limits: { fieldDepth } })).toThrow(/integer from 0 to 64/u);
    },
  );

  it.each([
    [24, 25],
    [64, 20_000],
  ])(
    'reports the cap of %i for depth %i before authorization without overflowing',
    async (fieldDepth, depth) => {
      const verify = vi.fn(() => ({ subject: 'editor' }));
      const renderDepth = vi.fn(() => Promise.resolve('<p>Preview</p>'));
      const handler = endpoint({
        limits: { fieldDepth },
        authorize: { type: 'verifier', verify },
        render: renderDepth,
      });
      // Construct serialized input directly: JSON.stringify itself cannot handle 20,000 levels.
      const raw = JSON.stringify(tableRequest).replace(
        /"fields":.*\}$/u,
        '"fields":{"a":' + '['.repeat(depth - 1) + '0' + ']'.repeat(depth - 1) + '}}',
      );
      expect(Buffer.byteLength(raw)).toBeLessThan(64 * 1024);
      const response = await handler({
        request: new Request(`${SITE}/payload/fragment`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: SITE },
          body: raw,
        }),
      });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: 'field-depth', maxDepth: fieldDepth });
      expect(verify).not.toHaveBeenCalled();
      expect(renderDepth).not.toHaveBeenCalled();
    },
  );
});
