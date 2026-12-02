/**
 * Inline-profile transfer-size ceilings enforced by `npm run test:bundle`.
 *
 * The full chronological ledger of why each ceiling moved lives in
 * `quality/budget-history.md` so recording a budget change never runs into
 * the 600-line file limit.
 */

/** Exact inline transfer-size ceilings used by the release gate. */
// 2026-12-02 (3.0.0-rc.6, opt-in auto-bind & hydration preludes + MergeNeed/srcset/morph):
// measured 141_998 raw / 45_078 gzip / 39_207 brotli (−5 785 / −2 041 / −1 934 vs rc.5);
// reserves 10 raw / 5 gzip / 134 brotli. See `quality/budget-history.md`.
export const INLINE_BUDGET = { raw: 142_008, gzip: 45_083, brotli: 39_341 } as const;

export { INLINE_FRAGMENT_BUDGET, INLINE_ROUTE_BUDGET } from './bundle-prelude-budgets';
