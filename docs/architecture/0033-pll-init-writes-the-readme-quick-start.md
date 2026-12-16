# ADR 0033 — `pll init` writes the README's quick start

**Status:** Accepted • **Date:** 2026-12-15

## Context

A setup touches up to three places in the site's project: the framework's config or hooks, a module
the pages share, and a page that reads the draft. A fourth, the config plugin, goes into Payload's
config. The README's quick start has one fenced block per file, and each block opens with a comment
that names its file. The required check "Quickstart replay (README)" builds a fresh project from those
blocks and runs it against a mock admin (`tests/e2e/quickstart/`). A reader copies the same blocks by
hand: three files for Astro and for SvelteKit, two for Nuxt, one for Next.js and for plain HTML, and
the config plugin block.

## Decision

`pll init [--framework <name>] [--dry-run]` is a subcommand of the existing `pll` binary.

- The framework comes from the dependencies in `package.json`: `next` is Next.js, `@sveltejs/kit`
  SvelteKit, `nuxt` Nuxt, and `astro` is Astro rendered on request when a server adapter
  (`@astrojs/node`, `/vercel`, `/netlify`, `/cloudflare`) is there, and the static build when none is.
  Plain HTML has no package to find and is only ever named. No framework or more than one exits 1 and
  writes nothing.
- The blocks come from the `README.md` the package ships, through the extractor the replay uses
  (`src/tools/init/quickstart-blocks.ts`, moved from `scripts/`). What `pll init` writes is what the
  replay runs, and a change to the README changes both.
- A file the project lacks is written whole beside its path and then linked there: a write that fails
  halfway leaves nothing at the path, where a second run would take the part for the project's own
  file, and the link, as `wx` would, does not replace a file that appeared in the meantime. A file the project has is never changed: if it equals the block it counts as in
  place, otherwise the block is printed to merge by hand and the exit code is 3. A link at the path
  counts as the project's file, one that leads nowhere included, since the link onto it would fail. The same holds for a
  module of the same name under another extension (`.ts`, `.mts`, `.cts`, `.tsx`, `.js`, `.mjs`,
  `.cjs`, `.jsx`) or as a folder's index: a project with `astro.config.ts` gets the `astro.config.mjs`
  block printed, because Astro loads `.mjs` first and a second config would replace the project's own,
  and one with `server/utils/live-preview-auth/index.ts` gets no `server/utils/live-preview-auth.ts`,
  because Nuxt would resolve the config's extensionless reference to the new file and replace the
  site's own authorizer. A page of the site
  (under `src/pages/`, a SvelteKit `+page`, a Next.js `page`) is printed and never written, because
  the routes are the project's.
- A file that imports a package `package.json` does not name is printed, not written, with the
  package named, and the exit code is 3: the Astro block imports `@astrojs/node`, and a site on
  another adapter would get a config that does not load. Relative paths, Node's modules, SvelteKit's
  `$app` modules and this package itself are not counted. Without a `package.json` that reads as
  JSON, which `--framework` does not need, every other package counts as not named: the check that
  keeps such a config back cannot run, so the config is printed.
- A file that names another file of the quick start by its path (the Astro config's
  `authorizePreviewModule: './src/live-preview.ts'`, the Nuxt config's `./server/utils/live-preview-auth`)
  is written only when that file is in place: written now, already as the quick start has it, or the
  project's own at that very path. Otherwise it is printed with the file named, and the exit code is 3.
  The configs import that file's default and call it, so the project's own counts only where it exports
  a function as its default, written there (`export default function`, `export default async function`,
  an arrow, or one function alone in parentheses with nothing after them but a type-only `as` or
  `satisfies` of one named type, not called and not joined to a value by a comma or an operator, on
  that line or the next; type arguments before a call, as in `authorize<A, B>(request)`, and an
  object as a function's return type are read as TypeScript reads them, a comparison as no type
  argument); a file of named helpers would stop the next start, and the config is printed
  saying so. Such a file is written last, so a failed earlier write leaves no config that names a
  missing module, and the error of a failed write names the files written before it, one included
  whose draft beside it could not be removed once it was in place.
- The SvelteKit hook reads `PAYLOAD_URL` and `PUBLIC_PAYLOAD_ADMIN_ORIGIN` from `$app/env/private`, which
  exports what `src/env.ts` declares without `public: true`; `$app/env/public` exports the others. When
  the project keeps its own `src/env.ts`, the hook is written only if its
  `export const variables = defineEnvVars({...})`, the export SvelteKit reads, declares each name for
  the module the hook imports it from. A name in a comment, a call in a string and a brace or a comma in
  a regular expression declare nothing, and a
  declaration that cannot be read off the text (under another export, a spread, a name bound elsewhere,
  a `public` that is not `true` or `false`, an accessor or a method named `public` among them, an
  option's key with an escape in it, which may spell `public`) counts as missing. Otherwise the hook is printed with the
  missing names, exit 3, so the next build does not meet an import its declarations cannot satisfy.
- A file whose folder is, or lies below, a link that leads out of the project is printed and not
  written, with the folder named, exit 3: it would land in another checkout while the report named it
  as the project's. The write checks the folder again, so a link made after the plan stops it.
- A Next.js project that keeps its App Router in `src/app/` and has no `app/` gets the layout in
  `src/app/`: Next.js reads a root `app/` first, and one written beside `src/app/` would take over every
  route.
- The output ends with the config plugin block from "Configure Payload", whose `baseUrl` fallback is set
  to the framework's development origin (Astro 4321, SvelteKit 5173, Next.js and Nuxt 3000; plain HTML
  keeps the README's), and with the environment variables the files read (names ending in `_ORIGIN` or
  `_URL`).
- No network, no prompt, no install. The exit codes follow `pll migrate`: 0 when every file is in
  place, 1 for a usage error, a refused project or an I/O error, 3 when a person has to merge or
  install first.

## Consequences

- No template sits beside the README to drift from it. The package gate runs the packed binary in a
  fresh SvelteKit project and checks that it names the archive's version and writes the three files
  with their naming lines (`scripts/package-smoke-init.ts`); in the repository the README sits beside
  the module, and only the archive shows that the bundled binary finds it.
- The quick start's headings and naming comments are an interface: `tests/unit/quality/quickstart-blocks.test.ts`
  pins the files per framework, and the unit cases of `pll init` read the real README.
- `pll init` does not edit an existing config. Merging a block into an `astro.config.mjs` or a
  `nuxt.config.ts` that already has its own integrations needs a parser per framework, and it would be
  the package's first write into code it does not own. The block is printed instead.
- It installs nothing and does not touch Payload's config, which often lives in another project.

## Rejected

- Templates shipped in the package: a second copy of the README's blocks.
- Codemods that merge into an existing config: `ts-morph` is an optional peer that only `pll migrate`
  and the code generator need, and a merge has to be read by a person either way.
