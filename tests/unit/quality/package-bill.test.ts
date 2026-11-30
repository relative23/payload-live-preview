/**
 * The package gate reads the bill of materials in the archive it checks. The publish job hands
 * it an archive in a checkout that was never built, so nothing here may come from the
 * repository's own `dist`: each case builds the archive's tree in a folder of its own.
 */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { findBillOfMaterialsFailures } from '../../../scripts/package-smoke-sbom';

const BILL = 'dist/sbom.cdx.json';
const roots: string[] = [];

/** An unpacked archive: `package.json`, the bill and one built file per entry of `files`. */
async function archive(
  bill: unknown,
  files: Readonly<Record<string, string>>,
): Promise<{ root: string; packed: Set<string> }> {
  const root = await mkdtemp(join(tmpdir(), 'plp-package-bill-'));
  roots.push(root);
  const written: Record<string, string> = {
    'package.json': JSON.stringify({ name: 'demo', version: '1.2.3' }),
    ...files,
  };
  if (bill !== undefined) written[BILL] = typeof bill === 'string' ? bill : JSON.stringify(bill);
  for (const [path, content] of Object.entries(written)) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), content);
  }
  return { root, packed: new Set(Object.keys(written)) };
}

const bill = (version: string, ...names: string[]): unknown => ({
  bomFormat: 'CycloneDX',
  metadata: { component: { name: 'demo', version } },
  components: names.map((name) => ({ name })),
});

const BUILT = {
  'dist/index.js':
    'import{h}from"vue";import"node:fs";import{join}from"path";export{a}from"./chunk-A.js";',
  'dist/adapters/nextjs/client.js': 'import{useRouter}from"next/navigation";import("demo/server");',
  'dist/adapters/astro/RichText.astro': "---\nimport type { Props } from 'astro';\n---\n<slot />",
  'dist/index.d.ts': 'export declare const a: import("left-pad").Pad;',
};

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe('the bill of materials in the archive', () => {
  it('passes where it names the version and every package the built files import', async () => {
    const { root, packed } = await archive(bill('1.2.3', 'vue', 'next', 'astro'), BUILT);
    expect(await findBillOfMaterialsFailures(root, packed)).toEqual([]);
  });

  it('names the file and the package where a built file imports one the bill leaves out', async () => {
    const { root, packed } = await archive(bill('1.2.3', 'vue', 'astro'), BUILT);
    expect(await findBillOfMaterialsFailures(root, packed)).toEqual([
      'dist/adapters/nextjs/client.js imports next/navigation, a package dist/sbom.cdx.json does not name',
    ]);
  });

  it('refuses a bill written for another version', async () => {
    const { root, packed } = await archive(bill('1.2.2', 'vue', 'next', 'astro'), BUILT);
    expect(await findBillOfMaterialsFailures(root, packed)).toEqual([
      'dist/sbom.cdx.json does not describe demo@1.2.3',
    ]);
  });

  it('says so where the archive has no bill, or one that is not JSON', async () => {
    const missing = await archive(undefined, BUILT);
    expect(await findBillOfMaterialsFailures(missing.root, missing.packed)).toEqual([
      'dist/sbom.cdx.json is not in the archive, or is not JSON',
    ]);
    const broken = await archive('{', BUILT);
    expect(await findBillOfMaterialsFailures(broken.root, broken.packed)).toEqual([
      'dist/sbom.cdx.json is not in the archive, or is not JSON',
    ]);
  });
});
