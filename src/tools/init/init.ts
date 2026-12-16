/**
 * `pll init`: the README's quick start for one framework, laid into a project.
 * The files come from the README the package ships, the same blocks the
 * quickstart replay builds and runs, so what is written is what is tested. A
 * file the project has is never changed and a route is never written: both are
 * printed for the reader to place (ADR 0033).
 */
import { randomUUID } from 'node:crypto';
import {
  existsSync,
  linkSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { builtinModules } from 'node:module';
import {
  basename,
  dirname,
  extname,
  isAbsolute,
  join,
  normalize,
  relative,
  resolve,
  sep,
} from 'node:path';
import { fileURLToPath } from 'node:url';
import { payloadPluginBlock, quickstartFiles, type QuickstartFile } from './quickstart-blocks';

export const FRAMEWORKS = {
  astro: { heading: 'Astro', name: 'Astro (rendered on request)', origin: 'http://localhost:4321' },
  'astro-static': {
    heading: 'Astro, static build',
    name: 'Astro (static build)',
    origin: 'http://localhost:4321',
  },
  nextjs: {
    heading: 'Next.js (App Router)',
    name: 'Next.js (App Router)',
    origin: 'http://localhost:3000',
  },
  sveltekit: { heading: 'SvelteKit', name: 'SvelteKit', origin: 'http://localhost:5173' },
  nuxt: { heading: 'Nuxt', name: 'Nuxt', origin: 'http://localhost:3000' },
  html: { heading: 'Plain HTML', name: 'Plain HTML', origin: undefined },
} as const;

export type Framework = keyof typeof FRAMEWORKS;

/** The adapters that render an Astro page on request; without one the site is a static build. */
const ASTRO_SERVER_ADAPTERS = new Set([
  '@astrojs/node',
  '@astrojs/vercel',
  '@astrojs/netlify',
  '@astrojs/cloudflare',
]);

export function isFramework(value: string): value is Framework {
  return Object.hasOwn(FRAMEWORKS, value);
}

/**
 * The frameworks a manifest depends on. Plain HTML has no package to find, so
 * it is only ever named; more than one answer is the caller's to refuse.
 */
export function detectFrameworks(manifest: unknown): Framework[] {
  const dependencies = {
    ...section(manifest, 'dependencies'),
    ...section(manifest, 'devDependencies'),
  };
  const found: Framework[] = [];
  if ('next' in dependencies) found.push('nextjs');
  if ('@sveltejs/kit' in dependencies) found.push('sveltekit');
  if ('nuxt' in dependencies) found.push('nuxt');
  if ('astro' in dependencies) {
    const rendered = Object.keys(dependencies).some((name) => ASTRO_SERVER_ADAPTERS.has(name));
    found.push(rendered ? 'astro' : 'astro-static');
  }
  return found;
}

function section(manifest: unknown, key: string): Record<string, unknown> {
  if (typeof manifest !== 'object' || manifest === null) return {};
  const value = (manifest as Record<string, unknown>)[key];
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

/** A page of the site: the quick start shows how one reads the draft, and the routes stay the project's. */
export function isRoute(path: string): boolean {
  return (
    path.startsWith('src/pages/') ||
    /^src\/routes\/(?:.*\/)?\+page(?:\.server)?\.\w+$/u.test(path) ||
    /^(?:src\/)?app\/(?:.*\/)?page\.[jt]sx?$/u.test(path)
  );
}

export type FileAction =
  /** The project lacks the file; it is written (or would be, on a dry run). */
  | { readonly kind: 'write'; readonly file: QuickstartFile }
  /** The project has the file as the quick start has it. */
  | { readonly kind: 'same'; readonly file: QuickstartFile }
  /**
   * The project has its own file, at the path or under another module
   * extension (`existing`); the block is printed for the reader to merge.
   */
  | { readonly kind: 'merge'; readonly file: QuickstartFile; readonly existing: string }
  /** The file imports packages the project's manifest does not name; printed, not written. */
  | { readonly kind: 'needs'; readonly file: QuickstartFile; readonly packages: readonly string[] }
  /**
   * The file names a file of the quick start that is not in place, the
   * project's own at that path included where it has no default export written
   * as a function (`unfit`), or reads environment names (`undeclared`, each
   * with the module it reads it from) the project's `src/env.ts` does not
   * declare there; printed, not written.
   */
  | {
      readonly kind: 'waits';
      readonly file: QuickstartFile;
      readonly on: readonly string[];
      readonly unfit?: true;
      readonly undeclared?: readonly string[];
    }
  /** A folder on the file's way (`through`) links out of the project; printed, not written. */
  | { readonly kind: 'linked'; readonly file: QuickstartFile; readonly through: string }
  /** A route: printed as an example, never written. */
  | { readonly kind: 'example'; readonly file: QuickstartFile };

export interface InitPlan {
  readonly framework: Framework;
  readonly files: readonly FileAction[];
  /** The config plugin block, its site origin set to the framework's development server. */
  readonly payload: string;
  /** The variables the project's files read, in the order they first appear. */
  readonly environment: readonly string[];
}

/** Names like `PUBLIC_PAYLOAD_ADMIN_ORIGIN`, `PAYLOAD_URL` or `SITE_ORIGIN`: an origin or a URL the deployment sets. */
const ENVIRONMENT_NAME = /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*_(?:ORIGIN|URL)\b/gu;

export function planInit(project: string, framework: Framework, readme: string): InitPlan {
  const { heading, origin } = FRAMEWORKS[framework];
  const named = manifestPackages(project);
  const planned = quickstartFiles(readme, heading).map((block): FileAction => {
    const file = { ...block, path: placed(project, framework, block.path) };
    const target = inside(project, file.path);
    if (isRoute(file.path)) return { kind: 'example', file };
    if (existsSync(target)) {
      return readFileSync(target, 'utf8') === file.content
        ? { kind: 'same', file }
        : { kind: 'merge', file, existing: file.path };
    }
    const existing = sibling(project, file.path);
    if (existing !== undefined) return { kind: 'merge', file, existing };
    const through = linkedOut(project, file.path);
    if (through !== undefined) return { kind: 'linked', file, through };
    const packages = named === undefined ? [] : unnamedImports(file.content, named);
    return packages.length > 0 ? { kind: 'needs', file, packages } : { kind: 'write', file };
  });
  const files = planned.map((action): FileAction => {
    if (action.kind !== 'write') return action;
    const named = planned.filter((other) => names(action.file.content, other.file.path));
    const on = named.filter((other) => !inPlace(other)).map((other) => other.file.path);
    if (on.length > 0) return { kind: 'waits', file: action.file, on };
    const unfit = named.filter((other) => !serves(project, other)).map((other) => other.file.path);
    if (unfit.length > 0) return { kind: 'waits', file: action.file, on: unfit, unfit: true };
    const undeclared = undeclaredEnvironment(project, action.file.content, planned);
    return undeclared.length > 0
      ? { kind: 'waits', file: action.file, on: [ENVIRONMENT_DECLARATIONS], undeclared }
      : action;
  });
  const environment = new Set<string>();
  for (const { file, kind } of files) {
    if (kind === 'example') continue;
    for (const [name] of file.content.matchAll(ENVIRONMENT_NAME)) environment.add(name);
  }
  const block = payloadPluginBlock(readme);
  const payload =
    origin === undefined ? block : block.replace("'http://localhost:3000'", `'${origin}'`);
  return { framework, files, payload, environment: [...environment] };
}

/** The extensions a framework loads a config, hook or layout module under. */
const MODULE_EXTENSIONS = ['.ts', '.mts', '.cts', '.tsx', '.js', '.mjs', '.cjs', '.jsx'];

/**
 * The project's module of the same name under another extension or as a
 * folder's index: Astro loads `astro.config.mjs` before `astro.config.ts`, so a
 * second config written beside the project's would silently replace it.
 */
function sibling(project: string, path: string): string | undefined {
  const extension = extname(path);
  if (!MODULE_EXTENSIONS.includes(extension)) return undefined;
  const stem = path.slice(0, -extension.length);
  // A folder's index too: Nuxt resolves `./server/utils/live-preview-auth` to
  // `server/utils/live-preview-auth/index.ts`, and a file written beside the
  // folder would take its place.
  const candidates = MODULE_EXTENSIONS.flatMap((other) => [
    `${stem}${other}`,
    `${stem}/index${other}`,
  ]);
  return candidates.find((candidate) => existsSync(inside(project, candidate)));
}

/** Written, the same, or the project's own file at the very path another file names. */
function inPlace(action: FileAction): boolean {
  if (action.kind === 'write' || action.kind === 'same') return true;
  return action.kind === 'merge' && action.existing === action.file.path;
}

/** A function or an arrow at the start of an expression. */
const FUNCTION_START =
  /^(?:async\s+)?(?:function\b|\([^()]*\)\s*(?::[^=;]*)?=>|[A-Za-z_$][\w$]*\s*=>)/u;

/**
 * Whether the code's default export is written as a function: the Astro and
 * Nuxt configs import the authorizer module's default and call it. Parentheses
 * around the whole function are read past; one that something follows, a call
 * as in `(() => false)()` or a comma, exports another value.
 */
function exportsDefaultFunction(code: string): boolean {
  const found = /\bexport\s+default\s+/u.exec(code);
  if (found === null) return false;
  let rest = code.slice(found.index + found[0].length);
  while (!FUNCTION_START.test(rest) && rest.startsWith('(')) {
    const close = closingParenthesis(rest);
    if (close === undefined || !/^[ \t]*(?:;|$|\r?\n)/u.test(rest.slice(close + 1))) return false;
    rest = rest.slice(1, close).trim();
  }
  return FUNCTION_START.test(rest);
}

/** Where the parenthesis that opens `code` closes, in code with strings blanked. */
function closingParenthesis(code: string): number | undefined {
  let depth = 0;
  for (let index = 0; index < code.length; index += 1) {
    if (code.charAt(index) === '(') depth += 1;
    else if (code.charAt(index) === ')' && --depth === 0) return index;
  }
  return undefined;
}

/**
 * Whether a file in place does what the quick start's does for a file that
 * names it: the project's own at that path must export a function as its
 * default where the quick start's block does, or the config that imports it
 * fails at the next start.
 */
function serves(project: string, action: FileAction): boolean {
  if (action.kind !== 'merge' || !exportsDefaultFunction(blanked(action.file.content).code)) {
    return true;
  }
  return exportsDefaultFunction(
    blanked(readFileSync(inside(project, action.existing), 'utf8')).code,
  );
}

/** SvelteKit's `$app/env/*` modules export what `defineEnvVars` declares in this file. */
const ENVIRONMENT_DECLARATIONS = 'src/env.ts';
const ENVIRONMENT_IMPORT =
  /\bimport\s*\{([^}]*)\}\s*from\s*['"](\$app\/env\/(?:private|public))['"]/gu;

/**
 * The names the content imports from `$app/env/*` that the project's own
 * `src/env.ts` does not declare for that module, as `NAME for $app/env/private`.
 * Nothing is missing when the quick start's declarations are written or
 * already there.
 */
function undeclaredEnvironment(
  project: string,
  content: string,
  planned: readonly FileAction[],
): string[] {
  const imported = [...content.matchAll(ENVIRONMENT_IMPORT)].flatMap(([, list = '', module = '']) =>
    list
      .split(',')
      .map((entry) => entry.trim().split(/\s+as\s+/u)[0] ?? '')
      .filter((name) => name.length > 0)
      .map((name) => ({ name, module })),
  );
  if (imported.length === 0) return [];
  const declarations = planned.find((action) => action.file.path === ENVIRONMENT_DECLARATIONS);
  if (declarations === undefined || declarations.kind === 'write' || declarations.kind === 'same') {
    return [];
  }
  const declared =
    declarations.kind === 'merge'
      ? declaredEnvironment(readFileSync(inside(project, declarations.existing), 'utf8'))
      : undefined;
  return imported
    .filter(({ name, module }) => declared?.get(name) !== module)
    .map(({ name, module }) => `${name} for ${module}`);
}

/**
 * The variables `export const variables = defineEnvVars({...})` declares, the
 * export SvelteKit reads, each with the module that exports it:
 * `$app/env/public` for `public: true`, `$app/env/private` otherwise.
 * Undefined where the declarations cannot be read off the text: no such
 * export outside strings and comments, a spread or a computed key, a name
 * bound elsewhere, a `public` that is not a literal.
 */
function declaredEnvironment(source: string): Map<string, string> | undefined {
  const { text, code } = blanked(source);
  const call = /\bexport\s+const\s+variables\s*=\s*defineEnvVars\s*\(\s*\{/u.exec(code);
  const variables = call === null ? undefined : entries(text, call.index + call[0].length - 1);
  if (variables === undefined) return undefined;
  const declared = new Map<string, string>();
  for (const variable of variables) {
    const [, , quoted, bare, value = ''] = KEYED.exec(variable) ?? [];
    const name = quoted ?? bare;
    const options = value.startsWith('{') ? entries(value, 0) : undefined;
    if (name === undefined || options === undefined) return undefined;
    let module = '$app/env/private';
    for (const option of options) {
      if (option.startsWith('...') || option.startsWith('[')) return undefined;
      const setting = /^(?:(['"])public\1|public)\s*(?::\s*([\s\S]*))?$/u.exec(option);
      if (setting === null) continue;
      if (setting[2] === 'true') module = '$app/env/public';
      else if (setting[2] !== 'false') return undefined;
    }
    declared.set(name, module);
  }
  return declared;
}

/** `NAME: value` or `'NAME': value`. */
const KEYED = /^(?:(['"])([\w$]+)\1|([A-Za-z_$][\w$]*))\s*:\s*([\s\S]*)$/u;

/**
 * The source with its comments blanked, its strings kept (`text`) and, at the
 * same places, its strings blanked too (`code`): a word in a comment declares
 * nothing, and a call in a string is no call.
 */
function blanked(source: string): { readonly text: string; readonly code: string } {
  let text = '';
  let code = '';
  let quote: string | undefined;
  for (let index = 0; index < source.length; index += 1) {
    const char = source.charAt(index);
    const next = source.charAt(index + 1);
    if (quote !== undefined) {
      if (char === '\\') {
        text += char + next;
        code += '  ';
        index += 1;
        continue;
      }
      text += char;
      code += char === quote ? char : ' ';
      if (char === quote) quote = undefined;
    } else if (char === '/' && next === '/') {
      const end = source.indexOf('\n', index);
      index = end === -1 ? source.length : end - 1;
      text += ' ';
      code += ' ';
    } else if (char === '/' && next === '*') {
      const end = source.indexOf('*/', index + 2);
      index = end === -1 ? source.length : end + 1;
      text += ' ';
      code += ' ';
    } else {
      const end = char === '/' ? patternEnd(source, index, code) : undefined;
      if (end !== undefined) {
        // A regular expression is no string: a quote in it opens none.
        text += source.slice(index, end);
        code += ' '.repeat(end - index);
        index = end - 1;
        continue;
      }
      if (char === '"' || char === "'" || char === '`') quote = char;
      text += char;
      code += char;
    }
  }
  return { text, code };
}

/**
 * Where a regular expression that opens at `start` ends, its flags included;
 * undefined where the `/` divides, as it does after a value, or where no
 * closing `/` follows on its line.
 */
function patternEnd(source: string, start: number, code: string): number | undefined {
  const before = code.trimEnd();
  // A postfix `++` or `--` ends a value, so a slash after it divides.
  if (/(?:\+\+|--)$/u.test(before)) return undefined;
  const opens =
    /(?:^|[(,=:[!&|?{};+\-*%<>~^])$/u.test(before) ||
    /\b(?:return|typeof|case|delete|void|throw|in|of|new|yield|await)$/u.test(before);
  if (!opens) return undefined;
  let inClass = false;
  for (let index = start + 1; index < source.length; index += 1) {
    const char = source.charAt(index);
    if (char === '\\') index += 1;
    else if (char === '\n') return undefined;
    else if (char === '[') inClass = true;
    else if (char === ']') inClass = false;
    else if (char === '/' && !inClass) {
      let end = index + 1;
      while (/[a-z]/u.test(source.charAt(end))) end += 1;
      return end;
    }
  }
  return undefined;
}

/**
 * The entries of the object or call whose bracket opens at `open`, split at
 * its own commas; undefined when the bracket does not close.
 */
function entries(text: string, open: number): string[] | undefined {
  const found: string[] = [];
  let depth = 0;
  let quote: string | undefined;
  let start = open + 1;
  for (let index = open; index < text.length; index += 1) {
    const char = text.charAt(index);
    if (quote !== undefined) {
      if (char === '\\') index += 1;
      else if (char === quote) quote = undefined;
      continue;
    }
    if (char === '"' || char === "'" || char === '`') quote = char;
    else if ('{(['.includes(char)) depth += 1;
    else if ('})]'.includes(char)) depth -= 1;
    if (depth !== 0 && (char !== ',' || depth !== 1)) continue;
    found.push(text.slice(start, index).trim());
    start = index + 1;
    if (depth === 0) return found.filter((entry) => entry.length > 0);
  }
  return undefined;
}

/** The content names the quick start file by its path, with or without its extension: `./src/live-preview.ts`. */
function names(content: string, path: string): boolean {
  const stem = path.slice(0, path.length - extname(path).length);
  const escaped = stem.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  return new RegExp(`['"\`]\\./${escaped}(?:\\.[a-z]+)?['"\`]`, 'u').test(content);
}

/** The packages the project's manifest names, or undefined when it has none to read. */
function manifestPackages(project: string): ReadonlySet<string> | undefined {
  let manifest: unknown;
  try {
    manifest = JSON.parse(readFileSync(join(project, 'package.json'), 'utf8'));
  } catch {
    return undefined;
  }
  const keys = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];
  return new Set(keys.flatMap((key) => Object.keys(section(manifest, key))));
}

const IMPORTED = /\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(?\s*['"]([^'"]+)['"]/gu;

/**
 * The packages a file imports that the manifest does not name: the Astro
 * block's `@astrojs/node` in a site on another adapter, whose config would not
 * load. Relative paths, Node's modules, SvelteKit's `$app` and this package
 * itself (run through npx, it need not be installed yet) are not counted.
 */
function unnamedImports(content: string, named: ReadonlySet<string>): string[] {
  const missing = new Set<string>();
  for (const match of content.matchAll(IMPORTED)) {
    const specifier = match[1] ?? match[2] ?? '';
    if (/^[./$]/u.test(specifier) || specifier.startsWith('node:')) continue;
    const segments = specifier.split('/');
    const name = specifier.startsWith('@') ? segments.slice(0, 2).join('/') : (segments[0] ?? '');
    if (name === 'payload-live-preview' || builtinModules.includes(name)) continue;
    if (!named.has(name)) missing.add(name);
  }
  return [...missing];
}

/**
 * Next.js reads its App Router from `app/` or, when there is none, from
 * `src/app/`; a root `app/` written beside a `src/app/` would take over every
 * route. The README writes the first, so a project of the second gets it there.
 */
function placed(project: string, framework: Framework, path: string): string {
  const keepsAppInSrc =
    framework === 'nextjs' &&
    path.startsWith('app/') &&
    !existsSync(join(project, 'app')) &&
    existsSync(join(project, 'src', 'app'));
  return keepsAppInSrc ? `src/${path}` : path;
}

/** Writes what the plan says to write; returns the paths written. */
export function applyInit(project: string, plan: InitPlan): string[] {
  const written: string[] = [];
  const writes = plan.files.filter((action) => action.kind === 'write');
  const naming = (action: FileAction): boolean =>
    writes.some((other) => other !== action && names(action.file.content, other.file.path));
  // A config that names a module goes last: when an earlier write fails, it is not written.
  for (const action of [...writes.filter((a) => !naming(a)), ...writes.filter(naming)]) {
    const target = inside(project, action.file.path);
    const through = linkedOut(project, action.file.path);
    if (through !== undefined) {
      throw new Error(
        `${through} leads out of the project through a link; nothing was written there`,
      );
    }
    mkdirSync(dirname(target), { recursive: true });
    publish(target, action.file.content);
    written.push(action.file.path);
  }
  return written;
}

/**
 * Write the whole file beside its path, then link it there. A write that fails
 * halfway leaves no part at the path, which a second run would take for the
 * project's own file; and the link, like `wx`, does not replace a file that
 * appeared since the plan was made.
 */
function publish(target: string, content: string): void {
  const draft = join(dirname(target), `.${basename(target)}.${randomUUID()}.pll-init`);
  try {
    writeFileSync(draft, content, { flag: 'wx' });
    linkSync(draft, target);
  } finally {
    rmSync(draft, { force: true });
  }
}

/** The README's paths are relative and stay inside the project; anything else is refused. */
function inside(project: string, path: string): string {
  const target = resolve(project, normalize(path));
  if (isAbsolute(path) || !target.startsWith(resolve(project) + sep)) {
    throw new Error(`the quick start names a path outside the project: ${path}`);
  }
  return target;
}

/**
 * The folder on the way to a path that leads out of the project through a
 * link: a file written there would land in another checkout under a name the
 * report gives as the project's own.
 */
function linkedOut(project: string, path: string): string | undefined {
  const root = realpathSync(project);
  let folder = dirname(inside(project, path));
  while (!existsSync(folder)) folder = dirname(folder);
  const real = realpathSync(folder);
  return real === root || real.startsWith(root + sep) ? undefined : relative(project, folder);
}

export interface PackageReadme {
  readonly readme: string;
  readonly version: string;
}

/**
 * The README of the installed package: the folder above this module that holds
 * the package's manifest, which is `dist/..` in the archive and the repository
 * root in a checkout.
 */
export function packageReadme(
  from: string = dirname(fileURLToPath(import.meta.url)),
): PackageReadme {
  let folder = from;
  for (;;) {
    const manifestPath = join(folder, 'package.json');
    if (existsSync(manifestPath)) {
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
        name?: unknown;
        version?: unknown;
      };
      if (manifest.name === 'payload-live-preview') {
        return {
          readme: readFileSync(join(folder, 'README.md'), 'utf8'),
          version: String(manifest.version),
        };
      }
    }
    const parent = dirname(folder);
    if (parent === folder) throw new Error('the package README was not found beside its manifest');
    folder = parent;
  }
}
