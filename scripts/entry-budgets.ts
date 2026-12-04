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
// and stale route-prelude handover guard. See `quality/budget-history.md`.
export const ENTRY_BUDGETS: Readonly<Record<string, BundleBudget>> = {
  'adapters/astro/index.js': { raw: 232_680, gzip: 73_465, brotli: 61_480 },
  'adapters/astro/middleware-entry.js': { raw: 205_830, gzip: 64_690, brotli: 54_230 },
  'adapters/nextjs/client.js': { raw: 2_426, gzip: 1_069, brotli: 1_045 },
  'adapters/nextjs/index.js': { raw: 224_250, gzip: 71_020, brotli: 59_340 },
  'adapters/nuxt/client.js': { raw: 1_867, gzip: 847, brotli: 856 },
  'adapters/nuxt/index.js': { raw: 228_715, gzip: 72_425, brotli: 60_485 },
  'adapters/nuxt/module.js': { raw: 5_515, gzip: 2_249, brotli: 2_132 },
  'adapters/react/index.js': { raw: 22_095, gzip: 7_420, brotli: 6_765 },
  'adapters/sveltekit/client.js': { raw: 1_678, gzip: 795, brotli: 803 },
  'adapters/sveltekit/index.js': { raw: 227_365, gzip: 71_930, brotli: 60_045 },
  'adapters/vue/index.js': { raw: 20_640, gzip: 7_038, brotli: 6_395 },
  'annotate.js': { raw: 7_590, gzip: 3_400, brotli: 3_045 },
  'client.js': { raw: 193_715, gzip: 61_720, brotli: 52_750 },
  'codegen-astro.js': { raw: 13_902, gzip: 4_840, brotli: 4_443 },
  'codegen-cli.js': { raw: 26_085, gzip: 9_135, brotli: 8_300 },
  'codegen.js': { raw: 12_390, gzip: 4_204, brotli: 3_881 },
  'doctor-cli.js': { raw: 82_938, gzip: 27_951, brotli: 24_578 },
  'fragment.js': { raw: 38_100, gzip: 13_460, brotli: 12_090 },
  'index.js': { raw: 396_550, gzip: 124_815, brotli: 82_490 },
  'lexical.js': { raw: 21_615, gzip: 7_450, brotli: 6_800 },
  'plugin.js': { raw: 2_330, gzip: 1_081, brotli: 972 },
  'server.js': { raw: 19_334, gzip: 6_927, brotli: 6_294 },
};

/** Every JavaScript file under `dist/` once, each measured by itself and the sizes added: what the archive carries. */
export const ALL_JAVASCRIPT_BUDGET: BundleBudget = {
  raw: 575_400,
  gzip: 207_420,
  brotli: 180_150,
};
