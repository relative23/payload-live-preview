import { afterEach, describe, expect, it } from 'vitest';
import {
  sanitizeHtml,
  setSanitizerDocument,
  type SanitizeOptions,
  type SanitizerDocument,
} from '@security/sanitizer';

const admit = (tag: string, attribute: string): SanitizeOptions => ({
  additionalAllowedTags: [tag],
  additionalAllowedAttributes: { [tag]: [attribute] },
});

afterEach(() => {
  setSanitizerDocument(null);
});

describe('sanitizeHtml settles on a fixed point', () => {
  // Unwrapping an unknown tag can leave an `a` inside an `a`, which no parser
  // produces: the consumer's `innerHTML` would rebuild it as something else.
  it.each([
    [
      "<p><a><summary href=''><script>alert(1)</script>'><table><a>",
      "<p><a></a></p><a>'&gt;</a><a></a><table></table>",
    ],
    ['<p><li><table><li>', '<p></p><li></li><li></li><table></table>'],
    ['<p><li><summary><li>', '<p></p><li></li><li></li>'],
  ])('hands back the re-parsed form of %j', (input, expected) => {
    expect(sanitizeHtml(input)).toBe(expected);
    expect(sanitizeHtml(expected)).toBe(expected);
  });

  it('parses canonical markup once and rewritten markup twice', () => {
    let parses = 0;
    setSanitizerDocument({
      createElement: (tagName) => {
        parses += 1;
        return document.createElement(tagName) as HTMLTemplateElement;
      },
    });
    expect(sanitizeHtml('<p>x</p>')).toBe('<p>x</p>');
    expect(parses).toBe(1);
    parses = 0;
    expect(sanitizeHtml('<P onclick="x">y</P>')).toBe('<p>y</p>');
    expect(parses).toBe(2);
  });

  it('returns nothing, after six passes, when a document never writes the same twice', () => {
    let written = 0;
    const writer = {
      append: () => undefined,
      firstChild: null,
      get innerHTML(): string {
        written += 1;
        return `<p>${String(written)}</p>`;
      },
    };
    const content = {
      childNodes: [],
      firstChild: null,
      ownerDocument: { createElement: () => writer },
    } as unknown as ParentNode;
    setSanitizerDocument({ createElement: () => ({ innerHTML: '', content }) });
    expect(sanitizeHtml('<p>x</p>')).toBe('');
    expect(written).toBe(6);
  });
});

describe('sanitizeHtml — the `is` attribute', () => {
  it('is emptied: a parsed element writes its value back once the attribute is gone', () => {
    expect(sanitizeHtml('<p is="x-evil">x</p>')).toBe('<p is="">x</p>');
    expect(sanitizeHtml('<p IS="x-evil">x</p>', admit('p', 'is'))).toBe('<p is="">x</p>');
  });
});

describe('sanitizeHtml — URLs in attributes an option admits', () => {
  it.each(['action', 'formaction', 'ping'])('checks %s like href', (attribute) => {
    const options = admit('span', attribute);
    expect(sanitizeHtml(`<span ${attribute}="javascript:alert(1)">x</span>`, options)).toBe(
      '<span>x</span>',
    );
    expect(sanitizeHtml(`<span ${attribute}="/save">x</span>`, options)).toBe(
      `<span ${attribute}="/save">x</span>`,
    );
  });

  it('refuses a ping list with one unsafe target and keeps a list of safe ones', () => {
    const options = admit('a', 'ping');
    expect(sanitizeHtml('<a ping="/one  javascript:alert(1)">x</a>', options)).toBe('<a>x</a>');
    expect(sanitizeHtml('<a ping=" /one  /two ">x</a>', options)).toBe(
      '<a ping=" /one  /two ">x</a>',
    );
  });

  it('refuses a srcset candidate whose scheme is spelled across a gap', () => {
    expect(sanitizeHtml('<img srcset="java script:alert(1) 2x">')).toBe('<img>');
    expect(sanitizeHtml('<img srcset="/a.png 1x, /b.png 2x">')).toBe(
      '<img srcset="/a.png 1x, /b.png 2x">',
    );
  });
});

describe('sanitizeHtml — links to another origin', () => {
  it.each(['/\\evil.example', '\\\\evil.example', '/\t/evil.example'])(
    'hardens %j, which the browser opens on another host',
    (href) => {
      const html = sanitizeHtml(`<a href="${href}" target="_blank" rel="opener">x</a>`);
      expect(html).toContain('rel="noopener noreferrer"');
      expect(html).not.toContain('rel="opener"');
    },
  );
});

describe('setSanitizerDocument', () => {
  const SLOT = Symbol.for('payload-live-preview.sanitizer-document');

  it('holds on the realm, where every entry and module format of the package looks', () => {
    const doc: SanitizerDocument = {
      createElement: (tagName) => document.createElement(tagName) as HTMLTemplateElement,
    };
    setSanitizerDocument(doc);
    expect((globalThis as Record<symbol, unknown>)[SLOT]).toBe(doc);
    setSanitizerDocument(null);
    expect((globalThis as Record<symbol, unknown>)[SLOT]).toBeUndefined();
  });
});
