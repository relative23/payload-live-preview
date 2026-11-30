/**
 * The software bill of materials the archive carries: `dist/sbom.cdx.json`, CycloneDX 1.6 in
 * JSON. The package installs no dependency and bundles no third-party code, so the bill has one
 * component that is in the archive, the package itself, and names what a project brings: the
 * optional peers with the range each is taken in, and the frameworks an adapter is loaded by.
 * Two gates hold it to that: the architecture rules refuse a source that imports a package the
 * bill does not name, and the package gate reads the same off the built files.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Where the bill lies in the archive, relative to the package root. */
export const SBOM_PATH = 'dist/sbom.cdx.json';

/** The fields of `package.json` the bill is written from. */
export interface SbomManifest {
  readonly name: string;
  readonly version: string;
  readonly description: string;
  readonly license: string;
  readonly author: string;
  readonly repository: { readonly url: string };
  readonly bugs: { readonly url: string };
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly peerDependencies?: Readonly<Record<string, string>>;
  readonly peerDependenciesMeta?: Readonly<Record<string, { readonly optional?: boolean }>>;
}

interface SbomComponent {
  readonly type: 'library';
  readonly 'bom-ref': string;
  readonly name: string;
  readonly scope: 'optional';
  readonly purl: string;
  readonly properties: readonly { readonly name: string; readonly value: string }[];
}

/**
 * Packages an adapter imports from the application it is loaded by, which is why they are no
 * peers: `next/navigation` in the Next.js navigation entry, and `#app` and `h3` in the files
 * the Nuxt module writes into the project.
 */
export const HOST_PROVIDED: Readonly<Record<string, string>> = {
  h3: 'the Nuxt application the module is loaded in',
  next: 'the Next.js application the adapter is loaded in',
  nuxt: 'the Nuxt application the module is loaded in',
};

/** Every package the archive expects from outside: the peers, the hosts, and its own entries. */
export function packagesFromOutside(manifest: SbomManifest): ReadonlySet<string> {
  return new Set([
    manifest.name,
    ...Object.keys(manifest.peerDependencies ?? {}),
    ...Object.keys(HOST_PROVIDED),
  ]);
}

/** `react-dom/server` and `@scope/name/entry` by the package that holds them. */
export function packageOf(specifier: string): string {
  const parts = specifier.split('/');
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? specifier);
}

/** The repository's address as a browser opens it: `git+https://…/name.git` without its wrapping. */
function repositoryUrl(manifest: SbomManifest): string {
  return manifest.repository.url.replace(/^git\+/, '').replace(/\.git$/, '');
}

/** A name-based identifier in the form of a UUID, so the same release gets the same serial number. */
function serialNumber(seed: string): string {
  const hex = createHash('sha256').update(seed).digest('hex');
  const variant = ((Number.parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16);
  return `urn:uuid:${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(18, 20)}-${hex.slice(20, 32)}`;
}

/** The bill for one release: `epochSeconds` is the commit's time, which the build already goes by. */
export function billOfMaterials(manifest: SbomManifest, epochSeconds: number): unknown {
  const installed = Object.keys(manifest.dependencies ?? {});
  if (installed.length > 0) {
    throw new Error(
      `build-sbom: the bill is written for a package without dependencies, and package.json names ${installed.join(', ')}. ` +
        'Give each a component with its version before it ships.',
    );
  }
  const ref = `pkg:npm/${manifest.name}@${manifest.version}`;
  const repository = repositoryUrl(manifest);
  const supplier = { name: manifest.author, url: [repository] };
  const timestamp = new Date(epochSeconds * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const peers: SbomComponent[] = Object.entries(manifest.peerDependencies ?? {})
    .sort(([left], [right]) => (left < right ? -1 : 1))
    .map(([name, range]) => {
      if (manifest.peerDependenciesMeta?.[name]?.optional !== true) {
        throw new Error(
          `build-sbom: the peer ${name} is not optional, and the bill lists the peers as optional. ` +
            'Say in the bill what a project has to install before the peer becomes required.',
        );
      }
      return {
        type: 'library',
        'bom-ref': `pkg:npm/${name}`,
        name,
        scope: 'optional',
        purl: `pkg:npm/${name}`,
        properties: [{ name: 'payload-live-preview:peer-range', value: range }],
      };
    });
  const hosts: SbomComponent[] = Object.entries(HOST_PROVIDED).map(([name, host]) => ({
    type: 'library',
    'bom-ref': `pkg:npm/${name}`,
    name,
    scope: 'optional',
    purl: `pkg:npm/${name}`,
    properties: [{ name: 'payload-live-preview:provided-by', value: host }],
  }));
  const outside = [...peers, ...hosts].sort((left, right) => (left.name < right.name ? -1 : 1));
  return {
    $schema: 'http://cyclonedx.org/schema/bom-1.6.schema.json',
    bomFormat: 'CycloneDX',
    specVersion: '1.6',
    serialNumber: serialNumber(`${ref}@${timestamp}`),
    version: 1,
    metadata: {
      timestamp,
      lifecycles: [{ phase: 'build' }],
      supplier,
      component: {
        type: 'library',
        'bom-ref': ref,
        supplier,
        name: manifest.name,
        version: manifest.version,
        description: manifest.description,
        licenses: [{ license: { id: manifest.license } }],
        purl: ref,
        externalReferences: [
          { type: 'vcs', url: repository },
          { type: 'issue-tracker', url: manifest.bugs.url },
          { type: 'security-contact', url: `${repository}/security/advisories/new` },
          { type: 'documentation', url: `${repository}/blob/main/SECURITY.md` },
          {
            type: 'distribution',
            url: `https://registry.npmjs.org/${manifest.name}/-/${manifest.name}-${manifest.version}.tgz`,
          },
        ],
      },
      properties: [
        {
          name: 'payload-live-preview:contents',
          value:
            'The archive holds this package alone: it installs no dependency and bundles no third-party code. ' +
            'The components listed are not in it: optional peers a project installs itself, in the range named, ' +
            'and packages of the framework an adapter is loaded by.',
        },
      ],
    },
    components: outside,
    dependencies: [
      { ref, dependsOn: outside.map((component) => component['bom-ref']) },
      ...outside.map((component) => ({ ref: component['bom-ref'], dependsOn: [] })),
    ],
  };
}

/** `SOURCE_DATE_EPOCH` where the build sets it, the commit's time otherwise. */
function sourceDateEpoch(root: string): number {
  const fromEnv = process.env['SOURCE_DATE_EPOCH'];
  const text =
    fromEnv ??
    spawnSync('git', ['show', '-s', '--format=%ct', 'HEAD'], { cwd: root, encoding: 'utf8' })
      .stdout;
  const seconds = Number.parseInt(text.trim(), 10);
  if (!Number.isSafeInteger(seconds) || seconds <= 0) {
    throw new Error(
      'build-sbom: no source date. Set SOURCE_DATE_EPOCH to the commit time in seconds, or build inside the repository.',
    );
  }
  return seconds;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as SbomManifest;
  const target = resolve(root, SBOM_PATH);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(
    target,
    `${JSON.stringify(billOfMaterials(manifest, sourceDateEpoch(root)), null, 2)}\n`,
  );
  console.log(`[build-sbom] wrote ${SBOM_PATH}`);
}
