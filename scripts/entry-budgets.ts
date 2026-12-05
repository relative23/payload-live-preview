/**
 * The byte budgets of the built package, one row per entry closure and one for
 * the whole archive (`ALL_JAVASCRIPT_BUDGET`).
 *
 * Since 3.0 the package is one ESM module graph (ADR 0012): each row measures
 * an entry's closure (`entry-closure.ts`), while `ALL_JAVASCRIPT_BUDGET` counts
 * every file under `dist/` once. A row moves by its measured difference and
 * keeps its reserve (about 120 B on Brotli for commit-timestamp drift).
 *
 * Full chronological history: `quality/budget-history.md`.
 */

import type { BundleBudget } from './bundle-measure';

// 2026-12-04 (3.0.0-rc.7): Lexical depth/cycle guards, morph depth ceiling,
// cache context reuse, skip unused MessageBus replay clone, linear srcset slice,
// stale route-prelude handover guard, and Brotli commit-timestamp headroom.
// 2026-12-05: `withLivePreview()` keeps a synchronous `headers()` synchronous
// (the Next.js row and the archive), and the adapters name the refusal of
// another copy's context (five adapter rows and the archive).
// 2026-12-05: the page's coverage is kept between messages (the five entries
// that carry the generator, `client.js`, `index.js` and the archive).
// See `quality/budget-history.md`.
export const ENTRY_BUDGETS: Readonly<Record<string, BundleBudget>> = {
  'adapters/astro/index.js': { raw: 233_924, gzip: 73_896, brotli: 61_957 },
  'adapters/astro/middleware-entry.js': { raw: 207_476, gzip: 65_272, brotli: 54_774 },
  'adapters/nextjs/client.js': { raw: 2_426, gzip: 1_069, brotli: 1_045 },
  'adapters/nextjs/index.js': { raw: 225_534, gzip: 71_461, brotli: 59_673 },
  'adapters/nuxt/client.js': { raw: 1_867, gzip: 847, brotli: 856 },
  'adapters/nuxt/index.js': { raw: 229_959, gzip: 72_881, brotli: 60_884 },
  'adapters/nuxt/module.js': { raw: 5_515, gzip: 2_249, brotli: 2_132 },
  'adapters/react/index.js': { raw: 22_095, gzip: 7_420, brotli: 6_765 },
  'adapters/sveltekit/client.js': { raw: 1_678, gzip: 795, brotli: 803 },
  'adapters/sveltekit/index.js': { raw: 228_609, gzip: 72_358, brotli: 60_511 },
  'adapters/vue/index.js': { raw: 20_640, gzip: 7_038, brotli: 6_395 },
  'annotate.js': { raw: 7_590, gzip: 3_400, brotli: 3_045 },
  'client.js': { raw: 194_404, gzip: 61_945, brotli: 52_958 },
  'codegen-astro.js': { raw: 13_902, gzip: 4_840, brotli: 4_443 },
  'codegen-cli.js': { raw: 26_085, gzip: 9_135, brotli: 8_300 },
  'codegen.js': { raw: 12_390, gzip: 4_204, brotli: 3_881 },
  'doctor-cli.js': { raw: 82_938, gzip: 27_951, brotli: 24_578 },
  'fragment.js': { raw: 38_100, gzip: 13_460, brotli: 12_090 },
  'index.js': { raw: 397_984, gzip: 125_280, brotli: 82_936 },
  'lexical.js': { raw: 21_940, gzip: 7_545, brotli: 6_890 },
  'plugin.js': { raw: 2_330, gzip: 1_081, brotli: 972 },
  'server.js': { raw: 19_334, gzip: 6_927, brotli: 6_294 },
};

/** Every JavaScript file under `dist/` once, each measured by itself and the sizes added: what the archive carries. */
export const ALL_JAVASCRIPT_BUDGET: BundleBudget = {
  raw: 577_410,
  gzip: 208_114,
  brotli: 180_859,
};
