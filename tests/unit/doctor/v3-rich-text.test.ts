import { describe, expect, it } from 'vitest';
import {
  changesWithV3,
  formatV3Readiness,
  runV3Readiness,
  type V3Report,
} from '@doctor/v3-readiness';

/** A project held in memory. */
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

/** The places of the component's rule, as `file:line`. */
function places(report: V3Report): string[] {
  const row = report.rows.find((candidate) => candidate.rule.id === 'rich-text-document');
  return (row?.places ?? []).map((place) => `${place.file}:${String(place.line)}`);
}

/** An Astro file that imports the package's component under `name` and has `template` below. */
const page = (template: string[], name = 'RichText'): string =>
  [
    '---',
    `import ${name} from 'payload-live-preview/astro/RichText.astro';`,
    'const { block } = Astro.props;',
    '---',
    ...template,
  ].join('\n');

describe('pll doctor --v3: the package’s <RichText> in an Astro template (row 18)', () => {
  it('lists an element that hands the render no document, by the line of its tag', async () => {
    const report = await check({
      'src/blocks/RichText.astro': page([
        '<section class="prose">',
        '  <RichText value={block.content} field="content" class="prose" />',
        '</section>',
      ]),
    });

    expect(places(report)).toEqual(['blocks/RichText.astro:6']);
    expect(report.rows[0]?.rule).toMatchObject({ id: 'rich-text-document', row: 18 });
    expect(report.rows[0]?.places[0]?.call).toBe('RichText');
    expect(report.files).toBe(1);
    expect(report.unread).toEqual([]);
    expect(changesWithV3(report)).toBe(true);
  });

  it.each([
    ['a document', '<RichText value={block.content} document={dom} />'],
    ['the document by its own name', '<RichText value={block.content} {document} />'],
    ['requireDocument={false}', '<RichText value={block.content} requireDocument={false} />'],
    ['requireDocument alone', '<RichText value={block.content} requireDocument />'],
    ['a document in an object written in place', '<RichText {...{ value, document: dom }} />'],
  ])('leaves an element alone that passes %s', async (_what, element) => {
    const report = await check({ 'src/pages/index.astro': page([element]) });

    expect(report.rows).toEqual([]);
    expect(report.unread).toEqual([]);
  });

  it('reads an object written in place of the attributes, and lists the element it settles nothing for', async () => {
    const report = await check({
      'src/blocks/RichText.astro': page([
        '<RichText value={block.content} {...(field && { field })} class="prose" />',
      ]),
    });

    expect(places(report)).toEqual(['blocks/RichText.astro:5']);
  });

  it('names an element whose attributes come from somewhere else as not read', async () => {
    const report = await check({
      'src/pages/index.astro': page(['<RichText {...Astro.props} />', '<RichText {...rest} />']),
    });

    expect(report.rows).toEqual([]);
    expect(report.unread).toEqual([
      { file: 'pages/index.astro', line: 5, call: 'RichText' },
      { file: 'pages/index.astro', line: 6, call: 'RichText' },
    ]);
  });

  it('follows the name the file gives the component, over several lines and past a ">" inside a value', async () => {
    const report = await check({
      'src/pages/index.astro': page(
        [
          '<Prose',
          '  value={count > 1 ? block.long : block.short}',
          '  class="a > b"',
          '/>',
          '<Prose value={block.content} document={dom} />',
          '<ProseList items={items} />',
        ],
        'Prose',
      ),
    });

    expect(places(report)).toEqual(['pages/index.astro:5']);
  });

  it('does not take a word inside a value or a comment for the attribute or the element', async () => {
    const report = await check({
      'src/pages/index.astro': page([
        '<!-- <RichText value={old} /> -->',
        '<RichText value={block.document} class="document" title={`requireDocument`} />',
      ]),
    });

    expect(places(report)).toEqual(['pages/index.astro:6']);
  });

  it('is about the package’s component and no other of that name', async () => {
    const report = await check({
      'src/pages/index.astro': [
        '---',
        "import RichText from '../components/RichText.astro';",
        "import { lexicalToHtml } from 'payload-live-preview';",
        'const html = lexicalToHtml(block.content, { document: dom });',
        '---',
        '<RichText value={block.content} />',
      ].join('\n'),
    });

    expect(report.rows).toEqual([]);
    expect(report.files).toBe(1);
  });

  it('says what to write at the element', async () => {
    const report = await check({
      'src/blocks/RichText.astro': page(['<RichText value={block.content} />']),
    });

    expect(formatV3Readiness(report)).toBe(
      [
        'pll doctor --v3 — what 3.0 changes in src (ADR 0007)',
        '',
        'Row 18: `<RichText>` without a `document` throws `SanitizerEnvironmentError` in a server render; 2.x returns unsanitised markup with a warning',
        '  blocks/RichText.astro:5',
        '  Pass `document={…}` to the component, such as `parseHTML(…).document` of linkedom. `requireDocument={false}` keeps the 2.x behaviour.',
        '',
        '1 place(s) in 1 row(s); 1 file(s) use the package.',
        '',
      ].join('\n'),
    );
  });
});
