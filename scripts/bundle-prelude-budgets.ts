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
// 2026-12-04 (3.0.0-rc.7): measured 156_852 raw / 49_841 gzip / 43_129 brotli;
// reserves 36 raw / 29 gzip / 126 brotli. See `quality/budget-history.md`.
export const INLINE_FRAGMENT_BUDGET = { raw: 156_888, gzip: 49_870, brotli: 43_255 } as const;

/**
 * The inline script with the route prelude and no fragment endpoint: the
 * delivery shape for a page that wants a route refresh and nothing more.
 */
// 2026-12-04 (3.0.0-rc.7): measured 151_282 raw / 47_938 gzip / 41_467 brotli;
// reserves 20 raw / 17 gzip / 123 brotli. See `quality/budget-history.md`.
export const INLINE_ROUTE_BUDGET = { raw: 151_302, gzip: 47_955, brotli: 41_590 } as const;
