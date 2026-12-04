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
// 2026-12-04 (3.0.0-rc.7): measured 156_552 raw / 49_759 gzip / 43_057 brotli;
// reserves 36 raw / 29 gzip / 123 brotli. See `quality/budget-history.md`.
export const INLINE_FRAGMENT_BUDGET = { raw: 156_588, gzip: 49_788, brotli: 43_180 } as const;

/**
 * The inline script with the route prelude and no fragment endpoint: the
 * delivery shape for a page that wants a route refresh and nothing more.
 */
// 2026-12-04 (3.0.0-rc.7): measured 150_982 raw / 47_855 gzip / 41_412 brotli;
// reserves 20 raw / 15 gzip / 123 brotli. See `quality/budget-history.md`.
export const INLINE_ROUTE_BUDGET = { raw: 151_002, gzip: 47_870, brotli: 41_535 } as const;
