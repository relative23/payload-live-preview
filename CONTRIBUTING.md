# Contributing

Thanks for contributing to `payload-live-preview`. This document covers everything you need to get a change from clone to merged PR, and what happens to it after the merge.

## Development setup

Use Node.js 24.24.0 to match the release build and the npm version declared by
`packageManager`. The unit tests also run on the latest Node.js 24 and 26.
The published package supports Node >= 24.0.0 (`engines`).

```sh
git clone https://github.com/relative23/payload-live-preview.git
cd payload-live-preview
npm install --global "$(node -p "require('./package.json').packageManager")"
npm ci
npm run build:runtime   # required before typecheck (generates the src/runtime/inline/*.generated.ts files)
npm run check           # typecheck, lint, formatting, test/architecture policy, compat and diagnostic tables, Vitest
```

`npm run check` runs what the CI "Lint & Typecheck" job runs, with one
exception: `npm run audit:gate` (`npm audit` held against the exception
register in `quality/audit-exceptions.json`) needs the npm registry, so it is
not part of `check`. Run it yourself when you change a dependency or a
lockfile. Local green then means CI green for that job.

The complete risk-to-gate map, including mutation, property, package, browser,
performance, and leak testing, is documented in [docs/testing.md](docs/testing.md).

### End-to-end tests

The Playwright suite runs against the example apps under `examples/`. They
depend on the package through `file:../..`, which means they install `dist/`,
not the sources. Browsers are installed once:

```sh
npx playwright install
```

After every change you want the browsers to see, run `npm run build` and
refresh the fixtures as described under
[Refresh after a build](examples/README.md#refresh-after-a-build) — four of
them install a packed copy rather than a link, and `npm run check:fixtures`
names a stale one. `npm run test:e2e` then runs every fixture in three
browsers; `PLP_E2E_SERVERS=astro npm run test:e2e` runs one. The fixture
table, ports and delivery modes are in [examples/README.md](examples/README.md).

## Project layout

`src/` has four zones: `runtime/` is what may reach a browser, `adapters/` has
one folder per framework, and `server/` and `tools/` need Node. The architecture
gate reads the server boundary off the last two.

| Path                                                                | Purpose                                                                                         |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `src/runtime/core`                                                  | Framework-agnostic runtime: message bus, scheduler, DOM patching, keyed morph, strategies seam  |
| `src/runtime/client`                                                | `LivePreviewClient` — the runtime with its own emitter, plugin manager and renderer registry    |
| `src/runtime/inline`                                                | `generateInlineScript()` and the generated runtime, loader and fragment files it embeds         |
| `src/runtime/fragment`                                              | The fragment and route strategies (`payload-live-preview/fragment`, ADR 0011)                   |
| `src/adapters/{astro,nextjs,sveltekit,nuxt}`, `src/adapters/shared` | Framework adapters and the request policy they share                                            |
| `src/runtime/security`                                              | Sanitizer, escaping, URL validation, CSP helpers                                                |
| `src/runtime/lexical`                                               | Lexical rich-text rendering                                                                     |
| `src/runtime/field-types`                                           | Built-in field renderers                                                                        |
| `src/runtime/schema`                                                | Array and blocks structural diff                                                                |
| `src/runtime/detection`                                             | Preview-context, origin and locale detection                                                    |
| `src/runtime/events`, `src/runtime/plugins`, `src/runtime/dsl`      | Event emitter; plugin manager and built-in plugins; the binding DSL                             |
| `src/runtime/types`                                                 | Shared wire and context types — a leaf domain that imports nothing at runtime                   |
| `src/server`, `src/server/payload`                                  | Privileged server helpers (`./server`); Payload config plugin (`./plugin`)                      |
| `src/tools/codegen`, `src/tools/migrate`, `src/tools/doctor`        | Schema-driven code generation, the upgrade's codemods, the deployment probe — server-only tools |
| `src/index.ts`, `src/*-entry.ts`                                    | The package entries; `etc/api/` holds one API report per entry                                  |
| `scripts/`                                                          | Build, gate and release tooling; each gate's header comment says what it protects               |
| `quality/`                                                          | The machine-readable baselines the gates compare against                                        |
| `etc/api/`                                                          | API Extractor reports, regenerated by `npm run api:update`                                      |
| `type-tests/`                                                       | Packed public type fixtures used by `npm run test:package`                                      |
| `tests/`                                                            | Vitest and Playwright suites; see [tests/README.md](tests/README.md)                            |
| `examples/`                                                         | Demo apps that double as E2E fixtures; see [examples/README.md](examples/README.md)             |
| `docs/architecture/`                                                | Decision records; the index is [docs/architecture/README.md](docs/architecture/README.md)       |

`npm run api:update` rebuilds and repacks the package and regenerates the API
Extractor reports under `etc/api/` from the packed archive. Run it only for an
intentional public-API change, review the report diff, and include the
matching changeset; it is not a formatter.

## The single-source runtime

The browser runtime lives in `src/runtime/core/session/runtime.ts`. `scripts/build-runtime.ts` bundles it and bakes the result into five files under `src/runtime/inline/` that adapters inline into pages:

- `runtime.generated.ts` — the runtime
- `loader.generated.ts` and `loader-react.generated.ts` — the bootstrap loader, and its variant that waits for React hydration
- `fragment.generated.ts` and `route.generated.ts` — the fragment and route preludes

If you touch `src/runtime/core/session/runtime.ts` or anything it imports, regenerate them:

```sh
npm run build:runtime
```

They are build outputs and gitignored. Do not stage them: a
committed copy drifts from its source the moment somebody edits the runtime
without rebuilding, and a stale one is indistinguishable from a reviewed one in
a diff. `npm run build:runtime` and `npm run build` regenerate them, `pretest`
regenerates them before `npm test`, and every CI job that type-checks or runs
tests regenerates them first. The completed build embeds them in the published
artifacts; consumer installation deliberately runs no package lifecycle build,
because published archives already contain the reviewed output.

## Gates and their baselines

Every gate compares the tree against something reviewed. The table says what
that is and how it is changed on purpose; a gate is never made green by editing
the number it reports.

| Gate (script · command)                                                                    | What it protects                                                                                                                                                                                                                                                  | Baseline                                                                   | Legitimate update                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test-policy.ts` · `npm run test:policy`                                                   | Every test file is inventoried and grouped by its runner; focused, skipped, todo and expected-failure declarations budget 0                                                                                                                                       | `quality/test-inventory.json`                                              | `npx tsx scripts/test-policy.ts --write` after adding, renaming or moving tests                                                                                                                       |
| `coverage-policy.ts` · `npm run test:coverage:diff`                                        | Global and critical-file coverage floors, changed-line coverage against the base commit                                                                                                                                                                           | `quality/coverage-policy.json`                                             | Raise a floor or add a critical file; a threshold cannot be lowered, a baseline removed, or a diff ignore pattern added                                                                               |
| `mutation-policy.ts` · `npm run test:mutation:policy[:pr]`                                 | The reviewed Stryker outcome: exact scope, total, no-coverage, error and ignored counts; the score within `mutationScoreDriftMutants`; timeouts under a ceiling                                                                                                   | `quality/mutation-policy.json`, `quality/mutation-policy-pr.json`          | Record the numbers of a fresh run by hand; the procedure is in [docs/testing.md](docs/testing.md). An improvement outside the drift band fails too until recorded; fewer timeouts only print a notice |
| `architecture-rules.ts` · `npm run test:architecture`                                      | Layer deny-lists, the server/browser boundary, Node builtins in browser code, runtime cycles                                                                                                                                                                      | The deny-list table in the script (ADR 0012)                               | Edit the table with the reason; type-only imports are exempt                                                                                                                                          |
| `workflow-contracts.ts` · `npm run test:architecture`                                      | Each workflow's required steps, order, conditions, permissions, matrices; actions pinned to a commit SHA; no checkout keeps its credentials except in the two release jobs that push                                                                              | `scripts/workflow-expectations*.ts`                                        | Mirror the workflow change in the expectations file in the same commit                                                                                                                                |
| `check-bundle-size.ts` · `npm run test:bundle` (inside `npm run build`)                    | Raw, gzip and Brotli budgets per entry and for the inline script                                                                                                                                                                                                  | `scripts/bundle-budgets.ts`, `ENTRY_BUDGETS` in `scripts/entry-budgets.ts` | Raise a budget in the commit that spends it, with the reason in the ledger comment; a drop above 2 % prints a notice to tighten it                                                                    |
| `check-tree-shaking.ts` · `npm run test:treeshake` (inside `npm run build`)                | Gzip budgets for one-symbol consumers bundled with Vite through `node_modules`, so `exports` and `sideEffects` decide what ships                                                                                                                                  | `TREE_SHAKING_FIXTURES` in the script                                      | Raise a budget in the commit that spends it, with the reason in the comment above the table; a drop above 2 % prints a notice to tighten it                                                           |
| `docs-contracts.ts` · `npm run test:docs`                                                  | Entries, diagnostic codes, `lp-` classes and `data-payload-` attributes named in README and `docs/` exist in `src/`                                                                                                                                               | The source itself                                                          | Fix the prose or the source; there is no exception list                                                                                                                                               |
| `diagnostic-table.ts` · `npm run diagnostics:check`                                        | The code table in `docs/troubleshooting.md` matches `src/runtime/core/diagnostic-codes.ts`, and every code has a "what to do" entry                                                                                                                               | `REMEDIES` in the script                                                   | Add the remedy with the code, then `npx tsx scripts/diagnostic-table.ts --write`                                                                                                                      |
| `compat-table.ts` · `npm run compat:check`                                                 | The README compatibility table matches the fixture lockfiles and the CI matrices, and every locked package accepts the Node of each job that installs its fixture                                                                                                 | `quality/compat-matrix.json`                                               | Edit the matrix with the lockfile or workflow change, then `npm run compat:write`                                                                                                                     |
| `release-gate.ts` · Release workflow                                                       | Only a completed, successful CI push run on `main`, `release/1.x` or `release/2.x` of this repository is published; only `main` gets a Version PR; a publish from `main` also needs every job of the security suite (`security-suite.ts`) to have ended `success` | None; the verdict is computed from Git, npm and GitHub state               | `workflow_dispatch` with the CI `run_id` re-enters a certified run; a tag on another commit is an error, not repaired                                                                                 |
| `api-contracts.ts` · `npm run test:package`                                                | One API Extractor report per entry and the exact `ae-forgotten-export` count                                                                                                                                                                                      | `etc/api/*.api.md`, `FORGOTTEN_EXPORT_BASELINE` in the script              | `npm run api:update`, review the diff, change the constant with a comment on what moved; include a changeset                                                                                          |
| `check-fixture-freshness.ts` · `npm run check:fixtures`                                    | The copy-installed fixtures carry the build in `dist/`                                                                                                                                                                                                            | None; `dist/index.js` is hashed against each installed copy                | `rm -rf examples/<name>/node_modules/payload-live-preview && npm install --prefix examples/<name>`                                                                                                    |
| `check-trusted-core.ts` · `npm run test:architecture`                                      | The trusted core's line count and its imports from outside itself, at the measured numbers                                                                                                                                                                        | `quality/trusted-core.json`                                                | Raise the line limit or add the import with the reason in the same file; `docs/audit.md` explains what the core is                                                                                    |
| `check-complexity.ts` · `npm run test:architecture`                                        | The size of the public surface: exported names per API report, entry subpaths, adapter and inline options, diagnostic codes, source modules; a report without a budget or a budget without a report fails                                                         | `quality/complexity-budget.json`                                           | Raise the limit and write why next to it; a total more than 2 % under its limit prints a notice to lower it                                                                                           |
| `compare-scope.ts --check` · `npm run test:architecture`                                   | The code-line count of the scope compared with `@payloadcms/live-preview`, the number the comparison quotes                                                                                                                                                       | `REVIEWED_SCOPE_LINES` in the script                                       | Move the constant with the count, in either direction, and say why in the commit                                                                                                                      |
| `architecture-rules.ts` + `sink-rules.ts` · `npm run test:architecture`                    | Which modules may hold a capability (message listener, fetch, credentials, Trusted Types policy, HTML sink), and each sink site's justification                                                                                                                   | `quality/trusted-core.json` (modules), `scripts/sink-inventory.ts` (sites) | List the module or site with the justification that applies; three capabilities cannot be held outside the core at all                                                                                |
| `mutation-policy.ts` · `npm run test:mutation:policy:core`                                 | The Stryker outcome on the trusted core alone, on every push to `main` and by hand with `STRYKER_SCOPE=core`: exact, with no score drift band, and timeouts under a ceiling                                                                                       | `quality/mutation-policy-core.json`                                        | Record the numbers of a fresh run; a survivor is a missing test or a line that does not belong in the core                                                                                            |
| `check-interaction-budgets.ts` · `npm run test:interaction` (inside `npm run build`)       | Merge requests per 18-keystroke burst and the p95 from a keystroke to the page, per scenario, in jsdom against an echoing merge endpoint                                                                                                                          | `scripts/interaction-budgets.ts`                                           | Move the number in the commit that moves it, in either direction: an improvement nobody records fails as loudly as a regression                                                                       |
| `check-protocol-semantics.ts` · `npm run test:protocol-semantics` (inside `npm run build`) | What each recorded wire corpus _means_ when replayed through the runtime — a session that crossed a save, what a relationship event names — not what it looks like                                                                                                | `tests/fixtures/protocol-model.ts`                                         | Add or change the row for the field, with its holder; a known defect is an exception in the model that names the task removing it                                                                     |
| `check-upstream-findings.ts` · `npm run test:upstream-findings`                            | The behaviours `docs/react.md` measures the official hook against still reproduce on the _published_ `@payloadcms/live-preview`; needs the registry, so it runs in `protocol-watch.yml`, not in `check` or `build`                                                | `docs/react.md` and `tests/unit/adapters/payload-hook-comparison.test.ts`  | When the published package changes behaviour, change the comparison and the page in the same commit, naming the version that changed it                                                               |

## Workflow contracts

Every file under `.github/workflows/` is held to `scripts/workflow-expectations.ts`,
`workflow-expectations-ci.ts` and `workflow-expectations-shared.ts`: a required
step exists exactly once with its exact `run` or `uses`, carries no condition,
uses no shell operator unless whitelisted, and every action is pinned to a full
commit SHA. Any edit to a workflow is mirrored in those files in the same commit,
or `npm run test:architecture` fails. The `build` job in `ci.yml` calls the
reusable `build.yml`, so the check it reports is named `Build / Build` — the
exact string the branch protection on `main` requires. Renaming either job
leaves every pull request blocked with all checks green until the protection
follows.

## Dependency policy

The repository pins its maintainer package manager through `packageManager`,
and CI installs that exact npm release before a clean install.
`strict-allow-scripts=true` in `.npmrc` makes an unreviewed dependency install
script a hard failure; the allow-list permits only the pinned `esbuild` binary
installer, and the optional `fsevents` install scripts are explicitly denied
because the supported CI platforms do not need them.

`npm run audit:gate` runs `npm audit --audit-level=high` against the exception
register `quality/audit-exceptions.json`. Every high or critical advisory needs
a non-expired exception for its exact advisory id, with a reachability
analysis and an expiry date; an expired or unused exception fails the gate
too, so the register cannot rot. The register is the only place an exception
and its date live — this page states the policy, not the current list. A
narrow `tsup` override keeps its private build-time `esbuild` copy on the
reviewed patched version until `tsup`'s own range includes it. These are
maintainer-tooling controls: the published package has no mandatory runtime
dependency, so root development advisories are not consumer runtime
advisories.

The published manifest is install-script-free: it exposes no `preinstall`,
`install`, `postinstall` or `prepare` hook. CI builds the single-source runtime
explicitly, then installs the exact tarball without `--ignore-scripts` under
`strict-allow-scripts=true` and independently rejects any forbidden lifecycle
key in the installed packed manifest. Package consumers are created outside
the repository tree: runtime exports are tested without optional peers, and a
separate codegen consumer explicitly installs the reviewed `ts-morph` peer, so
maintainer `node_modules` cannot hide an undeclared package dependency.

Each real-app fixture has the same strict policy and approves only the exact
registry binary installers present in that fixture's lockfile. CI builds the
root package first and the `file:../..` fixtures consume that reviewed `dist`
copy; the package itself has no install hook to approve. The private
real-Payload fixture is maintainer E2E only, binds its servers to localhost,
and ships nothing in the published tarball; do not force an unsupported
transitive override through Payload's database tooling merely to make an
audit count zero.

## Changesets

Releases are managed with [changesets](https://github.com/changesets/changesets). Every PR that changes published behavior must include one:

```sh
npx changeset
```

Pick the appropriate bump (patch for fixes, minor for features) and write a short, user-facing summary. Docs-only or internal-only changes do not need a changeset.

## Release

Nothing is published from a laptop. From a merge to npm:

1. A push to `main` runs CI. Its Build job builds once, verifies the archive
   with `npm run test:package`, and stores the tgz with its manifest as the
   artifact `release-candidate-<sha>`.
2. A successful CI push run triggers the Release workflow (`workflow_run`).
   `scripts/release-gate.ts` reads the tested commit and decides: the version
   in `package.json` is not on npm → publish; it is, and `.changeset/` holds
   changesets → Version PR; it is, with no changesets and no GitHub Release yet
   → publish, which skips the upload when npm holds the certified bytes and
   creates the missing tag and Release; the GitHub Release exists → nothing.
3. Version PR: `changesets/action` resets its branch to the tested commit and
   runs `npm run version:release`, which is `npm run version`, then
   `npm run compat:record`, then the byte counts. The second records the CI run
   that triggered the workflow as the result of the compatibility rows it ran
   (`quality/compat-results.json`, rows in `quality/compat-matrix.json` set to
   `passed`). The third builds the runtime and sets the byte counts in the docs
   that carry it (`scripts/docs-contracts.ts --set-runtime-sizes`): the runtime
   carries the version, so a version of another length moves them, and
   `npm run check` holds the docs to them. The action commits all of it through
   the GitHub API and opens or updates the PR titled `chore: release`. Review the CHANGELOG entry and merge
   it; that merge is the push that publishes.
4. Publish: the workflow downloads the exact CI artifact, reruns the package
   gate on it, publishes those bytes with provenance (`npm run release`),
   verifies the registry copy, pushes the `v<version>` tag, creates the GitHub
   Release from the CHANGELOG section (`scripts/github-release.ts`) and installs
   the published package from the registry (`npm run test:smoke`). A prerelease
   (`2.0.0-beta.0`) publishes under its label as dist-tag (`beta`), never `latest`;
   a stable version whose major is below the one `latest` serves publishes under
   `legacy-<major>` (2.x under `legacy-2`; 1.x stays on `legacy` and ends on 2026-12-31), and its GitHub
   Release is not marked Latest.
5. A run whose release was skipped — a newer push landed while its CI was
   still running — is re-entered by hand: `gh workflow run release.yml -f run_id=<CI run id>`.
6. A push whose CI run GitHub never starts certifies nothing. During an
   Actions incident a run can stay `queued` without a single job (seen on
   2026-12-07); GitHub then refuses both to cancel it and to re-run it, and the
   Release workflow has no run to act on. The next push to the branch gets a
   run of its own, and the Release workflow acts on that one once it has
   passed.

Bump versions only with `npm run version`. It runs `changeset version` and then
`scripts/sync-lockfile-metadata.ts`, which copies the new name and version into
the root lockfile and the four `file:../..` fixture lockfiles. A manual
`npm version` leaves those behind, and `npm run test:package` then fails with
`package-lock.json … must match …` until `npm run version` has run. The
pipeline as a whole is ADR [0013](docs/architecture/0013-release-pipeline.md).

## Code style

- Strict TypeScript; no `any` unless unavoidable and justified.
- ESLint and Prettier are enforced: `npm run lint`, `npm run format:check`
  (both part of `npm run check`).
- `npm run check`, `npm run build`, and `npm run test:package` must pass
  before release. The package test packs and installs the exact archive in
  isolated OS-temporary consumers under npm's strict install-script policy.
  Peer-free exports cannot inherit maintainer dependencies; codegen is tested
  separately with its declared peer. The gate rejects `preinstall`, `install`,
  `postinstall`, and `prepare` hooks and does not publish anything.

## Pull requests

- Keep PRs focused; one logical change per PR.
- Behavior changes require tests (unit tests at minimum; e2e if the change affects iframe/postMessage behavior).
- Security-sensitive changes (anything under `src/runtime/security`, origin detection, or message validation) must include tests in `tests/unit/security`.
- Update docs under `docs/` and the README when public API or behavior changes.
- A new public export or option needs an ADR under `docs/architecture/` (or a dated addendum to the record it extends) and a stability class in the package-entries table of `docs/options.md`; an experimental one carries `@beta` on its declaration, which the API reports show. Removals and default changes are 3.0 work and go into the ADR 0007 ledger.
- Include a changeset when behavior changes (see above).

If you are unsure whether an idea fits, open an issue or a discussion before writing code.
