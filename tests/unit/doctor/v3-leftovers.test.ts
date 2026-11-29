/**
 * `pll doctor --v3` beside the calls: the files `pll migrate` rewrites, and the option names 3.0
 * refuses at startup that are still written where no codemod reaches. The second list is for a
 * project that carries its options in an object of its own, which no rule and no type check sees.
 */
import { describe, expect, it } from 'vitest';
import { formatV3Readiness, runV3Readiness, type V3Report } from '@doctor/v3-readiness';

/** A project held in memory; a path that is not in it cannot be read. */
function project(files: Record<string, string>) {
  return {
    list: () => Promise.resolve(Object.keys(files)),
    read: (path: string) => {
      const text = files[path];
      return text === undefined
        ? Promise.reject(new Error(`ENOENT ${path}`))
        : Promise.resolve(text);
    },
  };
}

const check = (files: Record<string, string>): Promise<V3Report> =>
  runV3Readiness('src', { io: project(files) });

describe('pll doctor --v3: what the codemods and the startup leave', () => {
  const MIDDLEWARE = [
    "import { createLivePreviewMiddleware } from 'payload-live-preview/astro';",
    'export const onRequest = createLivePreviewMiddleware({',
    "  allowedOrigins: ['https://cms.example.com'],",
    '  disableLocalhostMatching: true,',
    '});',
  ].join('\n');

  it('names the files `pll migrate` rewrites, with the codemods that have work there', async () => {
    const report = await check({
      'src/config.ts':
        "import { buildLivePreviewUrl } from 'payload-live-preview/payload';\nbuildLivePreviewUrl({});\n",
      'src/middleware.ts': MIDDLEWARE,
      'src/untouched.ts': "import { escapeHtml } from 'payload-live-preview';\nescapeHtml('a');\n",
    });

    expect(report.rewrites).toEqual([
      { file: 'config.ts', codemods: ['move-payload-entry'], byHand: 0 },
      { file: 'middleware.ts', codemods: ['rename-disable-switches'], byHand: 0 },
    ]);
    // What the codemod rewrites is not a leftover.
    expect(report.leftovers).toEqual([]);
    expect(report.rows).toEqual([]);
  });

  it('finds a refused name in an object of the project, in a file that never imports the package', async () => {
    const report = await check({
      'src/preview-runtime.ts': [
        'export interface BrowserConfig {',
        '  readonly disableVisibilityGate: true;',
        '}',
        'export const config: BrowserConfig = {',
        '  disableVisibilityGate: true,',
        '};',
        "export const strategy = { onUnboundChange: 'route' };",
      ].join('\n'),
      'src/browser.ts': [
        'const record = JSON.parse(text) as Record<string, unknown>;',
        "if (record['disableReferrerDetection'] !== true) throw new Error('config');",
        'export const referrer = record.disableLocalhostMatching;',
      ].join('\n'),
    });

    expect(report.rewrites).toEqual([]);
    expect(report.leftovers).toEqual([
      { file: 'preview-runtime.ts', line: 2, name: 'disableVisibilityGate' },
      { file: 'preview-runtime.ts', line: 5, name: 'disableVisibilityGate' },
      { file: 'preview-runtime.ts', line: 7, name: 'onUnboundChange' },
      { file: 'browser.ts', line: 2, name: 'disableReferrerDetection' },
      { file: 'browser.ts', line: 3, name: 'disableLocalhostMatching' },
    ]);
    expect(report.files).toBe(0);
  });

  it('lists the place a codemod names and leaves to a person, in both lists', async () => {
    const report = await check({
      'src/middleware.ts': MIDDLEWARE.replace(
        'disableLocalhostMatching: true',
        'disableLocalhostMatching: flag',
      ),
    });

    expect(report.rewrites).toEqual([{ file: 'middleware.ts', codemods: [], byHand: 1 }]);
    expect(report.leftovers).toEqual([
      { file: 'middleware.ts', line: 4, name: 'disableLocalhostMatching' },
    ]);
  });

  it('reads no name out of a comment, and none out of build output', async () => {
    const bundle = 'export const options = { disableVisibilityGate: true };\n';
    const report = await check({
      'src/notes.ts': '// disableVisibilityGate was the 2.x name\nexport const kept = 1;\n',
      'src/.prerender/chunks/middleware.mjs': bundle,
      'src/tests/out/site/entry.mjs': bundle,
      'src/build/entry.mjs': bundle,
    });

    expect(report.leftovers).toEqual([]);
  });

  it('prints both lists with what to run and what to write', async () => {
    const report = await check({
      'src/middleware.ts': MIDDLEWARE,
      'src/preview-runtime.ts': 'export const config = { disableVisibilityGate: true };\n',
    });

    expect(formatV3Readiness(report)).toBe(
      [
        'pll doctor --v3 — what 3.0 changes in src (ADR 0007)',
        '',
        '`pll migrate` has work in 1 file(s):',
        '  middleware.ts  rename-disable-switches',
        '  Run `npx pll migrate src --write` with payload-live-preview 3 installed: the entry moves and the switch rename are codemods of 3.0.',
        '',
        'Refused at startup, and written where no codemod reaches (ADR 0007, rows 19 and 38):',
        '  `disableVisibilityGate`: write `enableVisibilityGate`, with the value turned round',
        '    preview-runtime.ts:1',
        '  These reach the package through an object of the project (a type of its own, JSON, a function), which the type check lets pass. Rename each by hand.',
        '',
        'No call in 1 file(s) that use the package changes beyond that.',
        '',
      ].join('\n'),
    );
  });
});
