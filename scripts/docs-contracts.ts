/**
 * The documentation says concrete things about the package: which entry to
 * import, which class the renderer emits, which attribute a binding carries,
 * which code a diagnostic reports. Those names are checked here against the
 * source, because prose is the one artefact no other gate reads.
 *
 * This is not a spell checker. It verifies the four kinds of name a reader
 * copies verbatim into their own code, where a wrong one fails silently:
 * a class that matches no element, an attribute that binds nothing, an entry
 * that does not resolve, a diagnostic code that leads nowhere.
 */

import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { INLINE_BUDGET } from './bundle-budgets';
import * as V2_ADAPTER_DEFAULTS from '../src/runtime/types/adapter-defaults';
import * as V2_RUNTIME_DEFAULTS from '../src/runtime/types/runtime-defaults';
import {
  deliveryClaims,
  deliveryClaimViolations,
  deliveryFamilies,
  deliveryOverhead,
  importCeilingViolations,
  sizeClaimViolations,
  withRuntimeClaimsSet,
  type DeliveryFacts,
  type ImportCeiling,
} from './docs-size-claims';
import { candidateNoteViolations, readPreMode } from './docs-release-line';
import { TREE_SHAKING_FIXTURES } from './tree-shaking-budgets';
import { WHOLE_FILE_ROWS } from './whole-file-budgets';

export { sizeClaimViolations } from './docs-size-claims';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');

/** The ceilings `docs/benchmarks.md` prints: one import through Vite (gzip), and through a bundler that takes files whole (raw). */
const IMPORT_CEILINGS: readonly ImportCeiling[] = [
  ...TREE_SHAKING_FIXTURES.map(({ symbol, from, gzip }) => ({ symbol, from, bytes: gzip })),
  ...WHOLE_FILE_ROWS.map(({ symbol, raw }) => ({ symbol, bytes: raw })),
];

/**
 * Local planning notes, not published with the package. They describe work
 * that does not exist yet, so holding them to the shipped surface would make
 * every plan a gate failure. The `PRIVATE-` prefix is the marker; those files
 * are excluded from git through `.git/info/exclude`.
 */
const PRIVATE_DOC_PREFIX = 'PRIVATE-';

export interface DocReference {
  readonly kind: 'entry' | 'diagnostic' | 'class' | 'attribute';
  readonly name: string;
  readonly file: string;
  readonly line: number;
}

/** `<slug>`, `*`, `N` and friends stand for a value the reader supplies. */
function isPlaceholder(segment: string): boolean {
  return segment === '' || segment === '*' || /^[<{]/u.test(segment) || /^[A-Z]$/u.test(segment);
}

/**
 * A documented name matches when the source emits it, or emits a prefix it
 * extends: the renderer composes `lp-block--<slug>` from a `lp-block` base, so
 * the literal never appears whole.
 */
export function isKnownName(name: string, known: ReadonlySet<string>): boolean {
  if (known.has(name)) return true;
  for (const separator of ['--', '-']) {
    let index = name.lastIndexOf(separator);
    while (index > 0) {
      const base = name.slice(0, index);
      const rest = name.slice(index + separator.length);
      if (known.has(base) && (isPlaceholder(rest) || /^[a-z0-9]+$/u.test(rest))) return true;
      index = name.lastIndexOf(separator, index - 1);
    }
  }
  return false;
}

export function referencesIn(text: string, file: string): DocReference[] {
  const found: DocReference[] = [];
  text.split('\n').forEach((line, index) => {
    const at = (kind: DocReference['kind'], name: string, index_: number): void => {
      // Inside a URL the package name is a repository path, not a specifier.
      const before = line.slice(0, index_);
      if (kind === 'entry' && /https?:\/\/\S*$/u.test(before)) return;
      found.push({ kind, name, file, line: index + 1 });
    };
    for (const m of line.matchAll(/\bpayload-live-preview(\/[A-Za-z0-9/.-]+)?/gu)) {
      at('entry', m[0], m.index);
    }
    for (const m of line.matchAll(/\bLP0\d{3}\b/gu)) at('diagnostic', m[0], m.index);
    for (const m of line.matchAll(/(?<![\w-])lp-[a-z0-9-]*[a-z0-9<>*{}]/gu)) {
      at('class', m[0], m.index);
    }
    for (const m of line.matchAll(/(?<![\w-])data-payload-[a-z-]*[a-z]/gu)) {
      at('attribute', m[0], m.index);
    }
  });
  return found;
}

async function sourceLiterals(pattern: RegExp): Promise<Set<string>> {
  const names = new Set<string>();
  const walk = async (dir: string): Promise<void> => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = resolve(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.generated.ts')) {
        for (const m of (await readFile(full, 'utf8')).matchAll(pattern)) names.add(m[0]);
      }
    }
  };
  await walk(resolve(ROOT, 'src'));
  return names;
}

async function docFiles(): Promise<string[]> {
  // `llms.txt` ships in the package beside the README and names entries, options and codes as the guides do.
  const files = [resolve(ROOT, 'README.md'), resolve(ROOT, 'llms.txt')];
  const walk = async (dir: string): Promise<void> => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = resolve(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else if (entry.name.endsWith('.md') && !entry.name.startsWith(PRIVATE_DOC_PREFIX)) {
        files.push(full);
      }
    }
  };
  await walk(resolve(ROOT, 'docs'));
  return files;
}

/**
 * Entry points whose options carry a `serverURL`. Under the 2.0 defaults that
 * option requires an explicit `mergeDepth`, so a snippet showing one without
 * the other documents a setup that throws on first build. Every framework
 * quickstart did exactly that until this rule existed, because no fixture
 * passes `serverURL` and nothing else reads the snippets.
 *
 * `authorizePreviewRequest` also takes a `serverURL` — the Payload server a
 * session is checked against, unrelated to the REST merge — so a block using it
 * is left alone.
 */
const SETUP_CALLS = [
  'livePreview(',
  'createLivePreviewMiddleware(',
  'generateInlineScript(',
  'livePreviewHandle(',
  'livePreviewNitroPlugin(',
  'defineLivePreviewServerHandler(',
] as const;

export function setupSnippetViolations(text: string, file: string): string[] {
  const violations: string[] = [];
  const blocks = text.matchAll(/```[a-z]*\n([\s\S]*?)```/gu);
  for (const block of blocks) {
    const body = block[1] ?? '';
    if (!SETUP_CALLS.some((call) => body.includes(call))) continue;
    if (!body.includes('serverURL')) continue;
    if (body.includes('authorizePreviewRequest(')) continue;
    if (body.includes('mergeDepth') || body.includes('defaults:')) continue;
    const line = text.slice(0, block.index).split('\n').length;
    violations.push(
      `${file}:${String(line)} setup snippet passes serverURL without mergeDepth or defaults`,
    );
  }
  return violations;
}

/**
 * Members of an exported interface, by name. A regular expression is enough:
 * these are one-member-per-line `readonly name?: type;` declarations, and the
 * alternative — a TypeScript program per gate run — buys nothing here.
 */
export function interfaceMembers(source: string, name: string): ReadonlySet<string> {
  const start = source.indexOf(`export interface ${name}`);
  if (start < 0) throw new Error(`docs contract: interface ${name} not found`);
  const open = source.indexOf('{', start);
  let depth = 0;
  let end = open;
  for (; end < source.length; end += 1) {
    if (source[end] === '{') depth += 1;
    else if (source[end] === '}') {
      depth -= 1;
      if (depth === 0) break;
    }
  }
  const body = source.slice(open + 1, end);
  return new Set([...body.matchAll(/^ {2}readonly ([A-Za-z_]\w*)\??:/gmu)].map((m) => m[1]!));
}

/**
 * Option keys a snippet passes to a read, held against the interface that read
 * accepts. `docs/migration.md` told a reader to write `fetchDocument({ slug })`
 * for two releases: `slug` was never a key of these helpers — 1.x spelled it
 * `collection` too — so the line documented a call that cannot compile, and the
 * migration tool was blamed for reproducing it.
 */
export function readSnippetViolations(
  text: string,
  file: string,
  members: Readonly<Record<string, ReadonlySet<string>>>,
): string[] {
  const violations: string[] = [];
  for (const block of text.matchAll(/```[a-z]*\n([\s\S]*?)```/gu)) {
    const body = block[1] ?? '';
    for (const [method, accepted] of Object.entries(members)) {
      for (const call of body.matchAll(new RegExp(`\\.${method}\\(\\{([^}]*)\\}`, 'gu'))) {
        for (const key of (call[1] ?? '').split(',')) {
          const name = key.trim().split(':')[0]?.trim() ?? '';
          if (name === '' || name.startsWith('...') || accepted.has(name)) continue;
          const line = text.slice(0, block.index).split('\n').length;
          violations.push(
            `${file}:${String(line)} snippet passes ${name} to .${method}(), which does not accept it`,
          );
        }
      }
    }
  }
  return violations;
}

/**
 * The Client column of the options table, against the interface that column
 * describes. Three rows said `yes` for options `LivePreviewClientConfig` has
 * never had a member for, so a reader who copied one got TS2353 from their own
 * build — and no gate read the table. Both directions are checked: a `—` for an
 * option the client does accept understates the surface just as badly.
 */
export function optionTableViolations(
  text: string,
  file: string,
  clientMembers: ReadonlySet<string>,
): string[] {
  const violations: string[] = [];
  const lines = text.split('\n');
  const header = lines.findIndex(
    (line) => line.startsWith('| Option') && line.includes('| Client'),
  );
  if (header < 0) return violations;
  const column = lines[header]!.split('|').findIndex((cell) => cell.trim() === 'Client');
  // The row after the header is the separator; the table ends at the first line
  // that is not a row, so the other tables on the page are never read.
  for (let index = header + 2; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (!line.startsWith('|')) break;
    const cells = line.split('|');
    const name = (cells[1] ?? '').trim().replace(/`/gu, '');
    const says = (cells[column] ?? '').trim();
    if (name === '') continue;
    const accepted = clientMembers.has(name);
    if (says === 'yes' && !accepted) {
      violations.push(
        `${file}:${String(index + 1)} the Client column says yes for ${name}, ` +
          'which LivePreviewClientConfig does not accept',
      );
    }
    if (says === '—' && accepted) {
      violations.push(
        `${file}:${String(index + 1)} the Client column says — for ${name}, ` +
          'which LivePreviewClientConfig accepts',
      );
    }
  }
  return violations;
}

/** A default as the options table writes it: `'strict'`, `50`, `['query']`. */
function defaultLiteral(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(defaultLiteral).join(', ')}]`;
  return typeof value === 'string' ? `'${value}'` : String(value);
}

/**
 * The Default column of the options table, against the defaults table the code reads
 * (`src/runtime/types/defaults-profile.ts`). A row's cell begins with the value as source writes it; what
 * follows is prose. An option of the table that the page leaves out is a violation too.
 */
export function optionDefaultViolations(
  text: string,
  file: string,
  defaults: Readonly<Record<string, unknown>>,
): string[] {
  const violations: string[] = [];
  const lines = text.split('\n');
  const header = lines.findIndex(
    (line) => line.startsWith('| Option') && line.includes('| Default'),
  );
  if (header < 0) return violations;
  const column = lines[header]!.split('|').findIndex((cell) => cell.trim() === 'Default');
  const seen = new Set<string>();
  for (let index = header + 2; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (!line.startsWith('|')) break;
    const cells = line.split('|');
    const name = (cells[1] ?? '').trim().replace(/`/gu, '');
    if (!Object.hasOwn(defaults, name)) continue;
    seen.add(name);
    const wanted = `\`${defaultLiteral(defaults[name])}\``;
    const says = (cells[column] ?? '').trim();
    if (!says.startsWith(wanted)) {
      violations.push(
        `${file}:${String(index + 1)} the Default column says ${says} for ${name}, ` +
          `the defaults table says ${wanted}`,
      );
    }
  }
  for (const name of Object.keys(defaults)) {
    if (!seen.has(name)) {
      violations.push(`${file} has no row for ${name}, which the defaults table sets`);
    }
  }
  return violations;
}

/**
 * `initLivePreview()` returns `LivePreviewClient | null` — it returns `null`
 * where the runtime does not start, outside a preview frame — so a snippet that
 * assigns it and then reaches through the binding does not compile under
 * `strict` (TS18047). The troubleshooting page told readers to do exactly that.
 */
export function nullGuardViolations(text: string, file: string): string[] {
  const violations: string[] = [];
  for (const block of text.matchAll(/```[a-z]*\n([\s\S]*?)```/gu)) {
    const body = block[1] ?? '';
    const assignment = /(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*initLivePreview\(/u.exec(body);
    if (assignment === null) continue;
    const name = assignment[1] ?? '';
    if (!new RegExp(`\\b${name}\\.`, 'u').test(body)) continue;
    const guarded =
      new RegExp(`${name}\\s*!==?\\s*null`, 'u').test(body) ||
      new RegExp(`\\b${name}\\?\\.`, 'u').test(body) ||
      new RegExp(`if\\s*\\(\\s*${name}\\s*\\)`, 'u').test(body);
    if (guarded) continue;
    const line = text.slice(0, block.index).split('\n').length;
    violations.push(
      `${file}:${String(line)} snippet reaches through ${name} from initLivePreview() ` +
        'without checking for null',
    );
  }
  return violations;
}

/**
 * Since 3.0 the package has no CommonJS build (ADR 0007, row 43), so a page
 * that says an entry ships one, or that some entries are "ESM-only" as if the
 * others were not, describes 2.x. The pages of the decision records are the
 * history and may say so.
 */
export function commonJsClaimViolations(text: string, file: string): string[] {
  const violations: string[] = [];
  text.split('\n').forEach((line, index) => {
    if (
      /\bare ESM-only\b|\bships? (?:ESM and )?CommonJS\b|\bCommonJS builds?\b.*\bships?\b/u.test(
        line,
      )
    ) {
      violations.push(
        `${file}:${String(index + 1)} speaks of a CommonJS build or of ESM-only entries; every entry is one ES module since 3.0`,
      );
    }
  });
  return violations;
}

/**
 * GitHub's heading slugs: lower case, punctuation dropped, every space to its own hyphen (a dropped dash
 * or ampersand between two spaces leaves two); fenced code is not a heading.
 */
export function headingSlugs(text: string): Set<string> {
  const slugs = new Set<string>();
  let fenced = false;
  for (const line of text.split('\n')) {
    if (line.startsWith('```')) fenced = !fenced;
    if (fenced) continue;
    const heading = /^#{1,6}\s+(.+?)\s*#*\s*$/u.exec(line);
    if (heading === null) continue;
    const slug = (heading[1] ?? '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .trim()
      .replace(/\s/gu, '-');
    slugs.add(slug);
  }
  return slugs;
}

/**
 * Relative links between pages, with their heading anchors. A restructuring
 * moves sections between files, and a link to a page or heading that no longer
 * exists fails only for the reader who follows it. External URLs are not
 * fetched; a link inside a code fence is a snippet, not a link.
 */
export function brokenLinks(
  text: string,
  file: string,
  target: (path: string) => string | undefined,
): string[] {
  const violations: string[] = [];
  const prose = text.replace(/```[\s\S]*?```/gu, (block) => block.replace(/[^\n]/gu, ' '));
  const links = [
    ...prose.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/gu),
    ...prose.matchAll(/^\[[^\]]+\]:\s*(\S+)/gmu),
  ];
  for (const link of links) {
    const raw = link[1] ?? '';
    if (/^[a-z][a-z0-9+.-]*:/iu.test(raw)) continue;
    const [path, anchor] = raw.split('#', 2);
    const body = path === '' || path === undefined ? text : target(path);
    const line = prose.slice(0, link.index).split('\n').length;
    if (body === undefined) {
      violations.push(`${file}:${String(line)} link to a file that does not exist: ${raw}`);
      continue;
    }
    if (
      anchor !== undefined &&
      anchor !== '' &&
      !headingSlugs(body).has(decodeURIComponent(anchor))
    ) {
      violations.push(`${file}:${String(line)} link to a heading that does not exist: ${raw}`);
    }
  }
  return violations;
}

/** Resolve a link relative to the page that carries it; a directory counts as a page too. */
function linkTarget(from: string): (path: string) => string | undefined {
  return (path) => {
    const full = resolve(dirname(from), path);
    // One read and nothing before it: the file is the answer, a directory
    // says so itself, and anything else is a broken link.
    try {
      return readFileSync(full, 'utf8');
    } catch (error) {
      return (error as NodeJS.ErrnoException).code === 'EISDIR' ? '' : undefined;
    }
  };
}

/** The numbers the byte counts in the docs are held to: the runtime as built, the pinned overheads. */
async function deliveryFacts(): Promise<DeliveryFacts> {
  const budgets = await readFile(resolve(ROOT, 'tests/fixtures/delivery-budgets.ts'), 'utf8');
  const { RUNTIME_BUILD_INFO } = await import('../src/runtime/inline/runtime.generated');
  return {
    runtime: RUNTIME_BUILD_INFO.size,
    nextBootstrap: deliveryOverhead(budgets, 'Next.js, delivery: asset'),
    astroLoader: deliveryOverhead(budgets, 'Astro, static build, mode: loader'),
    astroInline: deliveryOverhead(budgets, 'Astro, static build, mode: inline'),
    nextAuthorized: deliveryOverhead(
      budgets,
      'Next.js, script in the root layout, authorized editor',
    ),
  };
}

/** `--set-runtime-sizes`: write the byte counts that carry the runtime artifact, as the version step does. */
async function setRuntimeSizes(): Promise<void> {
  const facts = await deliveryFacts();
  for (const file of await docFiles()) {
    const name = relative(ROOT, file).replaceAll('\\', '/');
    if (name.startsWith('docs/architecture/')) continue;
    const text = await readFile(file, 'utf8');
    const set = withRuntimeClaimsSet(text, facts);
    if (set === text) continue;
    await writeFile(file, set);
    console.log(`[docs] ${name}: the byte counts follow the runtime artifact`);
  }
}

async function main(): Promise<void> {
  if (process.argv.includes('--set-runtime-sizes')) {
    await setRuntimeSizes();
    return;
  }
  const pkg = JSON.parse(await readFile(resolve(ROOT, 'package.json'), 'utf8')) as {
    exports: Record<string, unknown>;
  };
  const entries = new Set(
    Object.keys(pkg.exports).map((key) =>
      key === '.' ? 'payload-live-preview' : `payload-live-preview${key.slice(1)}`,
    ),
  );
  // Assigned codes plus the ones the source records as deliberately reserved:
  // the docs name a reserved code, and nothing else may quietly take it.
  const codeSource = await readFile(resolve(ROOT, 'src/runtime/core/diagnostic-codes.ts'), 'utf8');
  const codes = new Set([
    ...[...codeSource.matchAll(/'(LP0\d{3})'/gu)].map((x) => x[1]!),
    ...[...codeSource.matchAll(/\b(LP0\d{3}) is reserved/gu)].map((x) => x[1]!),
  ]);
  const clientConfig = await readFile(resolve(ROOT, 'src/runtime/client/config.ts'), 'utf8');
  const clientMembers = interfaceMembers(clientConfig, 'LivePreviewClientConfig');
  const preview = await readFile(resolve(ROOT, 'src/server/preview.ts'), 'utf8');
  const shared = interfaceMembers(preview, 'PreviewReadOptions');
  const readMembers: Readonly<Record<string, ReadonlySet<string>>> = {
    fetchDocument: new Set([...shared, ...interfaceMembers(preview, 'ReadDocumentOptions')]),
    fetchGlobal: new Set([...shared, ...interfaceMembers(preview, 'ReadGlobalOptions')]),
  };
  const classes = await sourceLiterals(/(?<![\w-])lp-[a-z0-9-]*[a-z0-9]/gu);
  const attributes = await sourceLiterals(/(?<![\w-])data-payload-[a-z-]*[a-z]/gu);
  const known: Record<DocReference['kind'], ReadonlySet<string>> = {
    entry: entries,
    diagnostic: codes,
    class: classes,
    attribute: attributes,
  };

  const violations: string[] = [];
  const facts = await deliveryFacts();
  const seen = new Set<string>();
  const files = await docFiles();
  for (const file of files) {
    const text = await readFile(file, 'utf8');
    const name = relative(ROOT, file).replaceAll('\\', '/');
    for (const ref of referencesIn(text, name)) {
      if (isKnownName(ref.name, known[ref.kind])) continue;
      violations.push(`${ref.file}:${String(ref.line)} unknown ${ref.kind} "${ref.name}"`);
    }
    violations.push(...setupSnippetViolations(text, name));
    violations.push(...readSnippetViolations(text, name, readMembers));
    violations.push(...optionTableViolations(text, name, clientMembers));
    if (name === 'docs/options.md') {
      violations.push(
        ...optionDefaultViolations(text, name, { ...V2_ADAPTER_DEFAULTS, ...V2_RUNTIME_DEFAULTS }),
      );
    }
    violations.push(...nullGuardViolations(text, name));
    if (!name.startsWith('docs/architecture/')) {
      violations.push(...commonJsClaimViolations(text, name));
    }
    violations.push(...brokenLinks(text, name, linkTarget(file)));
    // A decision record states the numbers of the day it was written ("about 20 KB gzip" is what
    // DOMPurify would have cost in ADR 0016); the guides and the README state the current ones.
    if (name.startsWith('docs/architecture/')) continue;
    violations.push(...sizeClaimViolations(text, name, INLINE_BUDGET.gzip));
    if (name === 'docs/benchmarks.md') {
      violations.push(...importCeilingViolations(text, name, IMPORT_CEILINGS));
    }
    const claims = deliveryClaims(text, facts);
    for (const claim of claims) seen.add(claim.family);
    violations.push(...deliveryClaimViolations(claims, name));
  }
  for (const [family] of deliveryFamilies(facts)) {
    if (!seen.has(family)) {
      violations.push(
        `no page states the ${family} any more: update deliveryFamilies() in scripts/docs-contracts.ts with the new wording`,
      );
    }
  }
  const readme = await readFile(resolve(ROOT, 'README.md'), 'utf8');
  violations.push(...candidateNoteViolations(readme, await readPreMode(ROOT)));
  for (const extra of ['CONTRIBUTING.md', 'examples/README.md', 'tests/README.md']) {
    const file = resolve(ROOT, extra);
    violations.push(...brokenLinks(await readFile(file, 'utf8'), extra, linkTarget(file)));
  }

  if (violations.length > 0) {
    throw new Error(
      `documentation contracts failed:\n${[...new Set(violations)].map((v) => `- ${v}`).join('\n')}`,
    );
  }
  console.log(
    `Documentation contracts passed: ${String(entries.size)} entries, ${String(codes.size)} diagnostics, ` +
      `${String(classes.size)} classes and ${String(attributes.size)} attributes are named as the source defines them.`,
  );
}

const invokedPath = process.argv[1] === undefined ? undefined : resolve(process.argv[1]);
if (invokedPath !== undefined && fileURLToPath(import.meta.url) === invokedPath) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
