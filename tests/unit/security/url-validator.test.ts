import { describe, expect, it } from 'vitest';
import { isSafeUrl, isExternalHttpUrl, SAFE_URL_PROTOCOLS } from '@security/url-validator';

describe('isSafeUrl — allowed forms', () => {
  it.each([
    'http://localhost:3000',
    'https://example.com',
    'https://example.com:8080/path',
    'https://user:pass@example.com',
    'mailto:hello@example.com',
    'tel:+1234567890',
    '//example.com/path',
    '/absolute/path',
    './relative/path',
    '../parent/path',
    'plain/path',
    '#fragment',
    '?query=1',
  ])('returns true for %s', (input) => {
    expect(isSafeUrl(input)).toBe(true);
  });
});

describe('isSafeUrl — denied forms', () => {
  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'jAvAsCrIpT:alert(1)',
    ' javascript:alert(1)',
    '\tjavascript:alert(1)',
    'data:text/html,<script>',
    'Data:text/html,<script>',
    'vbscript:msgbox()',
    'VBSCRIPT:msgbox()',
    'file:///etc/passwd',
    'blob:http://example.com/abc',
    'about:blank',
  ])('returns false for %s', (input) => {
    expect(isSafeUrl(input)).toBe(false);
  });

  it('returns false for empty string (security tightening from legacy behavior)', () => {
    expect(isSafeUrl('')).toBe(false);
  });

  it('returns false for whitespace-only input', () => {
    expect(isSafeUrl('   ')).toBe(false);
  });

  it.each([null, undefined, 42, true, {}, [], Symbol('s')])(
    'returns false for non-string %s',
    (input) => {
      expect(isSafeUrl(input)).toBe(false);
    },
  );

  it('returns false for unknown custom schemes', () => {
    expect(isSafeUrl('myapp://foo')).toBe(false);
  });

  it('returns false for ftp:', () => {
    expect(isSafeUrl('ftp://example.com')).toBe(false);
  });
});

describe('isSafeUrl — a scheme spelled through whitespace', () => {
  // The URL parser reads none of these as a scheme; DOMPurify, and parsers
  // older than the URL standard, strip the gaps first and read one.
  it.each([
    'java script:alert(1)',
    'foo :bar',
    'foo\u00a0:bar',
    'foo\u200b:bar',
    'jav\u0001ascript:alert(1)',
    'ftp ://example.com',
    'my file: notes.pdf',
    'JAVA SCRIPT:alert(1)',
  ])('returns false for %j', (input) => {
    expect(isSafeUrl(input)).toBe(false);
  });

  // The URL parser itself drops these three, so each of them runs as a script.
  it.each(['java\tscript:alert(1)', 'java\nscript:alert(1)', 'java\rscript:alert(1)'])(
    'returns false for %j, which the URL parser reads as one word',
    (input) => {
      expect(isSafeUrl(input)).toBe(false);
    },
  );

  it.each([
    'my file.png',
    'a b/c d.png',
    './a b.png',
    'folder/my file:copy.png',
    'https ://example.com',
    'HTTPS ://example.com',
    'mailto :a@b.example',
  ])('still returns true for %j: no unsafe scheme once the whitespace is gone', (input) => {
    expect(isSafeUrl(input)).toBe(true);
  });
});

describe('backslash forms the URL parser resolves to another origin', () => {
  it.each([['/\\evil.com'], ['\\\\evil.com'], ['\\/evil.com'], ['/\t\\evil.com'], ['///evil.com']])(
    '%j is protocol-relative: safe as http(s), but external',
    (input) => {
      expect(isSafeUrl(input)).toBe(true);
      expect(isExternalHttpUrl(input)).toBe(true);
    },
  );

  it('a single backslash inside a path stays same-origin', () => {
    expect(isSafeUrl('/a\\b')).toBe(true);
    expect(isExternalHttpUrl('/a\\b')).toBe(false);
  });
});

describe('isExternalHttpUrl', () => {
  it.each([
    ['https://example.com', true],
    ['http://example.com', true],
    ['HTTPS://EXAMPLE.COM', true],
    // Protocol-relative URLs resolve to another origin and need the
    // same noopener hardening as absolute ones.
    ['//evil.example/path', true],
    ['/relative', false],
    ['mailto:foo@example.com', false],
    ['tel:123', false],
    ['javascript:alert(1)', false],
    ['', false],
  ] as const)('classifies %s correctly', (input, expected) => {
    expect(isExternalHttpUrl(input)).toBe(expected);
  });
});

describe('SAFE_URL_PROTOCOLS', () => {
  it('contains exactly the four expected protocols', () => {
    expect(SAFE_URL_PROTOCOLS.size).toBe(4);
    expect(SAFE_URL_PROTOCOLS.has('http:')).toBe(true);
    expect(SAFE_URL_PROTOCOLS.has('https:')).toBe(true);
    expect(SAFE_URL_PROTOCOLS.has('mailto:')).toBe(true);
    expect(SAFE_URL_PROTOCOLS.has('tel:')).toBe(true);
  });
});
