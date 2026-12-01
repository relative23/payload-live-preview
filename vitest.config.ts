import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';
import coveragePolicy from './quality/coverage-policy.json' with { type: 'json' };
import ZeroSkipReporter from './scripts/zero-skip-reporter';

/**
 * `PLP_PROPERTY_RUNS` multiplies the cases every property explores, so the
 * deadline has to grow with it. Without this the scheduled exploration fails on
 * the clock rather than on a counterexample. The costliest property is the aimed
 * sanitizer fuzz (three policies, every output sanitized again and held against
 * DOMPurify): 10,000 cases took 293 to 482 s in the nightly runs of 16 to 21
 * October 2026 and passed 500 s on 22 October with a seed that passes here in
 * 177 s. 10 s per 100 cases leaves it twice the slowest green run.
 */
function propertyExplorationTimeout(): number | undefined {
  const raw = process.env['PLP_PROPERTY_RUNS'];
  if (raw === undefined || !/^\d+$/.test(raw)) return undefined;
  const runs = Number(raw);
  if (!Number.isSafeInteger(runs) || runs <= 100) return undefined;
  return Math.min(1_200_000, 10_000 * Math.ceil(runs / 100));
}

/**
 * The coverage job runs every test under v8 instrumentation on a two-core runner. A test that
 * takes half a second on the development host took 5 to 7 s there, so the 5 s default failed a
 * different test in each CI run of the 2.1 pull request (zero-config, trusted-core). Under CI the
 * default is 20 s; a test that needs more still says so itself.
 */
function runnerTimeout(): number | undefined {
  return process.env['CI'] === 'true' ? 20_000 : undefined;
}

const testTimeout = propertyExplorationTimeout() ?? runnerTimeout();

export default defineConfig({
  plugins: [
    {
      name: 'unit-astro-compiler-boundary',
      // Related-test discovery walks dynamic imports before test mocks exist.
      // Only the native packed fixtures compile this exact internal template;
      // fail closed if a unit test accidentally tries to execute it unmocked.
      load(id) {
        if (
          id.replaceAll('\\', '/') !==
          resolve(import.meta.dirname, 'src/adapters/astro/FragmentBridge.astro').replaceAll(
            '\\',
            '/',
          )
        ) {
          return null;
        }
        return 'throw new Error("FragmentBridge.astro requires the native Astro compiler; mock it only in unit tests"); export default undefined;';
      },
    },
    {
      name: 'unit-next-navigation-boundary',
      // `next` is an optional peer the root does not install; the one module
      // that imports it is tested against a `vi.mock` of its three hooks.
      resolveId(id) {
        return id === 'next/navigation' ? '\0unit-next-navigation' : null;
      },
      load(id) {
        if (id !== '\0unit-next-navigation') return null;
        return 'throw new Error("next/navigation is not installed at the root; vi.mock it in unit tests");';
      },
    },
  ],
  test: {
    environment: 'jsdom',
    globals: false,
    ...(testTimeout === undefined ? {} : { testTimeout }),
    // The static test policy catches focused tests; this closes the runner-level hatch.
    allowOnly: false,
    retry: 0,
    reporters: ['default', new ZeroSkipReporter()],
    include: ['tests/unit/**/*.test.{ts,tsx}', 'tests/integration/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**', 'tests/benchmarks/**', 'node_modules', '.archive', 'dist'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.d.ts',
        'src/index.ts',
        'src/**/index.ts',
        'src/**/types.ts',
        // Type-only; the runtime brand check lives in authorized-preview.ts and is measured.
        'src/runtime/types/payload-protocol.ts',
        'src/runtime/inline/runtime.generated.ts',
        // Exercised only as a subprocess, which v8 coverage cannot attribute back.
        'src/tools/codegen/cli.ts',
      ],
      thresholds: {
        ...coveragePolicy.global,
        ...coveragePolicy.criticalFiles,
      },
    },
    setupFiles: ['tests/setup.ts'],
  },
  resolve: {
    alias: {
      // Provided by the integration's Vite plugin in a real build.
      'virtual:payload-live-preview/options': resolve(
        import.meta.dirname,
        'tests/fixtures/astro-virtual-options.ts',
      ),
      '@': resolve(import.meta.dirname, 'src'),
      '@core': resolve(import.meta.dirname, 'src/runtime/core'),
      '@security': resolve(import.meta.dirname, 'src/runtime/security'),

      '@fragment': resolve(import.meta.dirname, 'src/runtime/fragment'),

      '@migrate': resolve(import.meta.dirname, 'src/tools/migrate'),
      '@lexical': resolve(import.meta.dirname, 'src/runtime/lexical'),
      '@schema': resolve(import.meta.dirname, 'src/runtime/schema'),
      '@field-types': resolve(import.meta.dirname, 'src/runtime/field-types'),
      '@detection': resolve(import.meta.dirname, 'src/runtime/detection'),
      '@events': resolve(import.meta.dirname, 'src/runtime/events'),
      '@plugins': resolve(import.meta.dirname, 'src/runtime/plugins'),
      '@inline': resolve(import.meta.dirname, 'src/runtime/inline'),
      '@client': resolve(import.meta.dirname, 'src/runtime/client'),
      '@adapters': resolve(import.meta.dirname, 'src/adapters'),
      '@doctor': resolve(import.meta.dirname, 'src/tools/doctor'),
      '@types': resolve(import.meta.dirname, 'src/runtime/types'),
      '@dsl': resolve(import.meta.dirname, 'src/runtime/dsl'),
    },
  },
});
