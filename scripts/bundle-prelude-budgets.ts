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
// 2026-12-02 (3.0.0-rc.6): measured 156_050 raw / 49_552 gzip / 42_864 brotli;
// reserves 36 raw / 29 gzip / 120 brotli. See `quality/budget-history.md`.
export const INLINE_FRAGMENT_BUDGET = { raw: 156_086, gzip: 49_581, brotli: 42_984 } as const;

/**
 * The inline script with the route prelude and no fragment endpoint: the
 * delivery shape for a page that wants a route refresh and nothing more.
 */
// 2026-12-02 (3.0.0-rc.6): measured 150_480 raw / 47_664 gzip / 41_303 brotli;
// reserves 20 raw / 10 gzip / 120 brotli. See `quality/budget-history.md`.
export const INLINE_ROUTE_BUDGET = { raw: 150_500, gzip: 47_674, brotli: 41_423 } as const;
