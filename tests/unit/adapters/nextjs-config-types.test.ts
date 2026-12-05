/**
 * `withLivePreview()` takes the config a Next.js project really writes: one annotated with
 * Next's own `NextConfig`, which is an interface and so has no index signature, and whose
 * header rules may match a host, a condition without a `key`. The types below are copied from
 * the declarations of Next.js 16.4.6 (`dist/lib/load-custom-routes.d.ts`,
 * `dist/server/config-shared.d.ts`), cut down to what the wrapper reads and two options beside
 * it; `next` is not a dependency of this repository. The assignments are the test: `tsc` reads
 * them with `npm run typecheck`.
 */
import { describe, expect, it } from 'vitest';
import { withLivePreview, type NextConfigLike } from '@adapters/nextjs/config';

type RouteHas =
  | { type: 'header' | 'cookie' | 'query'; key: string; value?: string }
  | { type: 'host'; key?: undefined; value: string };

// A type alias, as Next declares it: a rule with an index signature takes an alias, not an interface.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- copied as declared
type Header = {
  source: string;
  basePath?: false;
  locale?: false;
  headers: { key: string; value: string }[];
  has?: RouteHas[];
  missing?: RouteHas[];
};

interface NextConfig {
  allowedDevOrigins?: string[];
  headers?: () => Promise<Header[]> | Header[];
  reactStrictMode?: boolean | null;
  images?: { formats?: ('image/avif' | 'image/webp')[] };
}

const ADMIN = 'https://admin.example.com';
const OPTIONS = { allowedOrigins: [ADMIN] };

describe('withLivePreview and the config types of Next.js', () => {
  it('takes a config annotated with `NextConfig` and hands back a `NextConfig`', async () => {
    const annotated: NextConfig = {
      reactStrictMode: true,
      headers: () => [
        {
          source: '/admin/:path*',
          has: [{ type: 'host', value: 'cms.example.com' }],
          missing: [{ type: 'cookie', key: 'session' }],
          headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
        },
      ],
    };

    const config: NextConfig = withLivePreview(annotated, OPTIONS);

    expect(config.reactStrictMode).toBe(true);
    expect(config.allowedDevOrigins).toEqual(['admin.example.com']);
    const rules = (await config.headers?.()) ?? [];
    expect(rules).toHaveLength(4);
    expect(rules[0]?.has).toEqual([{ type: 'host', value: 'cms.example.com' }]);
  });

  it('takes a literal with options of its own, and the result is a `NextConfig` again', () => {
    // `formats` is read as Next's two literals because `Config` is inferred from the place the
    // result goes to. A result type computed from `Config` (`Omit<Config, …> & …`) fails this
    // line: "Type 'string[]' is not assignable to type '("image/avif" | "image/webp")[]'".
    const config: NextConfig = withLivePreview(
      { reactStrictMode: true, images: { formats: ['image/avif'] } },
      OPTIONS,
    );
    const written = withLivePreview({ reactStrictMode: true }, OPTIONS);

    expect(config.images).toEqual({ formats: ['image/avif'] });
    expect(written.reactStrictMode).toBe(true);
  });

  it('hands back a promise where the config has an async `headers()`, and a list where not', async () => {
    const rule: Header = { source: '/(.*)', headers: [{ key: 'X-Frame-Options', value: 'DENY' }] };
    const later = withLivePreview({ headers: () => Promise.resolve([rule]) }, OPTIONS).headers();
    const now = withLivePreview({ headers: () => [rule] }, OPTIONS).headers();

    expect(later).toBeInstanceOf(Promise);
    expect((await later)[0]).toBe(rule);
    expect(await later).toHaveLength(4);
    expect(now[0]).toBe(rule);
    expect(now).toHaveLength(4);
  });

  it('still takes the loose shape, and refuses a `headers` that is no function', () => {
    const loose: NextConfigLike = { output: 'standalone' };

    expect(withLivePreview(loose, OPTIONS)['output']).toBe('standalone');
    // @ts-expect-error -- `headers` is a function in a Next.js config, never a value.
    expect(() => withLivePreview({ headers: 5 }, OPTIONS)).not.toThrow();
  });
});
