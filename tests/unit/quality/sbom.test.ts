/**
 * The bill of materials is written from `package.json` alone, so a manifest in, a document out
 * is the whole contract. The expected document is written out: a field that moves is seen here.
 */
import { describe, expect, it } from 'vitest';
import {
  billOfMaterials,
  packageOf,
  packagesFromOutside,
  type SbomManifest,
} from '../../../scripts/build-sbom';

const manifest: SbomManifest = {
  name: 'demo',
  version: '1.2.3',
  description: 'A demo.',
  license: 'MIT',
  author: 'someone',
  repository: { url: 'git+https://example.test/someone/demo.git' },
  bugs: { url: 'https://example.test/someone/demo/issues' },
  peerDependencies: { vue: '>=3.3', astro: '>=7.2.8 <8.0.0' },
  peerDependenciesMeta: { vue: { optional: true }, astro: { optional: true } },
};

const outside = (name: string, property: string, value: string): unknown => ({
  type: 'library',
  'bom-ref': `pkg:npm/${name}`,
  name,
  scope: 'optional',
  purl: `pkg:npm/${name}`,
  properties: [{ name: `payload-live-preview:${property}`, value }],
});

describe('the bill of materials', () => {
  it('names the package as the one component in the archive, and what a project brings', () => {
    const supplier = { name: 'someone', url: ['https://example.test/someone/demo'] };
    // 2026-01-02T03:04:05Z in seconds.
    expect(billOfMaterials(manifest, 1_767_323_045)).toEqual({
      $schema: 'http://cyclonedx.org/schema/bom-1.6.schema.json',
      bomFormat: 'CycloneDX',
      specVersion: '1.6',
      serialNumber: 'urn:uuid:f805da35-e751-5c2d-ac6b-a652ed427716',
      version: 1,
      metadata: {
        timestamp: '2026-01-02T03:04:05Z',
        lifecycles: [{ phase: 'build' }],
        supplier,
        component: {
          type: 'library',
          'bom-ref': 'pkg:npm/demo@1.2.3',
          supplier,
          name: 'demo',
          version: '1.2.3',
          description: 'A demo.',
          licenses: [{ license: { id: 'MIT' } }],
          purl: 'pkg:npm/demo@1.2.3',
          externalReferences: [
            { type: 'vcs', url: 'https://example.test/someone/demo' },
            { type: 'issue-tracker', url: 'https://example.test/someone/demo/issues' },
            {
              type: 'security-contact',
              url: 'https://example.test/someone/demo/security/advisories/new',
            },
            {
              type: 'documentation',
              url: 'https://example.test/someone/demo/blob/main/SECURITY.md',
            },
            { type: 'distribution', url: 'https://registry.npmjs.org/demo/-/demo-1.2.3.tgz' },
          ],
        },
        properties: [
          {
            name: 'payload-live-preview:contents',
            value:
              'The archive holds this package alone: it installs no dependency and bundles no third-party code. The components listed are not in it: optional peers a project installs itself, in the range named, and packages of the framework an adapter is loaded by.',
          },
        ],
      },
      components: [
        outside('astro', 'peer-range', '>=7.2.8 <8.0.0'),
        outside('h3', 'provided-by', 'the Nuxt application the module is loaded in'),
        outside('next', 'provided-by', 'the Next.js application the adapter is loaded in'),
        outside('nuxt', 'provided-by', 'the Nuxt application the module is loaded in'),
        outside('vue', 'peer-range', '>=3.3'),
      ],
      dependencies: [
        {
          ref: 'pkg:npm/demo@1.2.3',
          dependsOn: ['pkg:npm/astro', 'pkg:npm/h3', 'pkg:npm/next', 'pkg:npm/nuxt', 'pkg:npm/vue'],
        },
        { ref: 'pkg:npm/astro', dependsOn: [] },
        { ref: 'pkg:npm/h3', dependsOn: [] },
        { ref: 'pkg:npm/next', dependsOn: [] },
        { ref: 'pkg:npm/nuxt', dependsOn: [] },
        { ref: 'pkg:npm/vue', dependsOn: [] },
      ],
    });
  });

  it('is not written for a package that installs a dependency', () => {
    expect(() =>
      billOfMaterials({ ...manifest, dependencies: { 'left-pad': '^1.3.0' } }, 1_767_323_045),
    ).toThrow(
      'build-sbom: the bill is written for a package without dependencies, and package.json names left-pad. Give each a component with its version before it ships.',
    );
  });

  it('is not written with a peer a project has to install', () => {
    expect(() =>
      billOfMaterials({ ...manifest, peerDependenciesMeta: { vue: { optional: true } } }, 1),
    ).toThrow(
      'build-sbom: the peer astro is not optional, and the bill lists the peers as optional. Say in the bill what a project has to install before the peer becomes required.',
    );
  });

  it('counts the package, its peers and the host frameworks as what comes from outside', () => {
    expect([...packagesFromOutside(manifest)].sort()).toEqual([
      'astro',
      'demo',
      'h3',
      'next',
      'nuxt',
      'vue',
    ]);
  });

  it('reads the package off an entry of it', () => {
    expect(packageOf('react-dom/server')).toBe('react-dom');
    expect(packageOf('@scope/name/entry/deep')).toBe('@scope/name');
    expect(packageOf('vue')).toBe('vue');
  });
});
