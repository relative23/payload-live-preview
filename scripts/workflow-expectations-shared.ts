/** Step, job and matrix fragments shared by the reviewed workflow contracts. */

import type { JobSpec, StepSpec } from './workflow-contracts';

export const CHECKOUT: StepSpec = { uses: 'actions/checkout' };
export const SETUP_NODE: StepSpec = { uses: 'actions/setup-node' };
export const PINNED_NODE: StepSpec = {
  uses: 'actions/setup-node',
  with: { 'node-version': '22.24.0' },
};
/**
 * The Node of the build job alone. The release workflow is main's, byte for byte (ADR 0013
 * §11), and verifies the archive with this Node; the archive's manifest names the Node that
 * built it, and the package gate refuses another one.
 */
export const BUILD_NODE: StepSpec = {
  uses: 'actions/setup-node',
  with: { 'node-version': '24.24.0' },
};
export const NPM_VERSION: StepSpec = {
  run: 'npm install --global "$(node -p "require(\'./package.json\').packageManager")"',
};
/**
 * The Node matrix asks whether the package works on each Node it claims, so it
 * takes the pinned npm only where that npm runs. Reproducible packaging is
 * enforced on the pinned Node, not here.
 */
export const NPM_VERSION_WHERE_SUPPORTED: StepSpec = {
  name: 'Use the repository npm version where this Node supports it',
  run: 'node scripts/use-repository-npm.mjs',
};
export const NPM_CI: StepSpec = { run: 'npm ci' };
export const BUILD_RUNTIME: StepSpec = { run: 'npm run build:runtime' };
export const DOWNLOAD_DIST: StepSpec = {
  uses: 'actions/download-artifact',
  with: { name: 'dist-${{ github.sha }}', path: 'dist' },
};
/** Each real-admin job's list of the steps its tests started again, which `repeated-attempts` sums. */
export const attemptsUpload = (name: string): StepSpec => ({
  uses: 'actions/upload-artifact',
  condition: 'always()',
  with: { name: `repeated-attempts-${name}`, path: 'test-results/repeated-attempts.json' },
});
/** The exact archive the Build job stored, which the Release workflow later publishes. */
export const DOWNLOAD_ARCHIVE: StepSpec = {
  uses: 'actions/download-artifact',
  with: { name: 'release-candidate-${{ github.sha }}', path: 'release-artifact' },
};
export const FIXTURE_CACHE: StepSpec = {
  uses: 'actions/setup-node',
  with: { 'cache-dependency-path': 'package-lock.json\nexamples/*/package-lock.json' },
};
export const SETUP = [CHECKOUT, SETUP_NODE, NPM_VERSION, NPM_CI] as const;
export const MATRIX_SETUP = [
  CHECKOUT,
  {
    uses: 'actions/setup-node',
    with: { 'node-version': '${{ matrix.node }}', 'check-latest': 'true' },
  },
  NPM_VERSION_WHERE_SUPPORTED,
  NPM_CI,
] as const;
export const PINNED_SETUP = [CHECKOUT, PINNED_NODE, NPM_VERSION, NPM_CI] as const;
export const BUILD_SETUP = [CHECKOUT, BUILD_NODE, NPM_VERSION, NPM_CI] as const;
export const FIXTURE_SETUP = [CHECKOUT, FIXTURE_CACHE, NPM_VERSION, NPM_CI] as const;
export const READ_ONLY = { contents: 'read' } as const;
export const RELEASE_PUSH =
  "github.event_name == 'push' && (github.ref == 'refs/heads/main' || github.ref == 'refs/heads/release/2.x')";
export const BROWSERS = ['chromium', 'firefox', 'webkit'] as const;
export const CI_FIXTURES = [
  'astro-payload',
  'nextjs-payload',
  'sveltekit-payload',
  'nuxt-payload',
  'astro-hybrid',
  'pure-html',
  'vanilla-client',
  'astro-inline',
  'astro-middleware',
] as const;

/**
 * Advisories of the Payload 2 lane (examples/payload-version-lanes/v2 pins payload 2.32.3 and
 * @payloadcms/db-mongodb 1.7.5, the last Payload 2 releases). Their fixes exist only in Payload 3
 * and 4, so Dependency Review may not fail the pull request on them; any other advisory still does.
 */
export const PAYLOAD_2_ADVISORIES = [
  'GHSA-hp5w-3hxx-vmwf',
  'GHSA-f7hx-52q9-hcrf',
  'GHSA-97rh-rhh2-7vjv',
  'GHSA-2pwp-2369-8fg3',
  'GHSA-p223-2wr2-j562',
  'GHSA-7xxh-373w-35vg',
  'GHSA-6r7f-q7f5-wpx8',
  'GHSA-9qpg-3cf8-w33x',
  'GHSA-fx49-4h83-wjv9',
  'GHSA-4ww4-68q3-h7g5',
];

export const fixtureInstall = (fixture: string): StepSpec => ({
  run: `bash scripts/ci-install-fixture.sh examples/${fixture}`,
});
/**
 * The browser job of a fixture's twin on the next framework major: the framework's own spec
 * files whole, then the shared ones filtered by `grep`, both against the twin `env` selects.
 */
export const twinFixtureJob = (
  fixture: string,
  env: Readonly<Record<string, string>>,
  files: readonly string[],
  shared: { readonly grep: string; readonly files: readonly string[] },
): JobSpec => {
  const playwright = (args: readonly string[], names: readonly string[]): StepSpec => ({
    run: [
      'npx playwright test --project=${{ matrix.browser }}',
      ...args,
      ...names.map((name) => `tests/e2e/specs/${name}.spec.ts`),
    ].join(' '),
    env,
  });
  return {
    needs: ['build'],
    matrix: { browser: [...BROWSERS] },
    steps: [
      ...FIXTURE_SETUP,
      { run: 'bash scripts/ci-install-browser.sh ${{ matrix.browser }}' },
      DOWNLOAD_DIST,
      fixtureInstall(fixture),
      playwright([], files),
      playwright([shared.grep], shared.files),
    ],
  };
};
/** A Chromium job that runs one Playwright config against the archive the Build job stored. */
export const archiveJob = (
  config: string,
  timeoutMinutes: number,
  matrix?: JobSpec['matrix'],
  env?: Readonly<Record<string, string>>,
): JobSpec => ({
  needs: ['build'],
  timeoutMinutes,
  ...(matrix === undefined ? {} : { matrix }),
  steps: [
    ...FIXTURE_SETUP,
    { run: 'bash scripts/ci-install-browser.sh chromium' },
    DOWNLOAD_ARCHIVE,
    {
      run: `PLP_CONTINUATION_TARBALL="$(ls "$PWD"/release-artifact/*.tgz)" npx playwright test --config ${config} --project=chromium`,
      ...(env === undefined ? {} : { env }),
    },
  ],
});
export const fixtureAudit = (fixture: string): StepSpec => ({
  run: `node scripts/audit-gate.ts --package-lock-only --prefix examples/${fixture}`,
});
export const testedCommit = (sha: string): StepSpec => ({
  run: 'test "$(git rev-parse HEAD)" = "$TESTED_SHA"',
  env: { TESTED_SHA: sha },
});
export const sourceDate = (sha: string, verifyHead: boolean): StepSpec => ({
  run: [
    ...(verifyHead ? ['test "$(git rev-parse HEAD)" = "$TESTED_SHA"'] : []),
    'epoch=$(git show -s --format=%ct "$TESTED_SHA")',
    'case "$epoch" in',
    '  \'\'|*[!0-9]*) echo "invalid commit timestamp"; exit 1 ;;',
    'esac',
    'echo "epoch=$epoch" >> "$GITHUB_OUTPUT"',
  ].join('\n'),
  env: { TESTED_SHA: sha },
  operators: true,
});
export const callBuild: JobSpec = { uses: './.github/workflows/build.yml', permissions: READ_ONLY };
export const callCriticalGates = (soakDuration: string, condition?: string): JobSpec => ({
  ...(condition === undefined ? {} : { if: condition }),
  needs: ['build'],
  uses: './.github/workflows/critical-gates.yml',
  permissions: READ_ONLY,
  with: { 'dist-artifact': 'dist-${{ github.sha }}', 'soak-duration-ms': soakDuration },
});
