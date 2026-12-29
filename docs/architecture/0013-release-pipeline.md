# ADR 0013 — Release pipeline

**Status:** Accepted • **Date:** 2026-09-04

## Context

A release used to be whatever `npm publish` packed on the machine that ran it.
That machine's Node, npm, clock and working tree shaped the archive, and
nothing tied the published bytes to a CI verdict. The pipeline below existed
in workflow comments and script headers before this record; this is the record.

## Decision

### 1. CI certifies one artifact; the release publishes that artifact

The Build job (`build.yml`) builds once with `SOURCE_DATE_EPOCH` derived from
the tested commit, runs `npm run test:package -- --artifact-dir release-artifact
--source-commit <sha>`, and uploads the tgz with `package-artifact.json` as
`release-candidate-<sha>`. The manifest binds package identity, commit, source
epoch, Node and npm versions, SHA-1/256/512 integrity, sizes and the complete
path/size/mode inventory. The release never packs a checkout: it downloads
exactly that artifact by run id and name, reruns the package gate with
`--tarball`, and hands the same bytes to `npm publish --ignore-scripts
--provenance` (`scripts/publish-artifact.ts`).

### 2. The gate decides; the workflow only carries the decision

`scripts/release-gate.ts` runs after every completed CI run and on
`workflow_dispatch` with a `run_id`. It accepts only a completed, successful CI
`push` run of this repository on a release branch — `main`, `release/1.x` or `release/2.x`,
listed once as `RELEASE_BRANCHES` — whose head is an ancestor of that branch on
`origin`, reads `package.json` at that commit, and asks the registry:

- the version is not on npm → **publish**;
- it is, and `.changeset/` holds changesets → **Version PR**
  (`changesets/action` runs `npm run version`, title `chore: release`);
- it is, no changesets, no GitHub Release yet → **publish**, which reconciles (§3);
- the GitHub Release exists → nothing; a tag on another commit → an error.

The Version PR job additionally requires the tested commit to still be the tip
of `main`, because `changesets/action` branches from `github.sha`. Under
`workflow_run` that is always the tip of `main`, and a step cannot change it:
the runner writes `GITHUB_SHA` from the `github` context over any step `env`.
A maintenance branch therefore gets no Version PR — with changesets there and
its version already on npm, the gate fails and names the hand step (§7–8). The gate can certify an ancestor, but publishing also requires the actual
event and workflow source snapshots to match that certified commit. Source
routing requires the branch head to match too; a newer push requires a new
certification instead of publishing through another snapshot.

### 3. Publish is byte-identical and reconciles rather than repeats

Before publishing, the script reads `dist.integrity` from the registry. Missing
→ publish. Present with the certified integrity → **reconcile**: skip the
publish and continue with verification, tag and release, so a rerun after a
failure between publish and tag finishes the release instead of stopping on
"already published". Present with a different integrity → fail closed; the
registry holds bytes nobody certified. After a publish the script waits for the
registry to serve the version, downloads the served tgz and compares its
digests and inventory with the CI manifest. Only then is the `v<version>` tag
created; `scripts/github-release.ts` pushes it and creates the GitHub Release
from the CHANGELOG section, reconciling in the same way — a tag or release
already on the tested commit is accepted, one on another commit is an error.

### 4. The dist-tag follows the version and the registry's `latest`

npm moves a dist-tag to whatever is published under it, so the tag decides what
`npm install payload-live-preview` resolves. `distTagForVersion()` in
`scripts/release-version.ts` takes the version and the version the registry
serves as `latest`:

- `X.Y.Z-<label>.<n>`, the shape Changesets pre mode produces → `<label>`, so
  `2.0.0-beta.0` lands on `beta` and installs keep resolving the stable release;
- a stable version whose major is below the major of `latest` →
  `legacy-<major>`, so a 2.x fix published after 3.0.0 cannot take `latest`
  back, and each older major keeps a tag of its own (§7, §16);
- a stable version below `latest` in the same major → refused, it would move
  `latest` backwards;
- any other stable version → `latest`, and so does the first publish of a
  package that has no `latest` yet.

A version of any other shape is refused. `latest` is read once, before anything
is published (`registryLatestFrom()`), and not retried: it is not the
read-after-write delay the wait in §3 exists for, npm retries transient network
failures itself, and a run that stops there has changed nothing. The publisher
hands its tag to the next step as the `dist_tag` output; `scripts/github-release.ts`
marks the GitHub Release prerelease when the version carries a hyphen and passes
`--latest=false` whenever the tag is not `latest`, so GitHub's Latest label
follows npm's.

### 5. Versions are bumped by the script, never by hand

`npm run version` runs `changeset version` and then
`scripts/sync-lockfile-metadata.ts`, which copies the new name and version into
the root lockfile and the four `file:../..` fixture lockfiles. The package gate
rejects a lockfile whose identity lags `package.json`, so a manual `npm version`
cannot reach npm.

Added 2026-11-28: the Version PR's command, `npm run version:release`, also sets
the byte counts in the docs that carry the runtime artifact
(`scripts/docs-contracts.ts --set-runtime-sizes`, after `npm run build:runtime`).
The artifact carries the version. The Version PR for `3.0.0-rc.0`, five
characters longer than `2.5.0`, failed the docs contract in five places by five
bytes each and was corrected by hand; `3.0.0` moves the same five back.

### 6. The first release candidate freezes the scope (added 2026-09-11)

From the first `v2.0.0-rc.*` tag until `2.0.0` is on npm, the branch takes
fixes and nothing else:

- Changesets are `patch`. A `minor` or `major` changeset is scope, and scope
  waits for the next minor.
- No new option. `PreviewAdapterOptions` and `InlineScriptConfig` keep their
  member counts, and with the second so does `INLINE_CONFIG_KEYS`: every wire
  key is a member of that interface (`satisfies` holds it), so a new slot cannot
  appear without a new member.
- No new public declaration, entry subpath, diagnostic code or source module.
  A fix that lowers one of these numbers is still welcome.

The rule is mechanical where it can be. `quality/complexity-budget.json` takes
`"frozen": { "since": "<tag>", "why": "…" }` in the commit that tags the first
candidate; `npx tsx scripts/check-complexity.ts --freeze` writes the limits of
that moment to `quality/complexity-budget.frozen.json`, committed beside it.
From then on `npm run check` fails on any limit above its frozen value and on
any metric the snapshot never saw, whatever the reason written next to the
number. The reference is a committed file rather than `git show <tag>:…`
because CI checks out one commit without tags, and a branch that raised a limit
would otherwise compare the raise with itself at `HEAD`. The freeze is lifted in
the commit that opens the next minor: remove `frozen` and the snapshot together.

What stays a reading rule: the changeset type — review reads `.changeset/*.md`
— and the start of the freeze itself, which is the same decision as tagging the
first candidate. That decision was taken on 2026-09-11 (#70, `509742c`): the
first candidate is `v2.0.0-rc.1`, not rc.0, because Changesets carries the
beta's number on when the pre tag changes. `frozen` has named that tag since,
`quality/complexity-budget.frozen.json` is committed beside the budget, and the
gate is held by eight unit cases
(`tests/unit/quality/complexity-budget.test.ts`).

2026-09-14 (2.0.1): the freeze ended when `2.0.0` reached npm, not with the
next minor as the paragraph above says (#92). `frozen` is gone from
`quality/complexity-budget.json` and `quality/complexity-budget.frozen.json` is
deleted, so `npm run check` compares limits with the budget alone again. The
mechanism stays: `--freeze` and the comparison remain in
`scripts/check-complexity.ts`, and seven unit cases hold them against a freeze
the tests set themselves.

2026-12-15 (3.1): the freeze of the 3.0 line, set at `v3.0.0-rc.7` (#328), ends
the same way. `3.0.0` reached npm on 2026-12-08, and the first change of 3.1
removes `frozen` and the snapshot together; the test case that read the snapshot
goes with it.

### 7. 1.x security fixes: the way (added 2026-09-11)

`SECURITY.md` promises 1.x security fixes until 2026-12-04 or 90 days after
2.0.0 is published, whichever is later. The date was written on 2026-09-05,
exactly 90 days before it, when 2.0.0 looked days away; the second half keeps
the window from shrinking with every day the release slips.

2026-12-04: the end is 2026-12-31, for security fixes too. 1.8.3 is the last
planned 1.x release. What this section says about `release/1.x` holds until
that day.

Measured on 2026-09-11, before the work below, a 1.x fix could not ship:

- There is no `release/1.x` branch. The last 1.x release is `v1.8.1`
  (`c23d5de`), which carries no `.changeset/pre.json` and `baseBranch: main`.
- CI runs on `main` only (`ci.yml`, here and at `v1.8.1`), and the release
  accepts `main` only, three times: the `gate` job's `head_branch == 'main'`,
  `certifiedRunFrom()` in `scripts/release-gate.ts`, and its ancestry check
  against `origin/main`. `workflow_run` runs the workflow file of the default
  branch, so a `release.yml` on another branch is never the one that runs; and
  the Version PR job compares the tested commit with `github.sha`, which under
  `workflow_run` is the tip of `main` and never a 1.x commit.
- The dist-tag follows the version alone (§4), so a stable `1.8.2` goes to
  `latest`, and npm moves `latest` to whatever was published last. After
  2.0.0, `npm install payload-live-preview` would resolve 1.x again. The tree
  at `v1.8.1` passes `--tag latest` literally.
- The publish job calls two things the `v1.8.1` tree does not have:
  `scripts/github-release.ts` and `npm run test:smoke`. The artifact half
  fits — that CI uploads `release-candidate-<sha>` and its package gate takes
  a tarball.
- `scripts/github-release.ts` does not pass `--latest=false`, so whether a
  1.8.2 Release takes GitHub's Latest label from 2.0.0 is left to GitHub.

The way:

1. The fix lands on `main` first, with its regression test. 1.x gets a
   backport, never a fix 2.x lacks.
2. `release/1.x` was cut once from `v1.8.1` and is protected like `main`, with
   the check names its own `ci.yml` produces — `Build`, where `main` requires
   `Build / Build`.
3. On that branch Changesets stay in normal mode — there is no pre mode to
   exit — with `baseBranch: "release/1.x"`. A backport is
   `git cherry-pick -x <sha>` plus a `patch` changeset (a `minor` where the fix
   adds a contract), and `npm run version` in the same pull request: the Version PR exists on `main` only (§2), so on
   `release/1.x` the release commit is made by hand. A changeset merged there
   without it makes the Release run fail with that instruction.
4. A 1.x version is published under the dist-tag `legacy` (§4). `1.x` is not
   possible: npm refuses a dist-tag that parses as a semver range (npm 12.0.2,
   `dist-tag` and `publish --tag`). Before 2.0.0 a 1.8.2 still lands on
   `latest`, after it on `legacy`. If a 1.x release ever reaches `latest`, the
   repair is `npm dist-tag add payload-live-preview@<2.x version> latest`.
   `release/1.x` keeps this rule in its own copy of `release-version.ts`;
   `main` gives an older major `legacy-<major>`, and `release/2.x` does once its
   own pull request for the rule (#362) is merged (§16).

Done on 2026-09-11, the list this section named as missing:

- `ci.yml` on `release/1.x` runs for its pushes and pull requests, the
  release-critical gates included, and the branch's own package gate accepts
  that (`2c5b746` on `release/1.x`).
- `release.yml` and `scripts/release-gate.ts` on `main` accept `release/1.x`
  beside `main`: `RELEASE_BRANCHES` is the one list, `certifiedRunFrom()` checks
  membership, ancestry is proven against the run's own branch, and the workflow
  contract derives the gate condition from the list (`dfdddbb`). The Version PR
  condition keeps `github.sha`: `changesets/action` resets its version branch to
  that commit, so it is the one tip a Version PR can be correct for; for
  `release/1.x` the gate names the hand step instead.
- `distTagForVersion()` takes the registry's `latest` and returns `legacy` by
  the rule in §4, and `scripts/github-release.ts` passes `--latest=false`
  whenever the dist-tag is not `latest` (`296ad46`).
- The branch carries the tooling the publish job calls, in one commit (`2c5b746`):
  `publish-artifact.ts` and `release-version.ts` as on `main`,
  `github-release.ts` with its two runner types declared locally, and
  `post-publish-smoke.ts` with the 1.8.1 export map and `test:smoke`. Run against
  the published `1.8.1`, `npm run test:smoke` passed.
- Found on the way: npm 12 prints a single-field `npm view --json` as a
  one-element array, so the post-publish integrity check refused a correct
  answer; both shapes are read now (`69c9b1a`).
- The audit gates the 1.8.1 tree failed are cleared on the branch (`6ae2a31`,
  #72): `npm audit fix` took every advisory inside the declared ranges,
  lockfiles only and no manifest change — the root tree (`js-yaml`,
  `fast-uri`) and the astro, nextjs, nuxt and payload-backend fixtures
  (`astro`, `next`, `sharp`, `svgo`). Every high and critical audit is 0
  there, so a pull request into `release/1.x` can merge again.

Open:

- No backport has been made, and the fix that looked like the first candidate
  is not one: the replay race from #64 does not exist on 1.x. `v1.8.1` carries
  no `src/runtime/security/preview-token.ts` and no `PreviewTokenReplayChecks` — the
  token layer arrived with 2.0 (`14e967d`, #57) — so a backport would open the
  gap rather than close it. The way stays unused until a 1.x security fix is
  found.
- A re-entry by `workflow_dispatch` runs on main's ref, so a 1.x run re-entered
  that way shares main's concurrency group and queues with it.

### 8. 2.x fixes alongside the next release (added 2026-10-03, the branch renamed 2026-11-25)

`main` carries the changesets for the next release, so a fix for the published
line needs a branch of its own, cut from the last published tag. The branch
takes the fix and its regression test without the pending work on `main`.

From 2026-10-03 that branch was `release/2.0`, while `main` prepared 2.1.0.
With 2.5.0 published `main` prepares 3.0, and `release/2.x` takes its place.
`release/2.0` left the list on the same day: by the rule in §4 it could no
longer publish, because every version it could carry is below `latest` in the
same major.

CI accepts pushes and pull requests for that exact branch. A push runs the
same release-critical gates as `main`, including the five-minute browser soak
and, for the commit that is published, the complete mutation scope (§13). The release gate proves ancestry against
`origin/release/2.x`; the publish job consumes that run's certified archive.
The default branch must carry the updated release workflow before a maintenance
run can release, because `workflow_run` reads that workflow from the default
branch.

Changesets on the maintenance branch use `baseBranch: "release/2.x"`. Run
`npm run version` in the maintenance pull request, as for 1.x (§7); automatic
Version PRs remain on `main` only. The dist-tag rule in §4 is unchanged: a 2.x
fix takes `latest` as long as no stable 3.0.0 is published, and `legacy` after
that. (With the rule of §16 on `release/2.x`, #362, it takes `legacy-2`.)

### 9. Nightly policy scope correction (2026-10-03)

The official [Main CI report](https://github.com/relative23/payload-live-preview/actions/runs/35471423974)
and [Deep Quality report](https://github.com/relative23/payload-live-preview/actions/runs/37108394350)
for `9f66fbf` both contain 64 mutated files; the policy named 63. Both reports'
embedded sources match that commit byte for byte. The missing policy entry is
`src/runtime/core/session/lifetime-scope.ts`, which the actual nightly configuration already
includes.

The policy now names that file and lowers the no-coverage maximum from 75 to
the measured 71. The total of 7,333 mutants, the 84.69% score minimum, the
45-mutant drift band and every other limit stay unchanged. This corrects the
policy for the existing reports; the separate property-exploration failure
remains open.

### 10. Project-scoped audit exceptions (2026-10-03)

CI audits development dependencies in the root package and all ten examples.
At the 2026-10-03 review, updates within the maintained dependency ranges left
seven project/advisory combinations without a patched release in their current
major track:
[braces 3](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm) in the root and Nuxt,
[node-forge 1](https://github.com/advisories/GHSA-86w9-cpqp-85rv) in Nuxt, and
[http-cache-semantics 4](https://github.com/advisories/GHSA-ch52-4w7c-c8xp) in four
Astro examples. Their temporary exceptions expire at the end of 2026-10-10 UTC.

Each exception names one project, advisory, leaf version and integrity. It also
binds the affected dependency graph, including parent fix suggestions, and a
reviewed source/configuration/caller descriptor. Empty descriptors, new findings,
changed pins and unused exceptions fail. Every invocation validates all register
entries and dates, then uses only the selected project's exceptions. Audit or
registry errors cannot supply a clean result; both subprocesses have finite
SIGKILL time limits. A fresh official registry query requires another review as
soon as a newer stable version appears in the exception's major track.

The reviewed contexts are Changesets' single-package discovery, the Nuxt
example's HTTP build/development setup, and Astro image-build callers in examples
that use plain image tags. The descriptors bind those contexts to the measured
sources and caller identities. These Main profiles need a separate reachability
review and fresh pins before use on another source branch. Package version and
Changesets base-branch metadata are omitted from the security projections so a
version-only change keeps an otherwise valid binding.

The 2.1 integration was reviewed again on 2026-10-04 against its actual graph,
configuration and SRI-verified caller archives selected by its lockfiles, with
installed root caller bytes checked separately. Three active exceptions remain:
braces in
the root and Nuxt, and node-forge in Nuxt. Their exact pins and 2026-10-10 expiry
remain in force. Nuxt's production TLS front door uses Node HTTPS before the
Nitro HTTP server; its reviewed launchers do not invoke Listhen's forge-based
development certificate generation.

The four Astro examples now resolve http-cache-semantics 4.3.0, outside the
advisory's reported affected range. Their fresh audits contain no findings, so
the old 4.2.0 exceptions were removed. This does not establish that 4.3.0 fixes
the reported cache behavior: a controlled shared-cache probe still returned a
stored Set-Cookie response to an anonymous request with `max-stale`, despite
zero freshness lifetime.

The SRI-verified Astro 7.2.9 and 7.3.2 image callers selected by the example
lockfiles were checked separately. They
store image bytes, expiry, ETag and Last-Modified, and use conditional request
headers; the exercised path neither returns stored response headers nor calls
the request-cache reuse methods implicated by that probe. This evidence applies
to those pinned callers and reviewed example sources. It is not a general
reachability result for other Astro applications or http-cache-semantics users.

On 2026-10-26 the four Astro examples moved to Astro 7.4.2, and their caller
pins with them. Its remote image cache, `dist/assets/build/remote.js`, is the
same code as in 7.3.2 once formatting and export style are normalised, and it
still asks http-cache-semantics only for `storable()` and `timeToLive()`. Its
caller, `dist/assets/build/generate.js`, changed how it loads the image
service, records referenced images and copies cached files, not how it stores
or revalidates a cached remote image. The check above therefore carries over
to the 7.4.2 callers, with the same limits.

An exposure descriptor can therefore remain mandatory on a project with no
current audit exceptions. The register accepts a validated descriptor/digest
pair for such a clean project, or no descriptor at all. An active exception
always requires the descriptor. Empty descriptors, missing files, changed
sources or callers, and digest mismatches still fail, including when the audit
reports zero findings. The four clean Astro profiles retain those bindings for
the known latent cache behavior.

GitHub withdrew the braces advisory on 2026-10-23. From then on the audit gate
refused both braces exceptions as matching no current advisory, and they were
removed. The node-forge exception in Nuxt is the only active one. The root keeps
its reviewed descriptor and digest as a clean project.

node-forge 1.4.1 was published on 2026-10-27, outside the advisory's affected
range (<= 1.4.0), and its changelog lists the fix for this advisory. The Nuxt
example's lockfile moved to it within Listhen's `^1.4.0` range. Its audit then
reported no high or critical finding, the gate refused the exception as unused,
and the exception was removed. The register has no active exception now. The
Nuxt example keeps its reviewed descriptor and digest as a clean project.

### 11. Publish runs from the certified workflow source (2026-10-04)

Changing `GITHUB_SHA` and `GITHUB_REF` for the npm process changes the claimed
source material, but it does not change GitHub's signed workflow identity.
The maintenance publish rejected that mismatch with npm E422. A checkout or
process-variable override cannot repair it.

The publish job and its Bash command now require both the event source
(`github.sha/ref`, `GITHUB_SHA/REF`) and the actual workflow source
(`github.workflow_sha/ref`, `GITHUB_WORKFLOW_SHA/REF`) to name the certified
commit and branch. The workflow reference must also name this repository's
`release.yml`. The job condition checks this before granting its OIDC publisher
permission; the shell checks it again without overriding runner values.

A `workflow_run` with another source snapshot routes the certified run to its
source branch. The router has only Actions write and Contents read permissions.
It validates the certified branch, SHA and run ID, then reads the official
branch head and requires exact equality. It also compares the official
`release.yml` blob at the actual router workflow SHA with the blob at the
certified commit. A missing, malformed or different receiver workflow is refused.

The router dispatches once and exits. It does not wait: the receiver shares the
branch's concurrency key and can start only after the router finishes. The
dispatched receiver certifies that CI run again and checks its own event and
workflow source identities. Drift fails before publication and never triggers
another dispatch. Archive, package, registry, tag and release gates still use
the same certified run and artifact.

Source branches need this exact guarded workflow backported and a new CI
certification before automatic routing can use them. A main change cannot
retrofit an older certified workflow. A changed branch head is refused rather
than silently substituted. Local recording-shell regressions cover these
conditions; they do not claim a completed automatic GitHub routing run.

### 12. 3.0 is prepared in pre mode (2026-11-25)

`main` carries the changesets for 3.0, and the first of them is a `major`.
Without pre mode the Version PR on `main` would propose `3.0.0`, and merging it
as every Version PR before it was merged would publish the major. So
`.changeset/pre.json` (`npx changeset pre enter rc`) is committed together with
that first changeset. The Version PR now proposes `3.0.0-rc.N`; a merge
publishes it under the dist-tag `rc` and leaves `latest` on 2.x (§4), and the
changesets stay in place for the next candidate, which is why the gate
publishes an unpublished version before it looks at them (§2). `3.0.0` itself
needs `npx changeset pre exit` in a pull request of its own.

Fixes for 2.x come from `release/2.x` in the meantime (§8). That branch can
release only while its `release.yml` is the one on `main` (§11), so a change to
that file on `main` is backported before the next 2.x release.

### 13. The complete mutation scope runs at night and for the commit that is published (2026-11-26)

Through 2.5.0 every push to `main` mutated the complete scope, six shards
beside the trusted core. On 2026-11-25 the shards took 623 runner minutes on
`8afde63` and 507 on the 3.0 line once Payload 2 had left it, the trusted core
106 and 90. Three such runs and a pull request run waited on each other for
hours that day.

What the shards hold is the score of the scope a release is cut from. They now
run

- every night, in Deep Quality, on the tip of `main`;
- on a push to a release branch when the version in `package.json` is not on
  npm, which by §2 is the commit the gate publishes.

Every other push runs the trusted core, the leak gate and the soak as before.

`scripts/mutation-plan.ts` decides, in a job of its own in `critical-gates.yml`.
It asks the registry the gate's question (`npm view <name>@<version> version`,
read by the gate's own function) and leaves the shards out for one answer
alone: the registry serves exactly this version. A 404, any other answer and a
registry that cannot be asked all run them. The shard job runs unless the plan
said `false`, so an answer lost between the two jobs runs them too, and a plan
that failed fails the run.

The gate itself needs no new rule. It accepts only a successful CI push run
(§2), and a commit whose version is not on npm cannot get one without the
shards and their baseline. The other publish of §2, the reconciliation of a
version that is on npm already (§3), puts no new bytes on the registry.

What this gives up: a merged change that moves the mutation numbers is found
by the next night's run, or by the release commit at the latest, no longer by
its own push. A change to a file in the scope is therefore measured before the
merge, with Deep Quality run on its branch, and brings the new baseline along
(docs/testing.md). The schedule runs on `main` alone; a maintenance branch gets
the shards with its release commit.

### 14. The trusted core is mutated with the complete scope, and for a push that changes it (2026-11-27)

§13 left the trusted core on every push. Measured on the 120 push runs of
`main` from 2026-10-17 to 2026-11-27 (the API listed the jobs of 107): the job
ended 106 times, 104 of them green, once cancelled, and once red after 72
minutes because the hosted runner lost its connection. It never reported a
mutant. It took 111 minutes at the median and 144 at most, against a cap of
150, and 10 861 runner minutes in all; the longest other job of those runs
took 6 minutes at the median. Nine of the 119 pushes changed a module of the
core, the list that names them, its policy or Stryker's setup.

The trusted core now runs

- whenever the six shards do: every night, and on a push whose version is not
  on npm (§13);
- on a push that changes one of the modules `quality/trusted-core.json` names,
  that file, `quality/mutation-policy-core.json`, `stryker.config.js` or
  `vitest.stryker.config.ts`.

`scripts/mutation-plan.ts` reads the pushed range from the commit the push
started at (`github.event.before`) and fetches that commit when the checkout
does not hold it. A range it cannot read counts as one that changes the core,
and the job runs unless the plan said `false`, as the shards do.

The gate needs no new rule here either: a commit whose version is not on npm
gets no successful push run without the trusted core.

What this gives up, and why the paths are not the whole answer: in the report
of `e31c483`, 1 373 of the core's 1 393 mutants are killed, by tests in 71
files, and 189 of them by tests of other modules (the React hook, the document
session, the runtime's lifecycle), which reach the core through code outside
it. A change there can lose such a kill without touching a path above. It is
found by the next night's run, or by the release commit at the latest, no
longer within two hours of its push.

### 15. A publish from main reads the security suite by name (2026-11-28)

§13 and §14 said the gate needs no new rule: a commit whose version is not on
npm gets no successful push run without the mutation jobs. That holds while
the plan is right. A run ends `success` with a job skipped, and the gate read
the run's conclusion alone, so a plan that answered `false` for a version that
is not published, or a condition added to a job, would have let a publish
through without the proof. The push run of `1ac6ede` on `main` shows the shape:
it ended `success` with five jobs skipped, the trusted core and the mutation
baseline among them, rightly, since its version is on npm.

For a publish from `main` the gate now lists the jobs of the certified run and
refuses unless every job `scripts/security-suite.ts` names is there and ended
`success`. The suite is: the unit tests, which hold the negative cases for
tokens, sessions, messages, the sanitizer corpus and fragment scope; the
coverage job with the floors of the critical files; the audit of what the
examples install; the production hosts on the packed archive; the quickstarts
of the README rebuilt in fresh projects; the session strategy against a real
admin with a CSRF list; and the two mutation jobs of
§13 and §14. Skipped, cancelled and missing are the same to it, and a failure
to list the jobs refuses the publish.

The list is held to the workflows by a test: each entry's names have to be
the ones a run gives the job, every matrix value written out, and no entry may
name a job of `ci.yml` that carries a condition. A renamed job or a new matrix
value fails a pull request, not a publish.

A maintenance branch is not asked: its workflow has other jobs, and it keeps
the rule of the run's conclusion.

### 16. Each older major has a dist-tag of its own (2026-12-15)

Under §4 a stable version below the major of `latest` went to `legacy`. With
3.0.0 on `latest` (2026-12-08), a 2.x fix would have moved `legacy` from 1.8.2
to 2.x, and `npm install payload-live-preview@legacy` would have stopped
resolving the 1.x line, which gets security fixes until 2026-12-31.

`distTagForVersion()` on `main` now returns `legacy-<major>`: a 2.5.2
published while `latest` is 3.0.2 lands on `legacy-2`. A maintenance branch
publishes with its own copy of the function, so `release/2.x` takes the same
rule in a pull request of its own (#362); a 2.x version published from a
commit before it would still move `legacy`, and no 2.x release is cut until it
is merged. `legacy` stays on the 1.x line, which `release/1.x` publishes with
its own copy of the old rule. npm refuses a dist-tag that parses as a semver
range (`2.x`, `v2`); `legacy-2` does not parse as one. The GitHub Release of
such a version is not marked Latest, as before: `scripts/github-release.ts`
passes `--latest=false` for every dist-tag but `latest`.

### 17. Changesets 3 and changesets/action v2 (2026-12-15)

`main` versions with `@changesets/cli` 3.2. On a copy of `main` with one patch
changeset, `changeset version` of 3.2.0 and of 2.31.1 left the same tree: the
same `package.json`, the same CHANGELOG entry, the changeset deleted.

The publish job tags with `changeset git-tag`, the 3.x name; 3.2 still takes
`tag` as a deprecated alias. Like 2.x, it reports a tag that `git tag`
refused: with a lock file on the ref it printed the tag as created, exited 0
and left none. The publish script therefore still reads the tag back and
refuses when it does not name the certified commit.

The Version PR job runs changesets/action v2.2.0, pinned by commit, with the
inputs `version-script`, `commit-message` and `pr-title`. The token is the
input's default, the job's own; v2 refuses a `GITHUB_TOKEN` in the
environment that differs from it, and refuses a 2.x CLI. It still resets its
branch to `github.sha` before the version script, so the condition of §2
holds. It commits the Version PR through the GitHub API, a commit GitHub
signs, so the job's checkout keeps no credentials: only the publish job,
which pushes the release tag, does. The workflow contract admits no input
beyond the three, so a personal token or a push through the checkout's Git
is a change to the contract first.

A Version PR opened by v2 is first seen on the first release after this
change; the job log of that run is the proof that the API commit carries the
whole version change. `release/2.x` takes the same `release.yml` before its
next release, as §11 requires.

## Consequences

- What is on npm is what CI tested, provably: manifest and registry archive are
  compared on every release, and the publish job pins the exact npm the
  manifest names.
- A release stopped by infrastructure can be re-entered with
  `workflow_dispatch` and the certified CI run ID while its source branch
  still names that commit. The receiver verifies its actual snapshot again.
- Nothing is published from a laptop, so there is no publish token to leak
  from one; the workflow uses OIDC provenance.
- After a merge to `main`, the Version PR is the one manual step: review the
  CHANGELOG entry and merge it. `npm run test:smoke` then installs the
  published package from the registry; it cannot prevent a broken publish,
  only make it loud.
