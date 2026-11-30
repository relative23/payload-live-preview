/**
 * The bill of materials, read in the archive it lies in: it names the version that is packed,
 * and every package a shipped file imports from outside is one of its components. Everything is
 * read from the installed archive, never from the repository: the publish job checks an archive
 * in a checkout that was not built. What a source may import is the architecture gate's rule.
 */

import { readFile } from 'node:fs/promises';
import { builtinModules } from 'node:module';
import { resolve } from 'node:path';
import { packageOf, SBOM_PATH } from './build-sbom';
import { isRecord } from './package-smoke-support';

/** `from"x"`, `import"x"` and `import("x")`, minified or not. */
const IMPORTED = /(?:\bfrom|\bimport)\s*\(?\s*(["'])([^"'\s]+)\1/g;
/** A specifier that can name a package: text a message quotes after "from" is not one. */
const PACKAGE_SPECIFIER = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*(?:\/[\w./-]+)?$/;
const BUILTINS = new Set(builtinModules);

/** `packageRoot` is the unpacked archive; `packedFiles` its paths as the pack report lists them. */
export async function findBillOfMaterialsFailures(
  packageRoot: string,
  packedFiles: ReadonlySet<string>,
): Promise<readonly string[]> {
  const manifest: unknown = JSON.parse(
    await readFile(resolve(packageRoot, 'package.json'), 'utf8'),
  );
  let bill: unknown;
  try {
    bill = JSON.parse(await readFile(resolve(packageRoot, SBOM_PATH), 'utf8'));
  } catch {
    return [`${SBOM_PATH} is not in the archive, or is not JSON`];
  }
  if (!isRecord(manifest) || !isRecord(bill) || !isRecord(bill['metadata'])) {
    return [`${SBOM_PATH} has no metadata`];
  }
  const failures: string[] = [];
  const root = bill['metadata']['component'];
  if (
    bill['bomFormat'] !== 'CycloneDX' ||
    !isRecord(root) ||
    root['name'] !== manifest['name'] ||
    root['version'] !== manifest['version']
  ) {
    failures.push(
      `${SBOM_PATH} does not describe ${String(manifest['name'])}@${String(manifest['version'])}`,
    );
  }
  const components = Array.isArray(bill['components']) ? bill['components'] : [];
  const listed = new Set<unknown>([
    manifest['name'],
    ...components.map((component: unknown) =>
      isRecord(component) ? component['name'] : undefined,
    ),
  ]);
  for (const path of [...packedFiles].sort()) {
    if (!path.endsWith('.js') && !path.endsWith('.astro')) continue;
    const source = await readFile(resolve(packageRoot, path), 'utf8');
    for (const [, , specifier] of source.matchAll(IMPORTED)) {
      if (specifier === undefined || !PACKAGE_SPECIFIER.test(specifier)) continue;
      const name = packageOf(specifier);
      if (BUILTINS.has(specifier) || BUILTINS.has(name) || listed.has(name)) continue;
      failures.push(`${path} imports ${specifier}, a package ${SBOM_PATH} does not name`);
    }
  }
  return [...new Set(failures)];
}
