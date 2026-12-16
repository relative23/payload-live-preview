/**
 * `pll init` on a temporary project per framework: what it writes is a block of
 * the README word for word, a file the project has stays as it was, a page is
 * shown and never written, and a project it cannot place is refused unchanged.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runInitCommand } from '@/tools/init/cli';
import { applyInit, detectFrameworks, isRoute, packageReadme, planInit } from '@/tools/init/init';
import { run } from '@doctor/cli';

const README = readFileSync('README.md', 'utf8');
const SOURCE = { readme: README, version: '9.9.9' };

let roots: string[] = [];
afterEach(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
  roots = [];
  vi.restoreAllMocks();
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

/** The file is a fenced block of the README as it stands there, its naming line first. */
function expectReadmeBlock(root: string, path: string): void {
  const content = readFileSync(join(root, path), 'utf8');
  expect(content.split('\n', 1)[0]).toContain(path);
  expect(README).toContain(`\n${content}\`\`\``);
}

describe('pll init finds the framework', () => {
  it('in the dependencies a manifest names', () => {
    expect(detectFrameworks({ dependencies: { next: '16.5.1' } })).toEqual(['nextjs']);
    expect(detectFrameworks({ devDependencies: { '@sveltejs/kit': '^3.0.0' } })).toEqual([
      'sveltekit',
    ]);
    expect(detectFrameworks({ dependencies: { nuxt: '^4.0.0' } })).toEqual(['nuxt']);
    expect(
      detectFrameworks({ dependencies: { astro: '^7.2.8', '@astrojs/node': '^10.0.0' } }),
    ).toEqual(['astro']);
    expect(detectFrameworks({ dependencies: { astro: '^7.2.8' } })).toEqual(['astro-static']);
    expect(detectFrameworks({ dependencies: { next: '16.5.1', astro: '^7.2.8' } })).toEqual([
      'nextjs',
      'astro-static',
    ]);
    expect(detectFrameworks({ dependencies: { react: '^19.0.0' } })).toEqual([]);
    expect(detectFrameworks({ dependencies: 'next' })).toEqual([]);
    expect(detectFrameworks(null)).toEqual([]);
  });

  it('and tells a page of the site from a setup file', () => {
    expect(isRoute('src/pages/blog/[slug].astro')).toBe(true);
    expect(isRoute('src/routes/+page.svelte')).toBe(true);
    expect(isRoute('src/routes/blog/[slug]/+page.server.ts')).toBe(true);
    expect(isRoute('app/blog/[slug]/page.tsx')).toBe(true);
    expect(isRoute('src/app/page.jsx')).toBe(true);
    expect(isRoute('src/routes/+layout.svelte')).toBe(false);
    expect(isRoute('app/layout.tsx')).toBe(false);
    expect(isRoute('src/hooks.server.ts')).toBe(false);
    expect(isRoute('src/live-preview.ts')).toBe(false);
  });
});

describe('pll init writes what a project lacks', () => {
  it('Astro: the config and the setup module, and the page only as an example', () => {
    const root = project({
      'package.json': manifest({ astro: '^7.2.8', '@astrojs/node': '^10.0.0' }),
    });
    const { code, out, err } = init(root);
    expect(err).toBe('');
    expect(code).toBe(0);
    expect(files(root)).toEqual(['astro.config.mjs', 'src/live-preview.ts']);
    expectReadmeBlock(root, 'astro.config.mjs');
    expectReadmeBlock(root, 'src/live-preview.ts');
    expect(out).toContain(
      'pll init: Astro (rendered on request), from the README of payload-live-preview 9.9.9',
    );
    expect(out).toContain('Wrote:\n  astro.config.mjs\n  src/live-preview.ts\n');
    expect(out).toContain(
      'A page reads the draft like this (src/pages/blog/[slug].astro, not written):',
    );
    expect(out).toContain("baseUrl: process.env.FRONTEND_URL ?? 'http://localhost:4321',");
    expect(out).toContain(
      'The files read these environment variables: PUBLIC_PAYLOAD_ADMIN_ORIGIN, PAYLOAD_URL',
    );
  });

  it('SvelteKit: the three files, each from the README', () => {
    const root = project({ 'package.json': manifest({ '@sveltejs/kit': '^3.0.0' }) });
    expect(init(root).code).toBe(0);
    expect(files(root)).toEqual(['src/env.ts', 'src/hooks.server.ts', 'src/routes/+layout.svelte']);
    for (const path of files(root)) expectReadmeBlock(root, path);
  });

  it('Plain HTML: only when named, and its config block keeps the README origin', () => {
    const root = project({ 'package.json': manifest({}) });
    const refused = init(root);
    expect(refused.code).toBe(1);
    expect(refused.err).toContain('package.json names no framework the quick start covers');
    expect(files(root)).toEqual([]);
    const { code, out } = init(root, '--framework', 'html');
    expect(code).toBe(0);
    expect(files(root)).toEqual(['build.ts']);
    expectReadmeBlock(root, 'build.ts');
    expect(out).toContain("baseUrl: process.env.FRONTEND_URL ?? 'http://localhost:3000',");
  });

  it('writes nothing on a dry run and says what it would write', () => {
    const root = project({ 'package.json': manifest({ next: '16.5.1', react: '^19.2.0' }) });
    const { code, out } = init(root, '--dry-run');
    expect(code).toBe(0);
    expect(files(root)).toEqual([]);
    expect(out).toContain('Would write:\n  app/layout.tsx\n');
    expect(out).toContain(
      'The files read these environment variables: SITE_ORIGIN, PUBLIC_PAYLOAD_ADMIN_ORIGIN, PAYLOAD_URL',
    );
  });
});

describe('pll init leaves what a project has', () => {
  it('Next.js: a project that keeps its App Router in src/app gets the layout there', () => {
    const own = 'export default function RootLayout({ children }) { return children; }\n';
    const root = project({
      'package.json': manifest({ next: '16.5.1', react: '^19.2.0' }),
      'src/app/layout.tsx': own,
      'src/app/page.tsx': 'export default function Page() { return null; }\n',
    });
    const { code, out } = init(root);
    expect(code).toBe(3);
    expect(files(root)).toEqual(['src/app/layout.tsx', 'src/app/page.tsx']);
    expect(readFileSync(join(root, 'src/app/layout.tsx'), 'utf8')).toBe(own);
    expect(out).toContain('src/app/layout.tsx exists and was left as it is.');
    const fresh = project({
      'package.json': manifest({ next: '16.5.1', react: '^19.2.0' }),
      'src/app/page.tsx': '',
    });
    expect(init(fresh).code).toBe(0);
    expect(files(fresh)).toEqual(['src/app/layout.tsx', 'src/app/page.tsx']);
  });

  it('prints the block of a file the project has, keeps the file and exits 3', () => {
    const own = 'export default defineNuxtConfig({ devtools: { enabled: true } });\n';
    const root = project({ 'package.json': manifest({ nuxt: '^4.0.0' }), 'nuxt.config.ts': own });
    const { code, out } = init(root);
    expect(code).toBe(3);
    expect(readFileSync(join(root, 'nuxt.config.ts'), 'utf8')).toBe(own);
    expect(files(root)).toEqual(['nuxt.config.ts', 'server/utils/live-preview-auth.ts']);
    expect(out).toContain(
      "nuxt.config.ts exists and was left as it is. The quick start's version, to merge into it by hand:\n\n```\n// nuxt.config.ts\n",
    );
    expect(out).toContain("baseUrl: process.env.FRONTEND_URL ?? 'http://localhost:3000',");
  });

  it("takes a link at the quick start's path that leads nowhere for the project's own file", () => {
    const root = project({ 'package.json': manifest({ nuxt: '^4.0.0' }) });
    symlinkSync(join(root, 'shared/nuxt.config.ts'), join(root, 'nuxt.config.ts'));
    const { code, out } = init(root);
    expect(code).toBe(3);
    expect(readlinkSync(join(root, 'nuxt.config.ts'))).toBe(join(root, 'shared/nuxt.config.ts'));
    expect(files(root)).toEqual(['nuxt.config.ts', 'server/utils/live-preview-auth.ts']);
    expect(out).toContain(
      "nuxt.config.ts exists and was left as it is. The quick start's version, to merge into it by hand:",
    );
  });

  it('counts a file that is already the quick start as in place', () => {
    const root = project({ 'package.json': manifest({ '@sveltejs/kit': '^3.0.0' }) });
    init(root);
    const again = init(root);
    expect(again.code).toBe(0);
    expect(again.out).not.toContain('Wrote:');
    expect(again.out).toContain(
      'Already as the quick start has it:\n  src/env.ts\n  src/hooks.server.ts\n  src/routes/+layout.svelte\n',
    );
    expect(again.out).toContain("baseUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',");
  });

  it('a module the project has under another extension is its own: printed, never doubled', () => {
    const config = "export default { site: 'https://example.com' };\n";
    const hook = 'export const handle = ({ event, resolve }) => resolve(event);\n';
    const astro = project({
      'package.json': manifest({ astro: '^7.2.8', '@astrojs/node': '^10.0.0' }),
      'astro.config.ts': config,
    });
    const { code, out } = init(astro);
    expect(code).toBe(3);
    expect(files(astro)).toEqual(['astro.config.ts', 'src/live-preview.ts']);
    expect(readFileSync(join(astro, 'astro.config.ts'), 'utf8')).toBe(config);
    expect(out).toContain(
      "astro.config.ts exists and was left as it is. The quick start's version (astro.config.mjs), to merge into it by hand:\n\n```\n// astro.config.mjs\n",
    );
    const kit = project({
      'package.json': manifest({ '@sveltejs/kit': '^3.0.0' }),
      'src/hooks.server.js': hook,
    });
    expect(init(kit).code).toBe(3);
    expect(files(kit)).toEqual(['src/env.ts', 'src/hooks.server.js', 'src/routes/+layout.svelte']);
  });

  it("a folder's index under the quick start's name is the project's: no file beside it", () => {
    const own = 'export default () => ({ allowed: false });\n';
    const root = project({
      'package.json': manifest({ nuxt: '^4.0.0' }),
      'server/utils/live-preview-auth/index.ts': own,
    });
    const { code, out } = init(root);
    expect(code).toBe(3);
    expect(files(root)).toEqual(['server/utils/live-preview-auth/index.ts']);
    expect(readFileSync(join(root, 'server/utils/live-preview-auth/index.ts'), 'utf8')).toBe(own);
    expect(out).toContain(
      "server/utils/live-preview-auth/index.ts exists and was left as it is. The quick start's version (server/utils/live-preview-auth.ts), to merge into it by hand:",
    );
    expect(out).toContain(
      'nuxt.config.ts was not written: it names server/utils/live-preview-auth.ts, which is not in place.',
    );
  });

  it('a config that names a module the project has in its own form is printed, not written', () => {
    const own = 'export default () => true;\n';
    const root = project({
      'package.json': manifest({ astro: '^7.2.8', '@astrojs/node': '^10.0.0' }),
      'src/live-preview.js': own,
    });
    const { code, out } = init(root);
    expect(code).toBe(3);
    expect(files(root)).toEqual(['src/live-preview.js']);
    expect(out).toContain(
      "astro.config.mjs was not written: it names src/live-preview.ts, which is not in place. Set that up first and run pll init again, or merge the quick start's version by hand:\n\n```\n// astro.config.mjs\n",
    );
  });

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

  it.each([
    ['a regular expression with a quote', ["const apostrophe = /'/;"]],
    [
      'a division after a postfix increment',
      ['let count = 1;', "const ratio = count++ / 'a/b'.length;"],
    ],
  ])("writes the SvelteKit hook where %s stands before src/env.ts's declaration", (_, before) => {
    const own = [
      ...before,
      'export const variables = defineEnvVars({',
      '  PAYLOAD_URL: {},',
      '  PUBLIC_PAYLOAD_ADMIN_ORIGIN: {},',
      '});',
      '',
    ].join('\n');
    const root = project({
      'package.json': manifest({ '@sveltejs/kit': '^3.0.0' }),
      'src/env.ts': own,
    });
    const { code } = init(root);
    expect(code).toBe(3);
    expect(files(root)).toEqual(['src/env.ts', 'src/hooks.server.ts', 'src/routes/+layout.svelte']);
  });

  it('writes no file through a folder that links out of the project', () => {
    const elsewhere = project({});
    const root = project({
      'package.json': manifest({ astro: '^7.2.8', '@astrojs/node': '^10.0.0' }),
    });
    symlinkSync(elsewhere, join(root, 'src'));
    const { code, out } = init(root);
    expect(code).toBe(3);
    expect(readdirSync(elsewhere)).toEqual([]);
    expect(existsSync(join(root, 'astro.config.mjs'))).toBe(false);
    expect(out).toContain(
      "src/live-preview.ts was not written: src leads out of the project through a link. Set the file up by hand from the quick start's version:",
    );
  });

  it('writes nothing through a folder that came to link out of the project after the plan', () => {
    const elsewhere = project({});
    const root = project({
      'package.json': manifest({ astro: '^7.2.8', '@astrojs/node': '^10.0.0' }),
    });
    const plan = planInit(root, 'astro', README);
    symlinkSync(elsewhere, join(root, 'src'));
    expect(() => applyInit(root, plan)).toThrow(
      'src leads out of the project through a link; nothing was written there',
    );
    expect(readdirSync(elsewhere)).toEqual([]);
  });

  it('writes the module a config names first, so a failed write leaves no config behind', () => {
    const root = project({
      'package.json': manifest({ astro: '^7.2.8', '@astrojs/node': '^10.0.0' }),
    });
    const plan = planInit(root, 'astro', README);
    expect(plan.files.map((action) => action.kind)).toEqual(['write', 'write', 'example']);
    mkdirSync(join(root, 'src'));
    writeFileSync(join(root, 'src/live-preview.ts'), 'appeared after the plan\n');
    expect(() => applyInit(root, plan)).toThrow('EEXIST');
    expect(files(root)).toEqual(['src/live-preview.ts']);
  });

  it('names the files it wrote before a write that fails', () => {
    const root = project({
      'package.json': manifest({ astro: '^7.2.8', '@astrojs/node': '^10.0.0' }),
    });
    const plan = planInit(root, 'astro', README);
    writeFileSync(join(root, 'astro.config.mjs'), 'appeared after the plan\n');
    expect(() => applyInit(root, plan)).toThrow(
      /^EEXIST: .*; written before it: src\/live-preview\.ts$/u,
    );
    expect(readFileSync(join(root, 'astro.config.mjs'), 'utf8')).toBe('appeared after the plan\n');
    expectReadmeBlock(root, 'src/live-preview.ts');
  });

  it('a file that imports a package the manifest does not name is printed, not written', () => {
    const root = project({
      'package.json': manifest({ astro: '^7.2.8', '@astrojs/vercel': '^9.0.0' }),
    });
    const { code, out } = init(root);
    expect(code).toBe(3);
    expect(files(root)).toEqual(['src/live-preview.ts']);
    expect(out).toContain('Wrote:\n  src/live-preview.ts\n');
    expect(out).toContain(
      "astro.config.mjs was not written: it imports @astrojs/node, which package.json does not name. Add the package and run pll init again, or set the file up by hand from the quick start's version:\n\n```\n// astro.config.mjs\n",
    );
  });
});

describe('pll init refuses what it cannot place', () => {
  it('two frameworks, an unknown one, no manifest, an unknown argument', () => {
    const both = project({ 'package.json': manifest({ next: '16.5.1', astro: '^7.2.8' }) });
    expect(init(both)).toEqual({
      code: 1,
      out: '',
      err: 'pll init: package.json names nextjs and astro-static; pass --framework to choose\n',
    });
    const named = init(both, '--framework=vue');
    expect(named.code).toBe(1);
    expect(named.err).toContain('pll init: unknown framework "vue"; one of astro, astro-static,');
    const bare = project({});
    expect(init(bare).err).toContain('pll init: no readable package.json here;');
    expect(init(bare, '--force').err).toBe('pll init: unknown argument --force\n');
    expect(files(both)).toEqual([]);
    expect(files(bare)).toEqual([]);
  });

  it('a path the README would place outside the project', () => {
    const root = project({ 'package.json': manifest({}) });
    const readme = [
      '# A README',
      '## Quick start',
      '### Plain HTML',
      '```ts\n// ../escape.ts\nexport {};\n```',
      '## Configure Payload',
      '```ts\nexport default {};\n```',
      '',
    ].join('\n\n');
    expect(() => planInit(root, 'html', readme)).toThrow(
      'the quick start names a path outside the project: ../escape.ts',
    );
    let err = '';
    const code = runInitCommand(['--framework', 'html'], {
      cwd: root,
      source: { readme, version: '0.0.0' },
      out: () => undefined,
      err: (text) => (err += text),
    });
    expect(code).toBe(1);
    expect(err).toBe('pll init: the quick start names a path outside the project: ../escape.ts\n');
  });
});

describe('pll init reads the README the package ships', () => {
  it('beside the manifest named payload-live-preview, above the module', () => {
    const { readme, version } = packageReadme();
    expect(readme).toBe(README);
    expect(version).toBe(
      (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version,
    );
    expect(() => packageReadme(tmpdir())).toThrow(
      'the package README was not found beside its manifest',
    );
  });

  it('and the pll binary hosts it', async () => {
    let out = '';
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
      out += String(chunk);
      return true;
    });
    expect(await run(['init', '--help'])).toBe(0);
    expect(out).toContain('pll init [--framework <name>] [--dry-run]');
    out = '';
    expect(await run(['--help'])).toBe(0);
    expect(out).toContain(
      "pll init — lay the README's quick start for your framework into this project",
    );
  });
});
