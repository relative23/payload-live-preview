/**
 * The source maps of the archive, read in the archive they lie in: every source a map names is
 * one its reader can open, as text the map carries or as a file of the archive. `src` is not
 * packed, so a map without the text names files that are not there, and a bundler that follows
 * the map says so for every file of the package. Nothing is read from the repository: the publish
 * job checks an archive in a checkout that was not built.
 */

import { readFile } from 'node:fs/promises';
import { posix, resolve } from 'node:path';
import { isRecord } from './package-smoke-support';

/**
 * Where a reader of the map looks for a source: the map's `sourceRoot` goes in front of the
 * name, and the result is read from the map's folder. An absolute path or a URL lies outside
 * the archive whatever it names, and is handed back as it is, which no packed path equals.
 */
function archivePath(mapPath: string, sourceRoot: string, source: unknown): string {
  const prefix = sourceRoot === '' || sourceRoot.endsWith('/') ? sourceRoot : `${sourceRoot}/`;
  const reference = `${prefix}${String(source)}`;
  return /^(?:\/|[a-z][a-z\d+.-]*:)/iu.test(reference)
    ? reference
    : posix.join(posix.dirname(mapPath), reference);
}

/** `packageRoot` is the unpacked archive; `packedFiles` its paths as the pack report lists them. */
export async function findSourceMapSourceFailures(
  packageRoot: string,
  packedFiles: ReadonlySet<string>,
): Promise<readonly string[]> {
  const failures: string[] = [];
  for (const path of [...packedFiles].sort()) {
    if (!path.endsWith('.map')) continue;
    let map: unknown;
    try {
      map = JSON.parse(await readFile(resolve(packageRoot, path), 'utf8'));
    } catch {
      failures.push(`${path} is not in the archive, or is not JSON`);
      continue;
    }
    // JSON alone is no map: `null`, or a map of sections, has no list to read, and passing it
    // would call every source of the file found.
    if (!isRecord(map) || !Array.isArray(map['sources'])) {
      failures.push(`${path} has no list of sources`);
      continue;
    }
    const sources: readonly unknown[] = map['sources'];
    const carried: readonly unknown[] = Array.isArray(map['sourcesContent'])
      ? map['sourcesContent']
      : [];
    const root = typeof map['sourceRoot'] === 'string' ? map['sourceRoot'] : '';
    const lost = sources.filter(
      (source, index) =>
        typeof carried[index] !== 'string' && !packedFiles.has(archivePath(path, root, source)),
    );
    if (lost.length > 0) {
      failures.push(
        `${path} names ${String(lost.length)} of ${String(sources.length)} sources that it does ` +
          `not carry and the archive does not hold, the first ${String(lost[0])}`,
      );
    }
  }
  return failures;
}
