import { describe, expect, it } from 'vitest';
import { CODEMODS, migrateSource } from '@migrate/index';
import * as clientEntry from '@/client-entry';
import * as rootEntry from '@/index';

/**
 * `payload-live-preview/client` is the one browser entry since 3.0 (ADR 0007,
 * row 46): `/plugins` and `/structural` moved into it whole, and `/core` with
 * every name that runs in a browser. What `/core` also exported for a server
 * (the binding helpers, the CSP helpers, the authorization guard) is on the
 * root alone, so its codemod decides by the names a declaration takes.
 */

const CORE = { only: ['move-core-entry'] };

describe('the entries that moved into `/client` whole', () => {
  it.each([
    [
      'move-plugins-entry',
      "import { PluginManager, type LivePreviewPlugin } from 'payload-live-preview/plugins';\nconst lazy = await import('payload-live-preview/plugins');\nexport * from 'payload-live-preview/plugins';\n",
      "import { PluginManager, type LivePreviewPlugin } from 'payload-live-preview/client';\nconst lazy = await import('payload-live-preview/client');\nexport * from 'payload-live-preview/client';\n",
    ],
    [
      'move-structural-entry',
      'import { morphElement, type MorphOptions } from "payload-live-preview/structural";\n',
      'import { morphElement, type MorphOptions } from "payload-live-preview/client";\n',
    ],
  ])('%s rewrites the specifier alone', (id, src, expected) => {
    const { output, conflicts, edits } = migrateSource(src, { only: [id] });

    expect(conflicts).toEqual([]);
    expect(output).toBe(expected);
    expect(edits.map((edit) => edit.codemod)).toEqual([id]);
    expect(migrateSource(output, { only: [id] }).output).toBe(output);
  });
});

describe('move-core-entry: where a declaration goes', () => {
  it.each([
    [
      'browser names, to `/client`',
      "import { initLivePreview, createDocumentSession, type DocumentSession } from 'payload-live-preview/core';\n",
      "import { initLivePreview, createDocumentSession, type DocumentSession } from 'payload-live-preview/client';\n",
    ],
    [
      'only server names, to the root',
      "import { bind, generateCspNonce } from 'payload-live-preview/core';\nimport type { FieldName } from 'payload-live-preview/core';\n",
      "import { bind, generateCspNonce } from 'payload-live-preview';\nimport type { FieldName } from 'payload-live-preview';\n",
    ],
    [
      'a renamed binding, by the name the entry exports',
      "import { bind as attributes } from 'payload-live-preview/core';\nexport { sanitizeHtml as clean } from 'payload-live-preview/core';\n",
      "import { bind as attributes } from 'payload-live-preview';\nexport { sanitizeHtml as clean } from 'payload-live-preview/client';\n",
    ],
    [
      'what takes no name at all, to `/client`',
      "import 'payload-live-preview/core';\nrequire('payload-live-preview/core');\nawait import('payload-live-preview/core');\nimport('payload-live-preview/core');\n",
      "import 'payload-live-preview/client';\nrequire('payload-live-preview/client');\nawait import('payload-live-preview/client');\nimport('payload-live-preview/client');\n",
    ],
    [
      'a destructured `require()`, by the names its pattern takes',
      "const { bind, buildFrameAncestors: frame, 'bindByPath': byPath } = require('payload-live-preview/core');\nconst { initLivePreview, OriginDetector: Detector } = require('payload-live-preview/core');\n",
      "const { bind, buildFrameAncestors: frame, 'bindByPath': byPath } = require('payload-live-preview');\nconst { initLivePreview, OriginDetector: Detector } = require('payload-live-preview/client');\n",
    ],
    [
      'a destructured `import()` of a server name, to the root',
      "const { generateCspNonce } = await import('payload-live-preview/core');\nexport const { bind } = await (import('payload-live-preview/core'));\n",
      "const { generateCspNonce } = await import('payload-live-preview');\nexport const { bind } = await (import('payload-live-preview'));\n",
    ],
    [
      'a name read off the call, by that name',
      "const bind = require('payload-live-preview/core').bind;\nconst start = (await import('payload-live-preview/core')).initLivePreview;\n",
      "const bind = require('payload-live-preview').bind;\nconst start = (await import('payload-live-preview/client')).initLivePreview;\n",
    ],
    [
      'a name that holds the module, by the members read off it',
      "import * as server from 'payload-live-preview/core';\nimport * as browser from 'payload-live-preview/core';\nconst held = require('payload-live-preview/core');\nexport const attrs = server.bind('title');\nexport type Name = server.FieldName;\nexport const session = browser.createDocumentSession;\nexport const nonce = held.generateCspNonce();\n",
      "import * as server from 'payload-live-preview';\nimport * as browser from 'payload-live-preview/client';\nconst held = require('payload-live-preview');\nexport const attrs = server.bind('title');\nexport type Name = server.FieldName;\nexport const session = browser.createDocumentSession;\nexport const nonce = held.generateCspNonce();\n",
    ],
    [
      'a name that holds the module, without what an inner name of the same spelling reads',
      "import * as preview from 'payload-live-preview/core';\nexport const attrs = preview.bind('title');\nexport function inner(preview: { initLivePreview: () => void }) {\n  preview.initLivePreview();\n}\n",
      "import * as preview from 'payload-live-preview';\nexport const attrs = preview.bind('title');\nexport function inner(preview: { initLivePreview: () => void }) {\n  preview.initLivePreview();\n}\n",
    ],
    [
      'a type that names the module, by the name it takes',
      "type Scope = import('payload-live-preview/core').AuthorizedPreviewPayloadScope;\ntype Session = import('payload-live-preview/core').DocumentSession;\n",
      "type Scope = import('payload-live-preview').AuthorizedPreviewPayloadScope;\ntype Session = import('payload-live-preview/client').DocumentSession;\n",
    ],
  ])('sends %s', (_label, src, expected) => {
    const { output, conflicts } = migrateSource(src, CORE);

    expect(conflicts).toEqual([]);
    expect(output).toBe(expected);
    expect(migrateSource(output, CORE).output).toBe(output);
  });

  it('leaves a declaration that mixes both and says which name goes where', () => {
    const src =
      "import { OriginDetector } from 'payload-live-preview/core';\nimport { initLivePreview, bind, type FieldName } from 'payload-live-preview/core';\n";

    const { output, conflicts } = migrateSource(src, CORE);

    expect(output).toBe(
      "import { OriginDetector } from 'payload-live-preview/client';\nimport { initLivePreview, bind, type FieldName } from 'payload-live-preview/core';\n",
    );
    expect(conflicts).toEqual([
      {
        codemod: 'move-core-entry',
        reason:
          '`payload-live-preview/core` is gone and its names are in two entries now: take initLivePreview from `payload-live-preview/client` and bind, FieldName from `payload-live-preview`',
        line: 2,
      },
    ]);
  });

  it.each([
    [
      'a destructured `require()`',
      "const { initLivePreview, bindByPath } = require('payload-live-preview/core');\n",
      'take initLivePreview from `payload-live-preview/client` and bindByPath from `payload-live-preview`',
    ],
    [
      'a destructured `import()`',
      "const { OriginDetector, generateCspNonce: nonce } = await import('payload-live-preview/core');\n",
      'take OriginDetector from `payload-live-preview/client` and generateCspNonce from `payload-live-preview`',
    ],
    [
      'a name that holds the module',
      "import * as preview from 'payload-live-preview/core';\nexport const both = [preview.initLivePreview, preview.bind, preview.bind('title')];\n",
      'take initLivePreview from `payload-live-preview/client` and bind from `payload-live-preview`',
    ],
  ])('leaves %s that mixes both and says which name goes where', (_label, src, split) => {
    const { output, conflicts } = migrateSource(src, CORE);

    expect(output).toBe(src);
    expect(conflicts).toEqual([
      {
        codemod: 'move-core-entry',
        reason: `\`payload-live-preview/core\` is gone and its names are in two entries now: ${split}`,
        line: 1,
      },
    ]);
  });

  it.each([
    ['a re-export of everything', "export * from 'payload-live-preview/core';\n"],
    [
      'a pattern with a rest',
      "const { initLivePreview, ...rest } = require('payload-live-preview/core');\n",
    ],
    [
      'a pattern with a computed key',
      "const { [process.env.NAME]: taken } = require('payload-live-preview/core');\n",
    ],
    [
      'a name nothing in the script reads',
      "import * as preview from 'payload-live-preview/core';\n",
    ],
    [
      'a name that holds the module and is exported',
      "export const core = require('payload-live-preview/core');\nexport const start = core.initLivePreview;\n",
    ],
    [
      'an `import()` that is not awaited',
      "import('payload-live-preview/core').then((core) => core.bind('title'));\n",
    ],
    [
      'an `import()` that is not awaited and held in a name',
      "const task = import('payload-live-preview/core');\nexport const ready = task.then((core) => core.initLivePreview);\n",
    ],
    [
      'a name that is handed on',
      "import * as preview from 'payload-live-preview/core';\nexport default preview;\n",
    ],
    [
      'a name read by a computed key',
      "const preview = require('payload-live-preview/core');\nexport const pick = (key: string) => preview[key];\n",
    ],
    ['a call whose value is handed on', "use(await import('payload-live-preview/core'));\n"],
  ])('leaves %s, whose names cannot be read, and names both entries', (_label, src) => {
    const { output, conflicts } = migrateSource(src, CORE);

    expect(output).toBe(src);
    expect(conflicts).toEqual([
      {
        codemod: 'move-core-entry',
        reason:
          '`payload-live-preview/core` is gone and its names are in two entries now: this takes the module whole, so name `payload-live-preview/client`, or `payload-live-preview` for bind, bindByPath, buildFrameAncestors, createPreviewBindings, generateCspNonce, isAuthorizedPreviewContext and their types',
        line: 1,
      },
    ]);
  });

  it('lists a name that holds the module in a component file, whose template reads it too', () => {
    const src =
      "---\nimport { bind } from 'payload-live-preview/core';\nimport * as preview from 'payload-live-preview/core';\nconst session = preview.createDocumentSession;\n---\n<h1 {...preview.bind('title')}>Title</h1>\n";

    const { output, conflicts } = migrateSource(src, {
      ...CORE,
      fileName: 'src/pages/index.astro',
    });

    expect(output).toBe(
      "---\nimport { bind } from 'payload-live-preview';\nimport * as preview from 'payload-live-preview/core';\nconst session = preview.createDocumentSession;\n---\n<h1 {...preview.bind('title')}>Title</h1>\n",
    );
    expect(conflicts).toEqual([
      {
        codemod: 'move-core-entry',
        reason:
          '`payload-live-preview/core` is gone and its names are in two entries now: this takes the module whole, so name `payload-live-preview/client`, or `payload-live-preview` for bind, bindByPath, buildFrameAncestors, createPreviewBindings, generateCspNonce, isAuthorizedPreviewContext and their types',
        line: 3,
      },
    ]);
  });

  it('reads a CommonJS file as it reads a module', () => {
    const src =
      "const { bind } = require('payload-live-preview/core');\nconst preview = require('payload-live-preview/core');\nmodule.exports = { bind, nonce: preview.generateCspNonce };\n";

    const { output, conflicts } = migrateSource(src, { ...CORE, fileName: 'server.cjs' });

    expect(conflicts).toEqual([]);
    expect(output).toBe(
      "const { bind } = require('payload-live-preview');\nconst preview = require('payload-live-preview');\nmodule.exports = { bind, nonce: preview.generateCspNonce };\n",
    );
  });

  it.each([
    'bind',
    'bindByPath',
    'buildFrameAncestors',
    'createPreviewBindings',
    'generateCspNonce',
    'isAuthorizedPreviewContext',
  ])('sends %s to the root, where the entries have it and `/client` does not', (name) => {
    expect(name in rootEntry).toBe(true);
    expect(name in clientEntry).toBe(false);
    expect(
      migrateSource(`import { ${name} } from 'payload-live-preview/core';\n`, CORE).output,
    ).toBe(`import { ${name} } from 'payload-live-preview';\n`);
  });
});

describe('the three codemods: where they stand', () => {
  it('name row 46 and run with the other moved entry, before the codemods that read bindings', () => {
    const ids = CODEMODS.map((codemod) => codemod.id);

    expect(ids.slice(0, 4)).toEqual([
      'move-payload-entry',
      'move-core-entry',
      'move-plugins-entry',
      'move-structural-entry',
    ]);
    expect(CODEMODS.slice(1, 4).map((codemod) => codemod.ledgerEntry)).toEqual([46, 46, 46]);
  });
});
