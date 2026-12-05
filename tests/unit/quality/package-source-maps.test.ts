/**
 * The package gate reads the source maps in the archive it checks: a source a map names is
 * carried as text or is a file of the archive. Each case builds the archive's tree in a folder
 * of its own, because the publish job hands the gate an archive in a checkout that was never
 * built.
 */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { findSourceMapSourceFailures } from '../../../scripts/package-smoke-source-maps';

const roots: string[] = [];

/** An unpacked archive: one file per entry of `files`, a map written as JSON. */
async function archive(
  files: Readonly<Record<string, unknown>>,
): Promise<{ root: string; packed: Set<string> }> {
  const root = await mkdtemp(join(tmpdir(), 'plp-package-maps-'));
  roots.push(root);
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(
      join(root, path),
      typeof content === 'string' ? content : JSON.stringify(content),
    );
  }
  return { root, packed: new Set(Object.keys(files)) };
}

const map = (sources: readonly string[], sourcesContent?: readonly (string | null)[]): unknown => ({
  version: 3,
  sources,
  ...(sourcesContent === undefined ? {} : { sourcesContent }),
  mappings: 'AAAA',
});

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe('the source maps in the archive', () => {
  it('passes where a map carries the text of its sources or names a file of the archive', async () => {
    const { root, packed } = await archive({
      'package.json': '{}',
      'dist/index.js': 'export{};',
      'dist/index.js.map': map(['../src/index.ts'], ['export {};']),
      'dist/adapters/nuxt/module.js.map': map(
        ['../../../src/adapters/nuxt/module.ts', '../../../package.json'],
        ['export {};', null],
      ),
      'dist/chunk-A.js.map': map([]),
    });
    expect(await findSourceMapSourceFailures(root, packed)).toEqual([]);
  });

  it('names the map, the count and the first source where the text is missing', async () => {
    const { root, packed } = await archive({
      'package.json': '{}',
      'dist/index.js.map': map(['../src/index.ts', '../package.json', '../src/client.ts']),
      'dist/adapters/nuxt/module.js.map': map(
        ['../../../src/adapters/nuxt/module.ts', '../../../src/adapters/nuxt/module-sources.ts'],
        ['export {};', null],
      ),
    });
    expect(await findSourceMapSourceFailures(root, packed)).toEqual([
      'dist/adapters/nuxt/module.js.map names 1 of 2 sources that it does not carry and the archive does not hold, the first ../../../src/adapters/nuxt/module-sources.ts',
      'dist/index.js.map names 2 of 3 sources that it does not carry and the archive does not hold, the first ../src/index.ts',
    ]);
  });

  it("resolves a source through the map's `sourceRoot`, as a reader of the map does", async () => {
    const { root, packed } = await archive({
      'package.json': '{}',
      'dist/index.js': 'export{};',
      'dist/index.js.map': { ...(map(['package.json']) as object), sourceRoot: '../' },
      'dist/server.js.map': { ...(map(['index.js']) as object), sourceRoot: '.' },
      'dist/client.js.map': { ...(map(['../package.json']) as object), sourceRoot: 'unpublished/' },
      // An absolute path is not a path of the archive, though `dist/index.js` is one.
      'dist/edge.js.map': map(['/index.js']),
      'dist/worker.js.map': { ...(map(['index.js']) as object), sourceRoot: 'file:///build/dist' },
    });
    expect(await findSourceMapSourceFailures(root, packed)).toEqual([
      'dist/client.js.map names 1 of 1 sources that it does not carry and the archive does not hold, the first ../package.json',
      'dist/edge.js.map names 1 of 1 sources that it does not carry and the archive does not hold, the first /index.js',
      'dist/worker.js.map names 1 of 1 sources that it does not carry and the archive does not hold, the first index.js',
    ]);
  });

  it('refuses JSON that is no source map: a value without a list of sources', async () => {
    const { root, packed } = await archive({
      'dist/index.js.map': 'null',
      'dist/client.js.map': { version: 3, mappings: '' },
      'dist/chunk-A.js.map': { version: 3, sources: 'src/a.ts', mappings: '' },
    });
    expect(await findSourceMapSourceFailures(root, packed)).toEqual([
      'dist/chunk-A.js.map has no list of sources',
      'dist/client.js.map has no list of sources',
      'dist/index.js.map has no list of sources',
    ]);
  });

  it('says so where a map of the pack report is missing or is not JSON', async () => {
    const { root, packed } = await archive({ 'dist/index.js.map': '{"version":3,' });
    packed.add('dist/client.js.map');
    expect(await findSourceMapSourceFailures(root, packed)).toEqual([
      'dist/client.js.map is not in the archive, or is not JSON',
      'dist/index.js.map is not in the archive, or is not JSON',
    ]);
  });
});
