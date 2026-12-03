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

// 2026-12-02 (3.0.0-rc.6): opt-in auto-bind & hydration preludes carried by
// `generator.ts`, incremental `MergeNeed`, WHATWG `srcset`, Vue SFC annotator.
// See `quality/budget-history.md`.
export const ENTRY_BUDGETS: Readonly<Record<string, BundleBudget>> = {
  'adapters/astro/index.js': { raw: 232_190, gzip: 73_280, brotli: 61_360 },
  'adapters/astro/middleware-entry.js': { raw: 205_340, gzip: 64_520, brotli: 54_100 },
  'adapters/nextjs/client.js': { raw: 2_426, gzip: 1_069, brotli: 1_045 },
  'adapters/nextjs/index.js': { raw: 223_760, gzip: 70_840, brotli: 59_110 },
  'adapters/nuxt/client.js': { raw: 1_867, gzip: 847, brotli: 856 },
  'adapters/nuxt/index.js': { raw: 228_225, gzip: 72_250, brotli: 60_440 },
  'adapters/nuxt/module.js': { raw: 5_515, gzip: 2_249, brotli: 2_132 },
  'adapters/react/index.js': { raw: 21_978, gzip: 7_408, brotli: 6_758 },
  'adapters/sveltekit/client.js': { raw: 1_678, gzip: 795, brotli: 803 },
  'adapters/sveltekit/index.js': { raw: 226_875, gzip: 71_755, brotli: 59_875 },
  'adapters/vue/index.js': { raw: 20_539, gzip: 7_038, brotli: 6_393 },
  'annotate.js': { raw: 7_590, gzip: 3_400, brotli: 3_045 },
  'client.js': { raw: 193_230, gzip: 61_585, brotli: 52_645 },
  'codegen-astro.js': { raw: 13_902, gzip: 4_840, brotli: 4_443 },
  'codegen-cli.js': { raw: 26_085, gzip: 9_135, brotli: 8_300 },
  'codegen.js': { raw: 12_390, gzip: 4_204, brotli: 3_881 },
  'doctor-cli.js': { raw: 82_938, gzip: 27_951, brotli: 24_578 },
  'fragment.js': { raw: 38_100, gzip: 13_460, brotli: 12_090 },
  'index.js': { raw: 395_560, gzip: 124_520, brotli: 82_210 },
  'lexical.js': { raw: 21_330, gzip: 7_365, brotli: 6_690 },
  'plugin.js': { raw: 2_330, gzip: 1_081, brotli: 972 },
  'server.js': { raw: 19_334, gzip: 6_927, brotli: 6_294 },
};

/** Every JavaScript file under `dist/` once, each measured by itself and the sizes added: what the archive carries. */
export const ALL_JAVASCRIPT_BUDGET: BundleBudget = {
  raw: 574_379,
  gzip: 207_074,
  brotli: 179_879,
};
