import { describe, expect, it } from 'vitest';
import { lookup } from '@lexical/registry';
import { isLexicalContent, lexicalToHtml, lexicalToPlainText } from '@lexical/render';
import type { LexicalNode, LexicalRoot } from '@lexical/types';
import { makeRoot, paragraphWith } from './helpers';

const RAW = { sanitize: false } as const;

describe('isLexicalContent', () => {
  it('accepts a minimal Lexical root', () => {
    expect(isLexicalContent({ root: { children: [] } })).toBe(true);
  });

  it.each([null, undefined, 'string', 42, true, {}, { root: null }, { root: { children: 'no' } }])(
    'rejects %s',
    (value) => {
      expect(isLexicalContent(value)).toBe(false);
    },
  );
});

describe('lexicalToHtml — text formatting', () => {
  it.each([
    [0, 'plain'],
    [1, '<strong>plain</strong>'],
    [2, '<em>plain</em>'],
    [4, '<s>plain</s>'],
    [8, '<u>plain</u>'],
    [16, '<code>plain</code>'],
    [32, '<sub>plain</sub>'],
    [64, '<sup>plain</sup>'],
    [128, '<mark>plain</mark>'],
  ])('renders format=%i', (format, expected) => {
    const html = lexicalToHtml(paragraphWith({ type: 'text', text: 'plain', format }), RAW);
    expect(html).toBe(`<p>${expected}</p>`);
  });

  it('applies all formats together in a stable order', () => {
    const html = lexicalToHtml(
      paragraphWith({ type: 'text', text: 'x', format: 1 | 2 | 4 | 8 | 16 | 32 | 64 | 128 }),
      RAW,
    );
    for (const tag of ['strong', 'em', 'u', 's', 'code', 'sub', 'sup', 'mark']) {
      expect(html).toContain(`<${tag}>`);
    }
  });

  it('escapes html in text content', () => {
    const html = lexicalToHtml(paragraphWith({ type: 'text', text: '<script>x</script>' }), RAW);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
});

describe('lexicalToHtml — vanilla Lexical links', () => {
  it('renders safe external links with rel attrs', () => {
    const html = lexicalToHtml(
      paragraphWith({
        type: 'link',
        url: 'https://example.com',
        children: [{ type: 'text', text: 'click' }],
      }),
      RAW,
    );
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('target="_blank"');
  });

  it('drops links with unsafe URLs but preserves children', () => {
    const html = lexicalToHtml(
      paragraphWith({
        type: 'link',
        url: 'javascript:alert(1)',
        children: [{ type: 'text', text: 'bad' }],
      }),
      RAW,
    );
    expect(html).not.toContain('href="javascript');
    expect(html).toContain('bad');
  });

  it('honours title attribute', () => {
    const html = lexicalToHtml(
      paragraphWith({
        type: 'link',
        url: '/local',
        title: 'tooltip',
        children: [{ type: 'text', text: 'x' }],
      }),
      RAW,
    );
    expect(html).toContain('title="tooltip"');
  });

  it('autolink uses the same renderer', () => {
    const html = lexicalToHtml(
      paragraphWith({
        type: 'autolink',
        url: 'https://auto.example.com',
        children: [{ type: 'text', text: 'auto' }],
      }),
      RAW,
    );
    expect(html).toContain('href="https://auto.example.com"');
  });

  it('honours a non-blank explicit target', () => {
    const html = lexicalToHtml(
      paragraphWith({
        type: 'link',
        url: '/local',
        target: '_top',
        children: [{ type: 'text', text: 'x' }],
      }),
      RAW,
    );
    expect(html).toContain('target="_top"');
  });

  it('rewrites target=_blank to include noopener', () => {
    const html = lexicalToHtml(
      paragraphWith({
        type: 'link',
        url: '/local',
        target: '_blank',
        children: [{ type: 'text', text: 'x' }],
      }),
      RAW,
    );
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });
});

describe('lexicalToHtml — code-highlight', () => {
  it('renders inline code-highlight tokens with token class', () => {
    const html = lexicalToHtml(
      paragraphWith(
        { type: 'code-highlight', text: 'const', highlightType: 'keyword' },
        { type: 'text', text: ' x' },
      ),
      RAW,
    );
    expect(html).toContain('<span class="token-keyword">const</span>');
  });

  it('renders code-highlight without highlightType as plain span', () => {
    const html = lexicalToHtml(paragraphWith({ type: 'code-highlight', text: 'plain' }), RAW);
    expect(html).toContain('<span>plain</span>');
  });

  it('extracts text from nested code children', () => {
    const html = lexicalToHtml(
      makeRoot([
        {
          type: 'code',
          children: [
            { type: 'code-highlight', text: 'a' },
            { type: 'code-highlight', text: 'b' },
          ],
        },
      ]),
      RAW,
    );
    expect(html).toBe('<pre><code>ab</code></pre>');
  });

  it('reduces a language to a safe class fragment', () => {
    const html = lexicalToHtml(
      makeRoot([{ type: 'code', language: 'C++ "x"', children: [{ type: 'text', text: 'y' }] }]),
      RAW,
    );
    expect(html).toContain('class="language-c----x-"');
  });
});

describe('lexicalToHtml — fallback behaviour', () => {
  it('renders children for unknown block types', () => {
    const html = lexicalToHtml(
      makeRoot([{ type: 'unknown-thing', children: [{ type: 'text', text: 'salvaged' }] }]),
      RAW,
    );
    expect(html).toBe('salvaged');
  });

  it('returns empty string for unknown leaf nodes', () => {
    expect(lexicalToHtml(makeRoot([{ type: 'unknown-leaf' }]), RAW)).toBe('');
  });

  it('returns empty string for invalid input', () => {
    expect(lexicalToHtml({} as LexicalRoot)).toBe('');
  });
});

describe('lexicalToPlainText', () => {
  it('returns the concatenated text content', () => {
    const text = lexicalToPlainText(
      makeRoot([
        { type: 'paragraph', children: [{ type: 'text', text: 'one' }] },
        { type: 'paragraph', children: [{ type: 'text', text: 'two' }] },
      ]),
    );
    expect(text).toBe('one\ntwo');
  });

  it('renders linebreaks as \\n', () => {
    const text = lexicalToPlainText(
      paragraphWith(
        { type: 'text', text: 'a' },
        { type: 'linebreak' },
        { type: 'text', text: 'b' },
      ),
    );
    expect(text).toBe('a\nb');
  });

  it('returns empty string for invalid input', () => {
    expect(lexicalToPlainText({} as LexicalRoot)).toBe('');
  });
});

describe('lexicalToHtml & lexicalToPlainText — depth ceiling and cycle guards', () => {
  function nestedQuotes(levels: number, leafText: string): LexicalRoot {
    let node: { type: string; text?: string; children?: unknown[] } = {
      type: 'text',
      text: leafText,
    };
    for (let i = 0; i < levels; i += 1) {
      node = { type: 'quote', children: [node] };
    }
    return makeRoot([node]);
  }

  it('renders up to depth 256 and cuts deeper nodes off fail-closed without stack overflow', () => {
    const atLimit = lexicalToHtml(nestedQuotes(255, 'kept'), RAW);
    expect(atLimit).toContain('kept');
    expect((atLimit.match(/<blockquote>/g) ?? []).length).toBe(255);

    const overLimit = lexicalToHtml(nestedQuotes(256, 'dropped'), RAW);
    expect(overLimit).not.toContain('dropped');
    expect((overLimit.match(/<blockquote>/g) ?? []).length).toBe(256);

    const veryDeep = lexicalToHtml(nestedQuotes(2_000, 'never'), RAW);
    expect(veryDeep).not.toContain('never');
    expect((veryDeep.match(/<blockquote>/g) ?? []).length).toBe(256);

    expect(lexicalToPlainText(nestedQuotes(255, 'kept'))).toBe('kept');
    expect(lexicalToPlainText(nestedQuotes(256, 'dropped'))).toBe('');
    expect(lexicalToPlainText(nestedQuotes(2_000, 'never'))).toBe('');
  });

  it('breaks direct and indirect cycles while preserving legitimate shared DAG nodes', () => {
    const shared = { type: 'text', text: 'reused' };
    const dag = makeRoot([
      { type: 'paragraph', children: [shared, shared] },
      { type: 'paragraph', children: [shared] },
    ]);
    expect(lexicalToHtml(dag, RAW)).toBe('<p>reusedreused</p><p>reused</p>');
    expect(lexicalToPlainText(dag)).toBe('reusedreused\nreused');

    const selfLoop: { type: string; children: unknown[] } = { type: 'quote', children: [] };
    selfLoop.children.push({ type: 'text', text: 'ok' }, selfLoop);
    expect(lexicalToHtml(makeRoot([selfLoop as never]), RAW)).toBe('<blockquote>ok</blockquote>');
    expect(lexicalToPlainText(makeRoot([selfLoop as never]))).toBe('ok');

    const a: { type: string; children: unknown[] } = { type: 'quote', children: [] };
    const b: { type: string; children: unknown[] } = {
      type: 'quote',
      children: [{ type: 'text', text: 'inner' }, a],
    };
    a.children.push(b);
    expect(lexicalToHtml(makeRoot([a as never]), RAW)).toBe(
      '<blockquote><blockquote>inner</blockquote></blockquote>',
    );
    expect(lexicalToPlainText(makeRoot([a as never]))).toBe('inner');
  });

  it('caps depth and breaks cycles inside nested code node children while preserving DAGs', () => {
    const sharedGroup = {
      type: 'code-group',
      children: [{ type: 'code-highlight', text: 'x' }, { type: 'linebreak' }],
    };
    expect(
      lexicalToHtml(makeRoot([{ type: 'code', children: [sharedGroup, sharedGroup] }]), RAW),
    ).toBe('<pre><code>xx</code></pre>');

    const cyclic: { type: string; children: unknown[] } = { type: 'code', children: [] };
    cyclic.children.push({ type: 'code-highlight', text: 'a' }, cyclic);
    expect(lexicalToHtml(makeRoot([cyclic as never]), RAW)).toBe('<pre><code>a</code></pre>');

    let inner: { type: string; text?: string; children?: unknown[] } = {
      type: 'code-highlight',
      text: 'deep',
    };
    for (let i = 0; i < 300; i += 1) inner = { type: 'code-wrap', children: [inner] };
    expect(lexicalToHtml(makeRoot([{ type: 'code', children: [inner as never] }]), RAW)).toBe(
      '<pre><code></code></pre>',
    );
  });

  it('carries enclosing ancestors and depth from lexicalToHtml into code extraction', () => {
    const enclosingQuote: { type: string; children: unknown[] } = { type: 'quote', children: [] };
    const nestedCode: { type: string; children: unknown[] } = {
      type: 'code',
      children: [enclosingQuote],
    };
    const shared = { type: 'text', text: 's' };
    enclosingQuote.children.push({ type: 'text', text: 'a' }, shared, nestedCode);
    const cycleDoc = makeRoot([enclosingQuote, { type: 'code', children: [shared] }]);
    expect(lexicalToHtml(cycleDoc, RAW)).toBe(
      '<blockquote>as<pre><code></code></pre></blockquote><pre><code>s</code></pre>',
    );
    expect(lexicalToPlainText(cycleDoc)).toBe('as\ns');

    const wrapCode = (quoteLevels: number, leafText: string): LexicalRoot => {
      let node: { type: string; children: unknown[] } = {
        type: 'code',
        children: [{ type: 'code-highlight', text: leafText }],
      };
      for (let i = 0; i < quoteLevels; i += 1) node = { type: 'quote', children: [node] };
      return makeRoot([node]);
    };

    // 254 quotes place `code` at depth 255 and its child at depth 256 (kept in both renderers).
    const atLimit = wrapCode(254, 'kept');
    expect(lexicalToHtml(atLimit, RAW)).toContain('<pre><code>kept</code></pre>');
    expect(lexicalToPlainText(atLimit)).toBe('kept');

    // 255 quotes place `code` at depth 256 and its child at depth 257 (dropped in both renderers).
    const overLimit = wrapCode(255, 'dropped');
    expect(lexicalToHtml(overLimit, RAW)).not.toContain('dropped');
    expect(lexicalToPlainText(overLimit)).toBe('');

    // Direct codeRenderer invocation without a createContext() traversal state still works safely.
    const standalone = lookup('code');
    expect(standalone).toBeDefined();
    const stubContext = {
      renderChildren: () => '',
      resolveAlignment: () => undefined,
      resolveIndent: () => 0,
    };
    expect(standalone!({ type: 'code', text: 'direct' }, stubContext)).toBe(
      '<pre><code>direct</code></pre>',
    );
    expect(standalone!({ type: 'code' }, stubContext)).toBe('<pre><code></code></pre>');
    const standaloneCycle: { type: string; children: LexicalNode[] } = {
      type: 'code',
      children: [],
    };
    standaloneCycle.children.push({ type: 'code-highlight', text: 'ok' }, standaloneCycle);
    expect(standalone!(standaloneCycle, stubContext)).toBe('<pre><code>ok</code></pre>');
  });
});
