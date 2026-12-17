/**
 * The byte budgets of the built package, one row per entry closure and one for
 * the whole archive (`ALL_JAVASCRIPT_BUDGET`).
 *
 * Since 3.0 the package is one ESM module graph (ADR 0012): each row measures
 * an entry's closure (`entry-closure.ts`), while `ALL_JAVASCRIPT_BUDGET` counts
 * every file under `dist/` once. A row moves by its measured difference and
 * keeps its reserve. The Brotli rows of the entries that name hashed chunks
 * (the five adapter entries, `index.js` and the archive) move by up to 170 B
 * with the commit's time at the same raw size: each is set 120 B over the
 * largest of several builds at different times, not from one build.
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
// 2026-12-05: the paths above a name are built on first use (the same rows).
// 2026-12-05: a path's segments and a binding's format text are kept between messages (the same rows, and
// `fragment.js` by one byte of gzip: it names a chunk whose hashed name changed).
// 2026-12-06: the declared look tells plain content alike without writing it out (the same rows but
// `fragment.js`; `client.js` and `index.js` carry the walk as a module, `index.js` in the generator too).
// 2026-12-06: the walk reads no member past the values it may meet (the same rows); the SvelteKit
// entry's Brotli row is set to 120 B over the build (its reserve was 43 B, and the commit's time moves it).
// 2026-12-06: a value too long for an identity is told changed without writing it (the same rows). The
// seven Brotli rows that move with the commit's time are set 120 B over the largest of 17 builds at
// different times, their gzip rows at least 8 B over: a pull request is built at its merge commit's time,
// and the middleware entry's row, 103 B over one build, failed there by 10 B.
// 2026-12-06: two members that are `undefined` are told alike (the same rows; the seven set again from
// 17 builds of that form).
// 2026-12-06: a value that throws when it is read is left to the identities (the same rows; the seven set
// again from 17 builds of that form).
// 2026-12-06: a walk keeps its count when a member read compares in turn (the same rows; the seven set
// again from 17 builds of that form).
// 2026-12-08: `pll migrate` reads the names a `require()`, an `import()` and a namespace import take from
// the core entry: `doctor-cli.js` and the archive by the measured difference; the archive's Brotli row is
// set 120 B over the largest of nine builds at different times. No row of an entry a page loads moved.
// 2026-12-08: it lists an `import()` that is not awaited and a module held in a name that is exported, that
// the script reads no member of, or that stands in the script of a component file (the same two rows, the
// archive's Brotli row again from nine builds).
// 2026-12-14: siblings without a key pair in order (the five entries that carry the generator, `client.js`,
// `fragment.js`, `index.js` and the archive; the seven Brotli rows set again from nine builds at different times).
// 2026-12-15: `pll init` (ADR 0033): `doctor-cli.js` and the archive by the measured difference; the archive's
// Brotli row 120 B over the largest of nine builds at different times. No entry a page loads moved.
// 2026-12-16: `pll init` prints a module the project has under another extension and a file whose package the
// manifest lacks: `doctor-cli.js` and the archive by the measured difference of nine builds at the same times.
// 2026-12-16: and a folder's index under the quick start's name, and a file that names a module it did not write:
// the same rows by the same measurement again.
// 2026-12-16: and a SvelteKit hook whose environment names the project's `src/env.ts` lacks: the same rows again.
// 2026-12-16: and the declarations of `src/env.ts` read with their module, and no write through a link out of the
// project: the same rows again.
// 2026-12-16: and the `variables` export alone, a default function in the site's own authorizer, and a file
// written whole before it is linked into place: the same rows again.
// 2026-12-16: and a regular expression read as no string, a default in parentheses only before an arrow: the
// same rows again; and a parenthesised arrow, a division after a postfix operator, a computed key: again;
// and the whole default expression read, so a called or comma-joined arrow is refused: again;
// and a typed default, a link that leads nowhere, the writes named on a failure: again;
// and one whole function in parentheses, patterns blanked, a placed file named: again;
// and type arguments before a call, a braced return type, an escaped option key: again;
// and a comparison as no type argument, a `public` accessor, no manifest as nothing named: again.
// 2026-12-16: a nested array stays in view where a custom element around its slot changes its classes (the five entries that carry the generator, `client.js`,
// `fragment.js`, `index.js` and the archive, by the top of six builds at different times; reserves kept).
// 2026-12-17: Astro's swap ends the route work of the page that was left (the entries that carry the runtime or the navigation lifecycle and the archive,
// by the top of six builds at different times; reserves kept).
// 2026-12-18: a fragment request built from its parts and a Vue plugin that stands aside where Vite builds the server (the Nuxt and SvelteKit
// entries, the Nuxt module and the sum of all files: raw and gzip by the measured difference, the two entries' Brotli by the top of eight builds
// at different times; reserves kept).
// See `quality/budget-history.md`.
export const ENTRY_BUDGETS: Readonly<Record<string, BundleBudget>> = {
  'adapters/astro/index.js': { raw: 240_116, gzip: 75_961, brotli: 63_556 },
  'adapters/astro/middleware-entry.js': { raw: 213_668, gzip: 67_331, brotli: 56_485 },
  'adapters/nextjs/client.js': { raw: 2_443, gzip: 1_076, brotli: 1_050 },
  'adapters/nextjs/index.js': { raw: 231_743, gzip: 73_603, brotli: 61_378 },
  'adapters/nuxt/client.js': { raw: 1_884, gzip: 855, brotli: 890 },
  'adapters/nuxt/index.js': { raw: 236_206, gzip: 74_992, brotli: 62_569 },
  'adapters/nuxt/module.js': { raw: 5_632, gzip: 2_296, brotli: 2_161 },
  'adapters/react/index.js': { raw: 22_095, gzip: 7_420, brotli: 6_765 },
  'adapters/sveltekit/client.js': { raw: 1_695, gzip: 805, brotli: 807 },
  'adapters/sveltekit/index.js': { raw: 234_856, gzip: 74_487, brotli: 62_131 },
  'adapters/vue/index.js': { raw: 20_640, gzip: 7_038, brotli: 6_395 },
  'annotate.js': { raw: 7_590, gzip: 3_400, brotli: 3_045 },
  'client.js': { raw: 198_443, gzip: 63_496, brotli: 54_073 },
  'codegen-astro.js': { raw: 13_902, gzip: 4_840, brotli: 4_443 },
  'codegen-cli.js': { raw: 26_085, gzip: 9_135, brotli: 8_300 },
  'codegen.js': { raw: 12_390, gzip: 4_204, brotli: 3_881 },
  'doctor-cli.js': { raw: 100_201, gzip: 34_118, brotli: 29_751 },
  'fragment.js': { raw: 40_309, gzip: 14_333, brotli: 12_892 },
  'index.js': { raw: 408_215, gzip: 128_847, brotli: 85_184 },
  'lexical.js': { raw: 21_940, gzip: 7_545, brotli: 6_890 },
  'plugin.js': { raw: 2_330, gzip: 1_081, brotli: 972 },
  'server.js': { raw: 19_334, gzip: 6_927, brotli: 6_294 },
};

/** Every JavaScript file under `dist/` once, each measured by itself and the sizes added: what the archive carries. */
export const ALL_JAVASCRIPT_BUDGET: BundleBudget = {
  raw: 605_059,
  gzip: 217_939,
  brotli: 189_151,
};
