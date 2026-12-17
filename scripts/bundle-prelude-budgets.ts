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
// 2026-12-06 (the walk reads no member past the values it may meet):
// measured 158_388 raw / 50_365 gzip / 43_609 brotli (+22 / +5 / −130); reserves unchanged.
// 2026-12-06 (the walk lists the older group after the members):
// measured 158_390 raw / 50_362 gzip / 43_621 brotli (+2 / −3 / +12); reserves unchanged.
// 2026-12-06 (a value too long for an identity is told changed without writing it):
// measured 158_513 raw / 50_411 gzip / 43_724 brotli (+123 / +49 / +103); reserves unchanged.
// 2026-12-06 (two members that are undefined are told alike):
// measured 158_569 raw / 50_424 gzip / 43_668 brotli (+56 / +13 / −56); reserves unchanged.
// 2026-12-06 (a value that throws when read is left to the identities):
// measured 158_582 raw / 50_430 gzip / 43_685 brotli (+13 / +6 / +17); reserves unchanged.
// 2026-12-06 (a walk keeps its count when a member read compares):
// measured 158_623 raw / 50_460 gzip / 43_729 brotli (+41 / +30 / +44); reserves unchanged.
// 2026-12-14 (siblings without a key pair in order):
// measured 160_864 raw / 51_376 gzip / 44_424 brotli (+2247 / +924 / +696); reserves unchanged.
// 2026-12-15 (an array item that goes moves no other):
// measured 160_875 raw / 51_380 gzip / 44_512 brotli (+11 / +4 / +53); reserves unchanged.
// 2026-12-15 (a save after an unbound edit renders the route once more):
// measured 161_132 raw / 51_451 gzip / 44_547 brotli (+257 / +71 / +35); reserves unchanged.
// 2026-12-15 (a save's held-back render runs for the current revision):
// measured 161_155 raw / 51_463 gzip / 44_543 brotli (+23 / +12 / −4); reserves unchanged.
// 2026-12-15 (a later save's render replaces a held-back one, and a late retry is ignored):
// measured 161_225 raw / 51_483 gzip / 44_568 brotli (+70 / +20 / +25); reserves unchanged.
// 2026-12-15 (any later route render replaces a held-back one, and a settled refresh asks for no retry):
// measured 161_222 raw / 51_494 gzip / 44_565 brotli (−3 / +11 / −3); reserves unchanged.
// 2026-12-15 (a refresh being aborted asks for no retry):
// measured 161_228 raw / 51_499 gzip / 44_574 brotli (+6 / +5 / +9); reserves unchanged.
// 2026-12-16 (a nested array stays in view where a custom element around its slot changes its classes):
// measured 162_154 raw / 51_694 gzip / 44_801 brotli (+926 / +195 / +268); reserves unchanged.
// 2026-12-17 (Astro's swap ends the route work of the page that was left):
// measured 162_298 raw / 51_880 gzip / 44_932 brotli (+144 / +186 / +131); reserves unchanged.
export const INLINE_FRAGMENT_BUDGET = { raw: 162_340, gzip: 51_918, brotli: 45_147 } as const;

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
// 2026-12-06 (the walk reads no member past the values it may meet):
// measured 152_818 raw / 48_485 gzip / 41_979 brotli (+22 / +6 / −4); reserves unchanged.
// 2026-12-06 (the walk lists the older group after the members):
// measured 152_820 raw / 48_482 gzip / 41_986 brotli (+2 / −3 / +7); reserves unchanged.
// 2026-12-06 (a value too long for an identity is told changed without writing it):
// measured 152_943 raw / 48_537 gzip / 42_014 brotli (+123 / +55 / +28); reserves unchanged.
// 2026-12-06 (two members that are undefined are told alike):
// measured 152_999 raw / 48_553 gzip / 42_094 brotli (+56 / +16 / +80); reserves unchanged.
// 2026-12-06 (a value that throws when read is left to the identities):
// measured 153_012 raw / 48_560 gzip / 42_088 brotli (+13 / +7 / −6); reserves unchanged.
// 2026-12-06 (a walk keeps its count when a member read compares):
// measured 153_053 raw / 48_594 gzip / 42_140 brotli (+41 / +34 / +52); reserves unchanged.
// 2026-12-14 (siblings without a key pair in order):
// measured 155_291 raw / 49_495 gzip / 42_862 brotli (+2244 / +909 / +730); reserves unchanged.
// 2026-12-15 (an array item that goes moves no other):
// measured 155_302 raw / 49_501 gzip / 42_849 brotli (+11 / +6 / −17); reserves unchanged.
// 2026-12-15 (a save after an unbound edit renders the route once more):
// measured 155_559 raw / 49_564 gzip / 42_864 brotli (+257 / +63 / +15); reserves unchanged.
// 2026-12-15 (a save's held-back render runs for the current revision):
// measured 155_582 raw / 49_578 gzip / 42_876 brotli (+23 / +14 / +12); reserves unchanged.
// 2026-12-15 (a later save's render replaces a held-back one, and a late retry is ignored):
// measured 155_652 raw / 49_597 gzip / 42_955 brotli (+70 / +19 / +79); reserves unchanged.
// 2026-12-15 (any later route render replaces a held-back one, and a settled refresh asks for no retry):
// measured 155_649 raw / 49_599 gzip / 42_929 brotli (−3 / +2 / −26); reserves unchanged.
// 2026-12-15 (a refresh being aborted asks for no retry):
// measured 155_655 raw / 49_604 gzip / 42_881 brotli (+6 / +5 / −48); reserves unchanged.
// 2026-12-16 (a nested array stays in view where a custom element around its slot changes its classes):
// measured 156_581 raw / 49_816 gzip / 43_136 brotli (+926 / +212 / +153); reserves unchanged.
// 2026-12-17 (Astro's swap ends the route work of the page that was left):
// measured 156_725 raw / 49_992 gzip / 43_251 brotli (+144 / +176 / +115); reserves unchanged.
export const INLINE_ROUTE_BUDGET = { raw: 156_752, gzip: 50_017, brotli: 43_273 } as const;
