/**
 * `pll init` reads a module the project has before it writes a file that
 * depends on it: a config only where the module's default is written as a
 * function, the SvelteKit hook only where `src/env.ts` declares each name for
 * the module the hook imports it from.
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runInitCommand } from '@/tools/init/cli';

const README = readFileSync('README.md', 'utf8');
const SOURCE = { readme: README, version: '9.9.9' };

let roots: string[] = [];
afterEach(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
  roots = [];
});

function project(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'pll-init-'));
  roots.push(root);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

const manifest = (dependencies: Record<string, string>): string =>
  JSON.stringify({ name: 'site', dependencies });

function init(root: string, ...argv: string[]): { code: number; out: string; err: string } {
  let out = '';
  let err = '';
  const code = runInitCommand(argv, {
    cwd: root,
    source: SOURCE,
    out: (text) => (out += text),
    err: (text) => (err += text),
  });
  return { code, out, err };
}

/** Every file below the project but its manifest, sorted. */
function files(root: string, folder = root): string[] {
  return readdirSync(folder, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? files(root, join(folder, entry.name))
        : [relative(root, join(folder, entry.name))],
    )
    .filter((path) => path !== 'package.json')
    .sort();
}

describe('pll init reads the modules a file it writes depends on', () => {
  it.each([
    ['an arrow', 'export default () => true;\n'],
    ['an arrow in parentheses', 'export default (() => true);\n'],
    [
      'an arrow in parentheses that satisfies a type',
      'type Authorizer = () => boolean;\nexport default (() => true) satisfies Authorizer;\n',
    ],
    ['an arrow in parentheses cast to a type', 'export default (() => true) as Authorizer;\n'],
    [
      'an arrow that satisfies a type in another pair of parentheses',
      'export default ((() => true) satisfies Authorizer);\n',
    ],
    [
      'a function in parentheses that satisfies a generic type, before another export',
      'export default (async function check(request, locals) {\n  return locals.user !== undefined;\n}) satisfies Authorizer<Request>\nexport const name = "check";\n',
    ],
    [
      'an arrow in parentheses that calls with type arguments',
      'export default ((request, locals) => authorize<Map<string, Array<number>>, Locals>(request, locals));\n',
    ],
    [
      'an arrow in parentheses that calls with a union, an array and an intersection as type arguments',
      'export default ((request) => check<Request | URL[], Locals & Session>(request));\n',
    ],
    [
      'a function in parentheses with an object as its return type',
      'export default (function (r): { a: 1 } { return { a: 1 }; });\n',
    ],
  ])(
    'a config that names a module the project has at that very path, whose default is %s, is written',
    (_, own) => {
      const root = project({
        'package.json': manifest({ astro: '^7.2.8', '@astrojs/node': '^10.0.0' }),
        'src/live-preview.ts': own,
      });
      const { code } = init(root);
      expect(code).toBe(3);
      expect(files(root)).toEqual(['astro.config.mjs', 'src/live-preview.ts']);
      expect(readFileSync(join(root, 'src/live-preview.ts'), 'utf8')).toBe(own);
    },
  );

  it.each([
    ['has only a named export', 'export const authorize = () => true;\n'],
    ['exports a value in parentheses as its default', 'export default (false);\n'],
    ['exports what an arrow in parentheses returns', 'export default (() => false)();\n'],
    ['exports an arrow and a value joined by a comma', 'export default ((() => true), false);\n'],
    ['joins an arrow to a value inside a cast', 'export default (() => false, 1) as any;\n'],
    ['joins a cast arrow to a value', 'export default ((() => true) as any, false);\n'],
    [
      'joins a cast arrow to a value by an operator',
      'export default (() => true) as Authorizer && false;\n',
    ],
    [
      'joins a cast arrow to a value on the next line',
      'export default (() => true) as Authorizer\n  && false;\n',
    ],
    [
      'tests an arrow in parentheses against a class on the next line',
      'export default (() => true)\n  instanceof Function;\n',
    ],
    ['calls an arrow in parentheses on the next line', 'export default (() => true)\n(1);\n'],
    [
      'adds a function in parentheses to a string',
      "export default (function () { return true; } + '');\n",
    ],
    [
      'adds a function with an object as its return type to a string',
      "export default (function (r): { a: 1 } { return { a: 1 }; } + '');\n",
    ],
    [
      'compares in an arrow and joins a call by a comma',
      'export default (() => a < b, f<T>(c));\n',
    ],
    ['compares twice in an arrow joined by a comma', 'export default (() => a < b, c > d);\n'],
    [
      'joins comparisons around a number and an `||` by a comma',
      'export default (() => 1 < 2 || 3, 4 > (5));\n',
    ],
    [
      'joins comparisons around an `||` of names by a comma',
      'export default (() => a < b || c, d > (e));\n',
    ],
  ])(
    'a config that names a module the project has at that very path, which %s, is printed, not written',
    (_, own) => {
      const root = project({
        'package.json': manifest({ astro: '^7.2.8', '@astrojs/node': '^10.0.0' }),
        'src/live-preview.ts': own,
      });
      const { code, out } = init(root);
      expect(code).toBe(3);
      expect(files(root)).toEqual(['src/live-preview.ts']);
      expect(out).toContain(
        "astro.config.mjs was not written: it names src/live-preview.ts, which has no default export written as a function. Set that up first and run pll init again, or merge the quick start's version by hand:\n\n```\n// astro.config.mjs\n",
      );
    },
  );

  it.each([
    [
      'lacks a name',
      "export const variables = defineEnvVars({ PAYLOAD_URL: { schema: (v) => v ?? '' } });\n",
      'PUBLIC_PAYLOAD_ADMIN_ORIGIN for $app/env/private',
    ],
    [
      'names one only in a comment',
      "// PUBLIC_PAYLOAD_ADMIN_ORIGIN comes with the admin.\nexport const variables = defineEnvVars({ PAYLOAD_URL: { schema: (v) => v ?? '' } });\n",
      'PUBLIC_PAYLOAD_ADMIN_ORIGIN for $app/env/private',
    ],
    [
      'declares one for the public module the hook does not read it from',
      "export const variables = defineEnvVars({\n  PUBLIC_PAYLOAD_ADMIN_ORIGIN: { public: true, schema: (v) => v ?? '' },\n  PAYLOAD_URL: { schema: (v) => v ?? '' },\n});\n",
      'PUBLIC_PAYLOAD_ADMIN_ORIGIN for $app/env/private',
    ],
    [
      'spreads options into a declaration, which may make it public',
      "export const variables = defineEnvVars({\n  PUBLIC_PAYLOAD_ADMIN_ORIGIN: { ...exposed, schema: (v) => v ?? '' },\n  PAYLOAD_URL: { schema: (v) => v ?? '' },\n});\n",
      'PAYLOAD_URL for $app/env/private, PUBLIC_PAYLOAD_ADMIN_ORIGIN for $app/env/private',
    ],
    [
      'spreads declarations it does not show',
      "export const variables = defineEnvVars({ ...shared, PAYLOAD_URL: { schema: (v) => v ?? '' } });\n",
      'PAYLOAD_URL for $app/env/private, PUBLIC_PAYLOAD_ADMIN_ORIGIN for $app/env/private',
    ],
    [
      'shows both names in a string before a declaration that lacks one',
      "const example = 'defineEnvVars({ PUBLIC_PAYLOAD_ADMIN_ORIGIN: {}, PAYLOAD_URL: {} })';\nexport const variables = defineEnvVars({ PAYLOAD_URL: { schema: (v) => v ?? '' } });\n",
      'PUBLIC_PAYLOAD_ADMIN_ORIGIN for $app/env/private',
    ],
    [
      'sets an option under a computed key, which may make it public',
      "const flag = 'public';\nexport const variables = defineEnvVars({\n  PUBLIC_PAYLOAD_ADMIN_ORIGIN: { schema: (v) => v ?? '' },\n  PAYLOAD_URL: { [flag]: true, schema: (v) => v ?? '' },\n});\n",
      'PAYLOAD_URL for $app/env/private, PUBLIC_PAYLOAD_ADMIN_ORIGIN for $app/env/private',
    ],
    [
      'sets `public` through an accessor',
      "export const variables = defineEnvVars({\n  PUBLIC_PAYLOAD_ADMIN_ORIGIN: {\n    get public() { return true; },\n    schema: (v) => v ?? '',\n  },\n  PAYLOAD_URL: { schema: (v) => v ?? '' },\n});\n",
      'PAYLOAD_URL for $app/env/private, PUBLIC_PAYLOAD_ADMIN_ORIGIN for $app/env/private',
    ],
    [
      'sets `public` through a method',
      "export const variables = defineEnvVars({\n  PUBLIC_PAYLOAD_ADMIN_ORIGIN: { schema: (v) => v ?? '' },\n  PAYLOAD_URL: { public() { return true; }, schema: (v) => v ?? '' },\n});\n",
      'PAYLOAD_URL for $app/env/private, PUBLIC_PAYLOAD_ADMIN_ORIGIN for $app/env/private',
    ],
    [
      'sets `public` under a bare key with an escape in it',
      "export const variables = defineEnvVars({\n  PUBLIC_PAYLOAD_ADMIN_ORIGIN: { \\u0070ublic: true, schema: (v) => v ?? '' },\n  PAYLOAD_URL: { schema: (v) => v ?? '' },\n});\n",
      'PAYLOAD_URL for $app/env/private, PUBLIC_PAYLOAD_ADMIN_ORIGIN for $app/env/private',
    ],
    [
      'sets `public` under a key with an escape in it',
      "export const variables = defineEnvVars({\n  PUBLIC_PAYLOAD_ADMIN_ORIGIN: { schema: (v) => v ?? '' },\n  PAYLOAD_URL: { '\\u0070ublic': true, schema: (v) => v ?? '' },\n});\n",
      'PAYLOAD_URL for $app/env/private, PUBLIC_PAYLOAD_ADMIN_ORIGIN for $app/env/private',
    ],
    [
      'has a regular expression that reads like a second declaration',
      "export const variables = defineEnvVars({\n  PAYLOAD_URL: {\n    schema: (v) =>\n      /},PUBLIC_PAYLOAD_ADMIN_ORIGIN:{/.test(v ?? '') ? v ?? '' : '',\n  },\n});\n",
      'PUBLIC_PAYLOAD_ADMIN_ORIGIN for $app/env/private',
    ],
    [
      'declares both under another export than the `variables` SvelteKit reads',
      "export const env = defineEnvVars({\n  PUBLIC_PAYLOAD_ADMIN_ORIGIN: { schema: (v) => v ?? '' },\n  PAYLOAD_URL: { schema: (v) => v ?? '' },\n});\n",
      'PAYLOAD_URL for $app/env/private, PUBLIC_PAYLOAD_ADMIN_ORIGIN for $app/env/private',
    ],
  ])(
    "a SvelteKit hook is printed, not written, where the project's src/env.ts %s",
    (_, own, missing) => {
      const root = project({
        'package.json': manifest({ '@sveltejs/kit': '^3.0.0' }),
        'src/env.ts': own,
      });
      const { code, out } = init(root);
      expect(code).toBe(3);
      expect(files(root)).toEqual(['src/env.ts', 'src/routes/+layout.svelte']);
      expect(out).toContain(
        `src/hooks.server.ts was not written: src/env.ts does not declare ${missing}. Set that up first and run pll init again, or merge the quick start's version by hand:`,
      );
    },
  );

  it("writes the SvelteKit hook where the project's own src/env.ts declares both names for the private module", () => {
    const own = [
      "import { defineEnvVars } from '@sveltejs/kit/env';",
      '',
      'export const variables = defineEnvVars({',
      '  // Read on the server only, never `public: true`.',
      "  'PUBLIC_PAYLOAD_ADMIN_ORIGIN': { public: false, schema: (input) => input ?? '' },",
      '  PAYLOAD_URL: {',
      '    schema(input) {',
      "      if (input === '') throw new Error('PAYLOAD_URL can\\'t be empty');",
      "      return input ?? 'http://localhost:3000';",
      '    },',
      '  },',
      '});',
      '',
    ].join('\n');
    const root = project({
      'package.json': manifest({ '@sveltejs/kit': '^3.0.0' }),
      'src/env.ts': own,
    });
    const { code, out } = init(root);
    expect(code).toBe(3);
    expect(files(root)).toEqual(['src/env.ts', 'src/hooks.server.ts', 'src/routes/+layout.svelte']);
    expect(out).toContain('Wrote:\n  src/hooks.server.ts\n  src/routes/+layout.svelte\n');
    expect(readFileSync(join(root, 'src/env.ts'), 'utf8')).toBe(own);
  });
});
