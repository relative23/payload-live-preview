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
// measured 142_754 raw / 45_322 gzip / 39_352 brotli (+756 / +244 / +145 vs rc.6);
// reserves 11 raw / 18 gzip / 138 brotli. See `quality/budget-history.md`.
export const INLINE_BUDGET = { raw: 142_765, gzip: 45_340, brotli: 39_490 } as const;

export { INLINE_FRAGMENT_BUDGET, INLINE_ROUTE_BUDGET } from './bundle-prelude-budgets';
