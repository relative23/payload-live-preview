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
// 2026-12-05 (the paths above a name are built on first use): measured 157_275 raw /
// 50_018 gzip / 43_332 brotli; the raw and gzip reserves unchanged, 122 B on Brotli over this build.
// 2026-12-05 (a path's segments and a binding's format text are kept between messages):
// measured 157_429 raw / 50_085 gzip / 43_449 brotli (+154 / +67 / +117); reserves unchanged.
// 2026-12-06 (the declared look tells plain content alike without writing it out):
// measured 158_366 raw / 50_360 gzip / 43_739 brotli (+936 / +275 / +376); reserves unchanged.
export const INLINE_FRAGMENT_BUDGET = { raw: 158_402, gzip: 50_390, brotli: 43_947 } as const;

/**
 * The inline script with the route prelude and no fragment endpoint: the
 * delivery shape for a page that wants a route refresh and nothing more.
 */
// 2026-12-04 (3.0.0-rc.7): measured 151_323 raw / 47_963 gzip / 41_484 brotli;
// reserves 22 raw / 17 gzip / 121 brotli. See `quality/budget-history.md`.
// 2026-12-05 (the page's coverage is kept between messages): measured 151_673 raw /
// 48_092 gzip / 41_626 brotli; reserves unchanged.
// 2026-12-05 (the paths above a name are built on first use): measured 151_705 raw /
// 48_116 gzip / 41_655 brotli; the raw and gzip reserves unchanged, 121 B on Brotli over this build
// (the release commit's stamp had left 35 B: 41_712 measured there).
// 2026-12-05 (a path's segments and a binding's format text are kept between messages):
// measured 151_859 raw / 48_193 gzip / 41_712 brotli (+154 / +77 / +57); reserves unchanged.
// 2026-12-06 (the declared look tells plain content alike without writing it out):
// measured 152_796 raw / 48_479 gzip / 41_983 brotli (+936 / +286 / +265); raw and gzip reserves
// unchanged, brotli 120 B over this build (it was 115 B).
export const INLINE_ROUTE_BUDGET = { raw: 152_817, gzip: 48_496, brotli: 42_103 } as const;
