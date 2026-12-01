import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Stryker loads this file from disk; a test runner may load it through its own
// module graph, where `import.meta.url` is not a file URL. Both run from the
// repository root, which is what the relative `mutate` paths are resolved against.
const root = import.meta.url.startsWith('file:')
  ? dirname(fileURLToPath(import.meta.url))
  : process.cwd();

const scope = process.env['STRYKER_SCOPE'] ?? 'pr';

if (scope !== 'pr' && scope !== 'nightly' && scope !== 'core') {
  throw new Error(`Unknown STRYKER_SCOPE "${scope}"; expected "pr", "nightly" or "core"`);
}

/**
 * `STRYKER_SHARD=<index>/<total>`, e.g. `2/3`. The nightly scope outgrew one
 * job; the shards are merged back into one report before the policy grades it,
 * so the verdict does not depend on how the work was divided.
 *
 * Files are packed heaviest-first onto the currently lightest shard, weighted by
 * what each file actually costs to test — the measured duration of the tests
 * that cover its mutants, summed per file and recorded in
 * `quality/mutation-shard-weights.json` from the last full report
 * (`scripts/mutation-shard-weights.ts`; execution counts when a report carries
 * no timings). File size was the first attempt and is a poor stand-in: it
 * ranges from 0.07 to 5.78 test executions per byte across this scope, so a
 * size-balanced split ran 61 minutes in one shard and past 90 in another.
 * Without the file, size is the fallback, which is still better than nothing.
 */
function parseShard(value) {
  if (value === undefined || value === '') return undefined;
  const match = /^(\d+)\/(\d+)$/u.exec(value);
  if (match === null) throw new Error(`STRYKER_SHARD must look like "1/3"; got "${value}"`);
  const index = Number(match[1]);
  const total = Number(match[2]);
  if (total < 1 || index < 1 || index > total) {
    throw new Error(`STRYKER_SHARD "${value}" is out of range`);
  }
  return { index, total };
}

function readRecordedWeights() {
  try {
    const parsed = JSON.parse(
      readFileSync(join(root, 'quality/mutation-shard-weights.json'), 'utf8'),
    );
    return parsed.weights ?? {};
  } catch {
    return {};
  }
}

function shardOf(files, shard) {
  if (shard === undefined || shard.total === 1) return files;
  const recorded = readRecordedWeights();
  const weighed = [...files]
    .map((file) => {
      const measured = recorded[file];
      if (typeof measured === 'number' && measured > 0) return { file, weight: measured };
      try {
        // Relative to the working directory, the way Stryker reads `mutate`.
        return { file, weight: statSync(join(root, file)).size };
      } catch {
        // A scope entry naming a file that is gone would otherwise fail here
        // with a bare ENOENT, in a config, with no hint where it came from.
        throw new Error(
          `mutation scope names "${file}", which does not exist; fix quality/coverage-policy.json`,
        );
      }
    })
    .sort((a, b) => b.weight - a.weight || a.file.localeCompare(b.file));
  const buckets = Array.from({ length: shard.total }, () => ({ total: 0, files: [] }));
  for (const { file, weight } of weighed) {
    const target = buckets.reduce((least, bucket) => (bucket.total < least.total ? bucket : least));
    target.files.push(file);
    target.total += weight;
  }
  return buckets[shard.index - 1].files.sort();
}

const shard = parseShard(process.env['STRYKER_SHARD']);

const prMutate = [
  'src/runtime/security/csp.ts',
  'src/runtime/security/url-validator.ts',
  'src/runtime/core/update/field-value.ts',
];

const coveragePolicy = JSON.parse(readFileSync(join(root, 'quality/coverage-policy.json'), 'utf8'));
const criticalFiles = Object.keys(coveragePolicy.criticalFiles ?? {});
const nightlyMutate = [
  ...new Set([...criticalFiles, ...prMutate, 'src/runtime/core/bindings/a11y.ts']),
].sort();
/**
 * The trusted core (`quality/trusted-core.json`): the eight modules a reader
 * has to trust before handing the package a page, mutated on their own so the
 * figure `docs/audit.md` quotes is theirs and not the average of eighty files.
 * The target is every mutant killed; the policy file holds the measured score.
 */
const coreMutate = Object.keys(
  JSON.parse(readFileSync(join(root, 'quality/trusted-core.json'), 'utf8')).core.modules,
).sort();
const suffix = shard === undefined ? '' : `-shard${String(shard.index)}`;

function mutateFor(selected) {
  if (selected === 'nightly') return shardOf(nightlyMutate, shard);
  if (selected === 'core') return coreMutate;
  return prMutate;
}

export default {
  mutate: mutateFor(scope),
  testRunner: 'vitest',
  vitest: {
    configFile: 'vitest.stryker.config.ts',
    related: true,
  },
  coverageAnalysis: 'perTest',
  concurrency: 4,
  // Raised from 10s, then from 20s. The fragment/route and dual-mode suites
  // (event-driven, with real debounce/afterUpdate waits) are `related` to
  // field-value.ts through the lifecycle, so a borderline mutant runs long on a
  // shared runner and is recorded as a timeout rather than by its verdict.
  //
  // At 20s that was not an edge case: comparing a CI run against the same
  // commit measured locally, 19 of the 21 timeouts in sanitizer.ts were mutants
  // the tests kill outright, and 32 in template-sanitize.ts flipped between
  // survived and timeout from load alone — worth 0.45 points of mutation score
  // on an unchanged tree, since a timeout counts as detected. 60s leaves the
  // verdict to the assertions and keeps the clock for the mutants that really
  // do not terminate. It costs those mutants three times as long, about four
  // minutes per shard against a 150-minute cap.
  timeoutMS: 60_000,
  // Stryker cuts the initial test run off at 5 minutes by default. In the five
  // green main runs of 2026-10-29 that run took 285-297 s on shard 6/6 and up
  // to 279 s on shard 5/6; on 2cc0619 shard 5/6 passed 300 s and failed before
  // a single mutant ran. 15 minutes is three times the slowest run measured
  // and still small against the 150-minute cap.
  dryRunTimeoutMinutes: 15,
  cleanTempDir: 'always',
  // CI and baselines are full runs. Local repeat runs can opt into the cache.
  incremental: process.env['STRYKER_INCREMENTAL'] === '1',
  incrementalFile: `test-results/stryker-${scope}${suffix}-incremental.json`,
  reporters: ['clear-text', 'progress', 'json', 'html'],
  jsonReporter: {
    fileName: `test-results/stryker-${scope}${suffix}.json`,
  },
  htmlReporter: {
    fileName: `test-results/stryker-${scope}${suffix}.html`,
  },
  thresholds:
    scope === 'pr'
      ? {
          high: 95,
          low: 90,
          break: 90,
        }
      : scope === 'core'
        ? {
            // 100 is the target and `high` says so; `break` is only the early
            // floor for a runner that skips the policy step, as for nightly.
            // The first measurement was 88.40, so 90 would have failed every
            // run natively while the policy held the exact score.
            high: 100,
            low: 95,
            break: 80,
          }
        : {
            // The report policy applies the exact reviewed ratchet. This lower
            // Stryker-native floor still fails early if that policy step is ever
            // accidentally omitted by an ad-hoc runner.
            high: 75,
            low: 70,
            break: 70,
          },
};
