/**
 * Smoke-test the exact archive npm would publish.
 *
 * The gate runs after `npm run build` against isolated consumers outside the
 * repository tree, so an entry that only works from maintainer `node_modules`
 * fails here. Peer-free entries are tested without optional peers; codegen and
 * its types use a separate consumer that installs the reviewed ts-morph peer.
 */

import { cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, resolve } from 'node:path';
import { checkApiReports, collectTypedApiEntries, type TypedApiEntry } from './api-contracts';
import { parsePackageArtifactArguments } from './package-artifact';
import {
  finalizePackageArtifact,
  findStaticArchiveFailures,
  inspectPackedManifest,
  resolvePackageArchive,
} from './package-smoke-archive';
import {
  bootstrapDeclaredPeersStrictly,
  initializeConsumer,
  installStrictly,
  probeLocalDependency,
  probeUnavailableDependencies,
} from './package-smoke-consumer';
import { checkPackedImportSmokes, writeVirtualModuleLoader } from './package-smoke-imports';
import { checkPackedInit } from './package-smoke-init';
import {
  CODEGEN_EXPORT_NAMES,
  PEER_REQUIRED_EXPORT_NAMES,
  findPackedContentFailures,
  findPackedTargetFailures,
} from './package-smoke-manifest';
import { findBillOfMaterialsFailures } from './package-smoke-sbom';
import { findSourceMapSourceFailures } from './package-smoke-source-maps';
import {
  readReviewedPeerVersion,
  readReviewedTsMorphVersion,
  verifyRepositoryPreconditions,
} from './package-smoke-repository';
import {
  API_EXTRACTOR_CONFIG,
  API_REPORT_FOLDER,
  detailFor,
  isRecord,
  ROOT,
  run,
} from './package-smoke-support';
import {
  checkPackedPayloadPluginTypeContracts,
  checkPackedTypeContracts,
} from './package-smoke-types';
import { checkDeclaredValuesExist } from './package-smoke-values';
import { findForbiddenPackageLifecycleScripts } from './release-contracts';

const PAYLOAD_PLUGIN_TYPE_VERSIONS = ['3.90.0'] as const;

async function createPayloadPluginTypeConsumer(options: {
  readonly archiveDirectory: string;
  readonly consumer: string;
  readonly packageArchive: string;
  readonly version: (typeof PAYLOAD_PLUGIN_TYPE_VERSIONS)[number];
}): Promise<void> {
  await initializeConsumer(options.consumer);
  const packageInstall = installStrictly(options.consumer, [options.packageArchive]);
  if (packageInstall.status !== 0) {
    throw new Error(
      `installing the packed archive for Payload ${options.version} type compatibility failed:\n${detailFor(packageInstall)}`,
    );
  }

  await mkdir(options.archiveDirectory, { recursive: true });
  const packedPayload = run(
    'npm',
    [
      'pack',
      '--ignore-scripts',
      '--json',
      '--pack-destination',
      options.archiveDirectory,
      `payload@${options.version}`,
    ],
    options.consumer,
  );
  if (packedPayload.status !== 0) {
    throw new Error(
      `packing Payload ${options.version} without lifecycle scripts failed:\n${detailFor(packedPayload)}`,
    );
  }

  let reportValue: unknown;
  try {
    reportValue = JSON.parse(packedPayload.stdout);
  } catch (error) {
    throw new Error(`npm pack returned malformed JSON for Payload ${options.version}`, {
      cause: error,
    });
  }
  const reports = Array.isArray(reportValue)
    ? reportValue
    : isRecord(reportValue)
      ? Object.values(reportValue)
      : [];
  if (reports.length !== 1 || !isRecord(reports[0])) {
    throw new Error(`npm pack returned no unique report for Payload ${options.version}`);
  }
  const report = reports[0];
  if (report['name'] !== 'payload' || report['version'] !== options.version) {
    throw new Error(
      `npm pack resolved Payload ${options.version} as ${String(report['name'])}@${String(report['version'])}`,
    );
  }
  const filename = report['filename'];
  if (typeof filename !== 'string' || filename.length === 0 || basename(filename) !== filename) {
    throw new Error(`npm pack returned an unsafe filename for Payload ${options.version}`);
  }

  const payloadRoot = resolve(options.consumer, 'node_modules/payload');
  await mkdir(payloadRoot, { recursive: true });
  const extract = run(
    'tar',
    [
      '-xzf',
      resolve(options.archiveDirectory, filename),
      '-C',
      payloadRoot,
      '--strip-components=1',
    ],
    options.consumer,
  );
  if (extract.status !== 0) {
    throw new Error(
      `extracting Payload ${options.version} for type compatibility failed:\n${detailFor(extract)}`,
    );
  }

  const manifestValue: unknown = JSON.parse(
    await readFile(resolve(payloadRoot, 'package.json'), 'utf8'),
  );
  if (
    !isRecord(manifestValue) ||
    manifestValue['name'] !== 'payload' ||
    manifestValue['version'] !== options.version
  ) {
    throw new Error(`extracted Payload ${options.version} manifest does not match its pack report`);
  }
}

async function main(): Promise<void> {
  const options = parsePackageArtifactArguments(process.argv.slice(2));
  const temporaryRoot = await mkdtemp(resolve(tmpdir(), 'payload-live-preview-package-smoke-'));
  const failures: string[] = [];

  try {
    const { identity, failures: repositoryFailures } = await verifyRepositoryPreconditions(
      temporaryRoot,
      options.sourceCommit,
    );
    failures.push(...repositoryFailures);

    const { evidence, tarball, suppliedManifest } = await resolvePackageArchive(
      options,
      temporaryRoot,
      identity,
    );
    const packedFiles = new Set(evidence.files.map((file) => file.path));
    failures.push(...(await findPackedContentFailures(packedFiles)));

    const inspectedManifest = await inspectPackedManifest(temporaryRoot, tarball);
    const typedApiEntries = collectTypedApiEntries(inspectedManifest);
    failures.push(...findStaticArchiveFailures(tarball, typedApiEntries));

    const consumer = resolve(temporaryRoot, 'runtime-consumer');
    await initializeConsumer(consumer);
    const install = installStrictly(consumer, [tarball]);
    if (install.status !== 0) {
      throw new Error(`installing the packed archive failed:\n${detailFor(install)}`);
    }
    const resolutionProbe = probeUnavailableDependencies(consumer, [
      'astro',
      'payload',
      'ts-morph',
      'tsx',
      'typescript',
    ]);
    if (resolutionProbe.status !== 0) {
      throw new Error(
        `peer-free consumer inherited a maintainer dependency:\n${detailFor(resolutionProbe)}`,
      );
    }

    const packageRoot = resolve(consumer, 'node_modules/payload-live-preview');
    // Read in the installed archive: the publish job has the archive and no build of its own.
    failures.push(...(await findBillOfMaterialsFailures(packageRoot, packedFiles)));
    failures.push(...(await findSourceMapSourceFailures(packageRoot, packedFiles)));
    const manifestValue: unknown = JSON.parse(
      await readFile(resolve(packageRoot, 'package.json'), 'utf8'),
    );
    if (!isRecord(manifestValue) || typeof manifestValue['name'] !== 'string') {
      throw new Error('packed package.json is malformed');
    }
    for (const path of findForbiddenPackageLifecycleScripts(manifestValue)) {
      failures.push(`packed manifest exposes forbidden consumer lifecycle hook: ${path}`);
    }
    const packageName = manifestValue['name'];

    const payloadTypeArchives = resolve(temporaryRoot, 'payload-plugin-type-archives');
    const payload3TypeConsumer = resolve(temporaryRoot, 'payload-3.90.0-type-consumer');
    await createPayloadPluginTypeConsumer({
      archiveDirectory: payloadTypeArchives,
      consumer: payload3TypeConsumer,
      packageArchive: tarball,
      version: '3.90.0',
    });

    const peerDependencies = manifestValue['peerDependencies'];
    if (!isRecord(peerDependencies) || typeof peerDependencies['ts-morph'] !== 'string') {
      throw new Error('packed manifest does not declare the ts-morph codegen peer');
    }
    const lockedTsMorphVersion = await readReviewedTsMorphVersion();

    const codegenConsumer = resolve(temporaryRoot, 'codegen-consumer');
    await initializeConsumer(codegenConsumer, { 'ts-morph': lockedTsMorphVersion });
    const codegenPeerInstall = bootstrapDeclaredPeersStrictly(codegenConsumer);
    if (codegenPeerInstall.status !== 0) {
      throw new Error(
        `installing the exact reviewed codegen peer failed:\n${detailFor(codegenPeerInstall)}`,
      );
    }
    const codegenInstall = installStrictly(codegenConsumer, [tarball]);
    if (codegenInstall.status !== 0) {
      throw new Error(
        `installing the packed archive with its declared codegen peer failed:\n${detailFor(codegenInstall)}`,
      );
    }
    const codegenPeerProbe = probeLocalDependency(codegenConsumer, 'ts-morph');
    if (codegenPeerProbe.status !== 0) {
      throw new Error(
        `codegen peer did not resolve from the isolated consumer:\n${detailFor(codegenPeerProbe)}`,
      );
    }
    const codegenLeakProbe = probeUnavailableDependencies(codegenConsumer, [
      'astro',
      'tsx',
      'typescript',
    ]);
    if (codegenLeakProbe.status !== 0) {
      throw new Error(
        `codegen consumer inherited a maintainer dependency:\n${detailFor(codegenLeakProbe)}`,
      );
    }
    // The `./react` and `./vue` entries import their framework at module scope —
    // a hook cannot load one lazily — so they are imported here rather than in
    // the peer-free consumer, where they would rightly fail. The three
    // navigation entries add `svelte`; `next/navigation` comes from the loader.
    const peerConsumer = resolve(temporaryRoot, 'peer-consumer');
    await initializeConsumer(peerConsumer, {
      react: await readReviewedPeerVersion('react'),
      vue: await readReviewedPeerVersion('vue'),
      svelte: await readReviewedPeerVersion('svelte'),
      // `./nextjs/client` types its component with React's `ReactNode`.
      '@types/react': await readReviewedPeerVersion('@types/react'),
    });
    const hookPeerInstall = bootstrapDeclaredPeersStrictly(peerConsumer);
    if (hookPeerInstall.status !== 0) {
      throw new Error(
        `installing the exact reviewed hook peer failed:\n${detailFor(hookPeerInstall)}`,
      );
    }
    const peerInstall = installStrictly(peerConsumer, [tarball]);
    if (peerInstall.status !== 0) {
      throw new Error(
        `installing the packed archive with its declared hook peer failed:\n${detailFor(peerInstall)}`,
      );
    }

    // Node itself stays DOM-less. This consumer supplies jsdom only as an
    // explicit SSR document, so the Lexical smoke can distinguish no document,
    // per-call documents and the deprecated process-wide fallback.
    const lexicalConsumer = resolve(temporaryRoot, 'lexical-consumer');
    await initializeConsumer(lexicalConsumer, {
      jsdom: await readReviewedPeerVersion('jsdom'),
    });
    const lexicalDomInstall = bootstrapDeclaredPeersStrictly(lexicalConsumer);
    if (lexicalDomInstall.status !== 0) {
      throw new Error(
        `installing the exact reviewed Lexical smoke DOM failed:\n${detailFor(lexicalDomInstall)}`,
      );
    }
    const lexicalInstall = installStrictly(lexicalConsumer, [tarball]);
    if (lexicalInstall.status !== 0) {
      throw new Error(
        `installing the packed archive in the Lexical consumer failed:\n${detailFor(lexicalInstall)}`,
      );
    }
    const lexicalDomProbe = probeLocalDependency(lexicalConsumer, 'jsdom');
    if (lexicalDomProbe.status !== 0) {
      throw new Error(
        `Lexical smoke DOM did not resolve from the isolated consumer:\n${detailFor(lexicalDomProbe)}`,
      );
    }

    const codegenPackageRoot = resolve(codegenConsumer, 'node_modules/payload-live-preview');
    // Each entry's declarations are extracted, and its values loaded, where its
    // peers resolve: the codegen consumer has `ts-morph`, the peer consumer has
    // the frameworks the hooks type against, and everything else needs neither.
    const consumerForEntry = (entry: TypedApiEntry): string => {
      if (CODEGEN_EXPORT_NAMES.has(entry.exportName)) return codegenConsumer;
      if (PEER_REQUIRED_EXPORT_NAMES.has(entry.exportName)) return peerConsumer;
      return consumer;
    };
    const packageRootForEntry = (entry: TypedApiEntry): string =>
      resolve(consumerForEntry(entry), 'node_modules/payload-live-preview');

    // API Extractor reads a copy of the installed package that stands outside `node_modules`.
    // Inside it TypeScript takes the declaration chunks the entries share for an external
    // library, and a report prints `export { name }` where the signature belongs. The copy
    // sits in the consumer it came from, so the peers resolve as they do for the original.
    const reviewRoots = new Map<string, string>();
    for (const entry of typedApiEntries) {
      const home = consumerForEntry(entry);
      if (reviewRoots.has(home)) continue;
      const copy = resolve(home, 'api-review');
      await cp(resolve(home, 'node_modules/payload-live-preview'), copy, { recursive: true });
      reviewRoots.set(home, copy);
    }
    const reviewRootForEntry = (entry: TypedApiEntry): string =>
      reviewRoots.get(consumerForEntry(entry)) ?? packageRootForEntry(entry);

    const apiReportFailures = await checkApiReports({
      apiConfigPath: API_EXTRACTOR_CONFIG,
      entries: typedApiEntries,
      packageRootForEntry: reviewRootForEntry,
      reportFolder: API_REPORT_FOLDER,
      reportTempFolder: resolve(temporaryRoot, 'api-extractor-temp'),
      typescriptCompilerFolder: resolve(ROOT, 'node_modules/typescript'),
      updateReports: options.updateApiReports,
    });
    for (const failure of apiReportFailures) {
      failures.push(`API Extractor: ${failure}`);
    }
    const declaredValueFailures = await checkDeclaredValuesExist({
      targets: typedApiEntries.map((entry) => ({ entry, consumer: consumerForEntry(entry) })),
      packageName,
      loader: await writeVirtualModuleLoader(consumer),
    });
    for (const failure of declaredValueFailures) {
      failures.push(`declared values: ${failure}`);
    }

    failures.push(...(await findPackedTargetFailures(manifestValue, packageRoot, packedFiles)));
    failures.push(
      ...(await checkPackedImportSmokes({
        consumer,
        codegenConsumer,
        lexicalConsumer,
        peerConsumer,
        codegenPackageRoot,
        packageName,
        manifestValue,
      })),
    );
    failures.push(...(await checkPackedInit(consumer, String(manifestValue['version']))));
    failures.push(
      ...(await checkPackedTypeContracts({
        runtime: consumer,
        codegen: codegenConsumer,
        packageName,
      })),
    );
    failures.push(
      ...(await checkPackedPayloadPluginTypeContracts({
        payload3: payload3TypeConsumer,
        packageName,
      })),
    );

    if (failures.length > 0) {
      for (const failure of failures) console.error(`FAIL ${failure}`);
      throw new Error(`packed-package gate failed with ${String(failures.length)} violation(s)`);
    }

    console.log(
      `[package] PASS ${String(evidence.files.length)} packed files; publint, ATTW, ${String(typedApiEntries.length)} API reports, isolated script-free strict installs, peer-free and explicit-peer ESM/CJS, every declared value present at runtime, exact Payload 3.90.0 plugin types, DOM-less Lexical sanitizer contexts, CLI, and positive/negative strict NodeNext types verified`,
    );

    await finalizePackageArtifact({
      artifactDirectory: options.artifactDirectory,
      evidence,
      identity,
      suppliedManifest,
      tarball,
      temporaryRoot,
    });
  } finally {
    await rm(temporaryRoot, { recursive: true, force: true });
  }
}

await main();
