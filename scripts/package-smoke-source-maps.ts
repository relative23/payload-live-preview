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
    const sources: readonly unknown[] =
      isRecord(map) && Array.isArray(map['sources']) ? map['sources'] : [];
    const carried: readonly unknown[] =
      isRecord(map) && Array.isArray(map['sourcesContent']) ? map['sourcesContent'] : [];
    const lost = sources.filter(
      (source, index) =>
        typeof carried[index] !== 'string' &&
        !packedFiles.has(posix.join(posix.dirname(path), String(source))),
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
