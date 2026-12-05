/**
 * `withLivePreview(nextConfig)` — the parts of a Next.js setup that belong in
 * `next.config.ts` rather than in a layout: the admin's host in
 * `allowedDevOrigins`, so Next's dev server does not refuse the admin's own
 * server actions behind a proxy, and `private, no-store` on a request that
 * carries preview intent.
 *
 * What it cannot do is inject the script: no config hook renders HTML. That
 * stays one import and one spread in `app/layout.tsx` (docs/nextjs.md), so this
 * is a two-line setup, not a one-line one — said plainly rather than implied
 * away.
 *
 * **And it writes no CSP.** A config rule cannot run `authorizePreview`, so it
 * can never be the place a privileged response change is decided (ADR 0006 §5).
 * It could not even widen `frame-ancestors` safely: Next collects every
 * matching rule into one object keyed by header name and applies it with
 * `setHeader`, and these rules are appended after the consumer's, so a policy
 * written here replaces the one the site already sends instead of adding to
 * it. Measured on Next.js 16.3.4 (`next build` + `next start`): a site sending
 * `frame-ancestors 'none'` answered a bare `/?preview=true` with
 * `frame-ancestors 'self' <admin>` and nothing else — its `script-src` gone,
 * for anyone who appends the query parameter. `frame-ancestors` for the admin
 * origin is `createLivePreviewMiddleware`'s, which merges into an existing
 * policy and only once the engine has authorized the request.
 */

import * as V2_ADAPTER_DEFAULTS from '@/runtime/types/adapter-defaults';

/** The slice of `next.config` this touches; everything else is passed through. */
export interface NextConfigLike {
  readonly allowedDevOrigins?: readonly string[];
  readonly headers?: () => Promise<readonly NextHeaderRule[]> | readonly NextHeaderRule[];
  readonly [option: string]: unknown;
}

export interface NextHeaderRule {
  readonly source: string;
  readonly headers: readonly { readonly key: string; readonly value: string }[];
  // Next's own rule matches a host too, a condition that has a `value` and no `key`.
  readonly has?: readonly {
    readonly type: string;
    readonly key?: string | undefined;
    readonly value?: string | undefined;
  }[];
  readonly [option: string]: unknown;
}

export interface WithLivePreviewOptions {
  /** Payload admin origins. Required; their hosts are what `allowedDevOrigins` needs. */
  readonly allowedOrigins: readonly string[];
  /**
   * Query parameters that mark preview intent, matching the runtime's own
   * defaults. The cache header is set only for requests carrying one of them.
   */
  readonly previewQueryParams?: readonly string[];
  /** Add the admin origins to `allowedDevOrigins`. Default `true`. */
  readonly allowDevOrigins?: boolean;
}

function hostOf(origin: string): string | undefined {
  try {
    return new URL(origin).host;
  } catch {
    return undefined;
  }
}

/** One rule per intent parameter: Next matches `has` entries as a conjunction. @internal */
export function previewHeaderRules(options: WithLivePreviewOptions): readonly NextHeaderRule[] {
  return (options.previewQueryParams ?? V2_ADAPTER_DEFAULTS.previewQueryParams).map((key) => ({
    source: '/:path*',
    // Next anchors `value` as a regular expression (`^${value}$`, matchHas in
    // next/dist/shared/lib/router/utils/prepare-destination). The runtime reads
    // `true` and `1` as intent, and so must the rule, or `?preview=1` stays
    // cacheable; the group keeps the anchors around both alternatives.
    has: [{ type: 'query', key, value: '(?:true|1)' }],
    headers: [
      // A preview response is one visitor's unsaved state; a shared cache must
      // never keep it, and the same rule the adapters apply belongs here. It
      // restricts and grants nothing, which is why an unverified request may
      // set it where it may not set a CSP.
      { key: 'Cache-Control', value: 'private, no-store' },
    ],
  }));
}

/**
 * ```ts
 * // next.config.ts
 * const nextConfig: NextConfig = { reactStrictMode: true };
 *
 * export default withLivePreview(nextConfig, {
 *   allowedOrigins: [process.env.NEXT_PUBLIC_PAYLOAD_URL!],
 * });
 * ```
 *
 * The result has the type of the config that went in, so a `NextConfig` stays one. The
 * parameter names the two options read here and leaves the rest to `Config`: Next's
 * `NextConfig` is an interface, and an interface is never assignable to a type with an index
 * signature, which is what `NextConfigLike` is.
 *
 * `Config` stands alone as the result type so that TypeScript reads it off the place the
 * result goes to: a config written inside the call keeps `images.formats` as Next's literals
 * where a `NextConfig` is expected, and a type computed from `Config` loses that. The price
 * is that the type does not show what is written here. At run time the result always has a
 * `headers()`, also where the config that went in had none, and a config typed more narrowly
 * than Next types it (a tuple in `allowedDevOrigins`, rules with a required field of their
 * own) holds more than its type says: the admin's hosts and the rules added here. A config
 * annotated `NextConfig` has no such gap.
 */
export function withLivePreview<Config extends object>(
  nextConfig: Config & Pick<NextConfigLike, 'allowedDevOrigins' | 'headers'>,
  options: WithLivePreviewOptions,
): Config {
  if (options.allowedOrigins.length === 0) {
    throw new Error(
      'payload-live-preview: withLivePreview() needs at least one admin origin in ' +
        '`allowedOrigins`; without one there is no host to add to `allowedDevOrigins` and the ' +
        'call would configure nothing.',
    );
  }
  const rules = previewHeaderRules(options);
  const existingHeaders = nextConfig.headers;
  const devOrigins =
    options.allowDevOrigins === false
      ? nextConfig.allowedDevOrigins
      : [
          ...(nextConfig.allowedDevOrigins ?? []),
          ...options.allowedOrigins
            .map(hostOf)
            .filter((host): host is string => host !== undefined),
        ];

  return {
    ...nextConfig,
    ...(devOrigins === undefined ? {} : { allowedDevOrigins: [...new Set(devOrigins)] }),
    // A promise where the config's own `headers()` hands one back and a list where it hands back
    // a list, so the result is what `Config` says it is. Next awaits either.
    headers: () => {
      const own = existingHeaders?.() ?? [];
      return 'then' in own ? own.then((existing) => [...existing, ...rules]) : [...own, ...rules];
    },
  };
}
