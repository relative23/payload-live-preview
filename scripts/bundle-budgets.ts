/**
 * Inline-profile transfer-size ceilings enforced by `npm run test:bundle`.
 *
 * The full chronological ledger of why each ceiling moved lives in
 * `quality/budget-history.md` so recording a budget change never runs into
 * the 600-line file limit.
 */

/** Exact inline transfer-size ceilings used by the release gate. */
// 2026-12-04 (3.0.0-rc.7, Lexical depth/cycle guards, morph depth cap, cache context reuse,
// skip unused MessageBus replay clone, linear srcset slice & stale route-prelude guard):
// measured 142_775 raw / 45_331 gzip / 39_379 brotli (+777 / +253 / +172 vs rc.6);
// reserves 15 raw / 19 gzip / 121 brotli. See `quality/budget-history.md`.
// 2026-12-05 (the page's coverage is kept between messages): measured 143_125 raw /
// 45_470 gzip / 39_554 brotli (+350 / +139 / +124 vs the parent's build); reserves unchanged.
// 2026-12-05 (the paths above a name are built on first use): measured 143_157 raw /
// 45_492 gzip / 39_551 brotli (+32 / +22 / 0); reserves unchanged.
// 2026-12-05 (a path's segments and a binding's format text are kept between messages):
// measured 143_311 raw / 45_567 gzip / 39_607 brotli (+154 / +75 / +56); reserves unchanged.
// 2026-12-06 (the declared look tells plain content alike without writing it out):
// measured 144_248 raw / 45_850 gzip / 39_934 brotli (+936 / +283 / +277); raw and gzip reserves
// unchanged, brotli 120 B over this build (it was 74 B: the commit's time moves the row).
// 2026-12-06 (the walk reads no member past the values it may meet):
// measured 144_270 raw / 45_855 gzip / 39_855 brotli (+22 / +5 / −79); reserves unchanged.
// 2026-12-06 (the walk lists the older group after the members):
// measured 144_272 raw / 45_852 gzip / 39_932 brotli (+2 / −3 / +77); reserves unchanged.
// 2026-12-06 (a value too long for an identity is told changed without writing it):
// measured 144_395 raw / 45_901 gzip / 39_897 brotli (+123 / +49 / −35); reserves unchanged.
// 2026-12-06 (two members that are undefined are told alike):
// measured 144_451 raw / 45_913 gzip / 39_906 brotli (+56 / +12 / +9); reserves unchanged.
// 2026-12-06 (a value that throws when read is left to the identities):
// measured 144_464 raw / 45_919 gzip / 39_982 brotli (+13 / +6 / +76); reserves unchanged.
// 2026-12-06 (a walk keeps its count when a member read compares):
// measured 144_505 raw / 45_946 gzip / 39_940 brotli (+41 / +27 / −42); reserves unchanged.
// 2026-12-14 (siblings without a key pair in order):
// measured 145_677 raw / 46_456 gzip / 40_477 brotli (+1178 / +516 / +451); reserves unchanged.
// 2026-12-15 (an array item that goes moves no other): measured 145_688 raw / 46_460 gzip /
// 40_540 brotli (+11 / +4 / +31 against the build of 3.0.1); the Brotli reserve set back to the
// 34 B of 2026-12-14, of which the version string 3.0.1 had taken 32.
// 2026-12-15 (a save after an unbound edit renders the route once more):
// measured 145_945 raw / 46_526 gzip / 40_471 brotli (+257 / +66 / −69); reserves unchanged.
// 2026-12-15 (a save's held-back render runs for the current revision):
// measured 145_968 raw / 46_537 gzip / 40_478 brotli (+23 / +11 / +7); reserves unchanged.
// 2026-12-15 (a later save's render replaces a held-back one, and a late retry is ignored):
// measured 146_038 raw / 46_559 gzip / 40_525 brotli (+70 / +22 / +47); reserves unchanged.
// 2026-12-15 (any later route render replaces a held-back one, and a settled refresh asks for no retry):
// measured 146_035 raw / 46_562 gzip / 40_537 brotli (−3 / +3 / +12); reserves unchanged.
// 2026-12-15 (a refresh being aborted asks for no retry):
// measured 146_041 raw / 46_567 gzip / 40_483 brotli (+6 / +5 / −54); reserves unchanged.
// 2026-12-16 (a nested array stays in view where a custom element around its slot changes its classes):
// measured 146_918 raw / 46_886 gzip / 40_830 brotli (+877 / +319 / +296); reserves unchanged.
// 2026-12-17 (Astro's swap ends the route work of the page that was left):
// measured 147_090 raw / 46_943 gzip / 40_841 brotli (+172 / +57 / +11); reserves unchanged.
// 2026-12-17 (the 3.1.0 version string): the Version PR's tree measures
// 147_090 raw / 46_943 gzip / 40_894 brotli against main's 40_841 (+0 / +0 / +53); reserves unchanged.
export const INLINE_BUDGET = { raw: 147_110, gzip: 46_968, brotli: 40_946 } as const;

export { INLINE_FRAGMENT_BUDGET, INLINE_ROUTE_BUDGET } from './bundle-prelude-budgets';
