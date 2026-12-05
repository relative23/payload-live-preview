/**
 * Byte budgets of the two inline profiles that prepend a strategy prelude ahead
 * of the runtime — fragments (ADR 0011) and route refresh.
 *
 * Full chronological history: `quality/budget-history.md`.
 */

/**
 * The inline script with the fragment prelude ahead of the runtime (ADR 0011);
 * only a page configured with `fragments` receives it.
 */
// 2026-12-04 (3.0.0-rc.7): measured 156_893 raw / 49_850 gzip / 43_143 brotli;
// reserves 37 raw / 30 gzip / 122 brotli. See `quality/budget-history.md`.
// 2026-12-05 (the page's coverage is kept between messages): measured 157_243 raw /
// 49_993 gzip / 43_323 brotli; reserves unchanged.
export const INLINE_FRAGMENT_BUDGET = { raw: 157_280, gzip: 50_023, brotli: 43_445 } as const;

/**
 * The inline script with the route prelude and no fragment endpoint: the
 * delivery shape for a page that wants a route refresh and nothing more.
 */
// 2026-12-04 (3.0.0-rc.7): measured 151_323 raw / 47_963 gzip / 41_484 brotli;
// reserves 22 raw / 17 gzip / 121 brotli. See `quality/budget-history.md`.
// 2026-12-05 (the page's coverage is kept between messages): measured 151_673 raw /
// 48_092 gzip / 41_626 brotli; reserves unchanged.
export const INLINE_ROUTE_BUDGET = { raw: 151_695, gzip: 48_109, brotli: 41_747 } as const;
