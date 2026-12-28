import { describe, expect, it } from 'vitest';
import { mergeCspHeader } from '@security/csp';

/**
 * What a page already allowed stays allowed: a merge starts from the value the
 * browser applies today, in every policy of the header, and leaves inline code
 * running where the page runs it under 'unsafe-inline'.
 */

describe('mergeCspHeader — a directive the policy does not set', () => {
  it('starts a missing fetch directive from what the browser fell back to, not from nothing', () => {
    // Without script-src a browser takes scripts from default-src. Setting script-src to the
    // additions alone would block that CDN and admit 'self', which the page never allowed.
    expect(
      mergeCspHeader("default-src https://cdn.example.com; frame-ancestors 'none'", {
        'script-src': "'self' 'nonce-abc'",
      }),
    ).toBe(
      "default-src https://cdn.example.com; frame-ancestors 'none'; script-src https://cdn.example.com 'self' 'nonce-abc'",
    );
    // script-src-elem falls back to script-src before default-src.
    expect(
      mergeCspHeader("default-src 'none'; script-src https://js.example.com", {
        'script-src-elem': "'nonce-abc'",
      }),
    ).toBe(
      "default-src 'none'; script-src https://js.example.com; script-src-elem https://js.example.com 'nonce-abc'",
    );
    // 'none' as the fallback still gives way to the additions.
    expect(mergeCspHeader("default-src 'none'", { 'style-src': "'nonce-abc'" })).toBe(
      "default-src 'none'; style-src 'nonce-abc'",
    );
    // A directive with no fallback, and a policy with no default-src, take the additions as they are.
    expect(mergeCspHeader("default-src 'self'", { 'frame-ancestors': "'self'" })).toBe(
      "default-src 'self'; frame-ancestors 'self'",
    );
    expect(mergeCspHeader("img-src 'self'", { 'script-src': "'nonce-abc'" })).toBe(
      "img-src 'self'; script-src 'nonce-abc'",
    );
  });

  const FETCH = [
    'child-src',
    'connect-src',
    'font-src',
    'frame-src',
    'img-src',
    'manifest-src',
    'media-src',
    'object-src',
    'script-src',
    'script-src-elem',
    'script-src-attr',
    'style-src',
    'style-src-elem',
    'style-src-attr',
    'worker-src',
  ];

  it.each(FETCH)('starts %s from default-src when nothing nearer is set', (name) => {
    expect(mergeCspHeader('default-src https://d.example', { [name]: "'nonce-n'" })).toBe(
      `default-src https://d.example; ${name} https://d.example 'nonce-n'`,
    );
  });

  it.each([
    ['frame-src', 'child-src'],
    ['script-src-elem', 'script-src'],
    ['script-src-attr', 'script-src'],
    ['style-src-elem', 'style-src'],
    ['style-src-attr', 'style-src'],
    ['worker-src', 'child-src'],
    ['worker-src', 'script-src'],
  ])('starts %s from %s before default-src', (name, nearer) => {
    expect(
      mergeCspHeader(`default-src https://d.example; ${nearer} https://n.example`, {
        [name]: "'nonce-n'",
      }),
    ).toBe(
      `default-src https://d.example; ${nearer} https://n.example; ${name} https://n.example 'nonce-n'`,
    );
  });

  it('starts worker-src from child-src before script-src, as CSP3 orders them', () => {
    expect(
      mergeCspHeader('script-src https://s.example; child-src https://c.example', {
        'worker-src': "'nonce-n'",
      }),
    ).toBe(
      "script-src https://s.example; child-src https://c.example; worker-src https://c.example 'nonce-n'",
    );
  });

  it.each(['frame-ancestors', 'base-uri', 'form-action', '__proto__', 'constructor'])(
    'gives %s no fallback: it is not a fetch directive',
    (name) => {
      expect(mergeCspHeader('default-src https://d.example', { [name]: "'self'" })).toBe(
        `default-src https://d.example; ${name} 'self'`,
      );
    },
  );

  it('takes a replace merge as given, whatever the directive would fall back to', () => {
    expect(
      mergeCspHeader('default-src https://d.example', {
        'script-src': { value: "'nonce-n'", mode: 'replace' },
      }),
    ).toBe("default-src https://d.example; script-src 'nonce-n'");
  });
});

describe('mergeCspHeader — several policies in one header value', () => {
  // `Headers.get()` joins repeated headers with `, `; a browser enforces every
  // policy, so the additions must reach each one.
  it('merges the additions into every comma-separated policy', () => {
    const merged = mergeCspHeader("frame-ancestors 'none', default-src 'self'", {
      'frame-ancestors': "'self' https://admin.example.com",
    });
    expect(merged).toBe(
      "frame-ancestors 'self' https://admin.example.com, " +
        "default-src 'self'; frame-ancestors 'self' https://admin.example.com",
    );
  });

  it("adds the script-src nonce of 'full' mode to each policy", () => {
    const merged = mergeCspHeader("script-src 'self',img-src *", {
      'script-src': "'self' 'nonce-abc'",
    });
    expect(merged).toBe("script-src 'self' 'nonce-abc', img-src *; script-src 'self' 'nonce-abc'");
  });

  it('drops empty policies and keeps the single-policy path unchanged', () => {
    // img-src starts from the default-src it falls back to, so 'self' stays.
    expect(mergeCspHeader("default-src 'self', , ", { 'img-src': '*' })).toBe(
      "default-src 'self'; img-src 'self' *",
    );
    expect(mergeCspHeader("default-src 'self'", { 'img-src': '*' })).toBe(
      "default-src 'self'; img-src 'self' *",
    );
    expect(mergeCspHeader('', { 'img-src': '*' })).toBe('img-src *');
  });
});

describe("mergeCspHeader — a directive that allows inline code with 'unsafe-inline'", () => {
  // CSP 2 and later ignore 'unsafe-inline' once a nonce or a hash is in the
  // same list, so a nonce merged in blocks every inline script of the page.
  // The inline script the nonce was meant for runs under 'unsafe-inline' anyway.
  it('leaves the nonce out and still adds the other sources', () => {
    expect(
      mergeCspHeader("script-src 'self' 'unsafe-inline'", {
        'script-src': "'self' 'nonce-abc' https://cdn.example.com",
      }),
    ).toBe("script-src 'self' 'unsafe-inline' https://cdn.example.com");
  });

  it('decides on the default-src a missing script-src falls back to', () => {
    expect(
      mergeCspHeader("default-src 'self' 'unsafe-inline'", { 'script-src': "'self' 'nonce-abc'" }),
    ).toBe("default-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'");
  });

  it('leaves a hash out as well', () => {
    expect(
      mergeCspHeader("script-src 'unsafe-inline'", { 'script-src': "'sha256-AbC+/_-0=' 'self'" }),
    ).toBe("script-src 'unsafe-inline' 'self'");
  });

  it.each([
    ['a nonce of its own', "'nonce-page'"],
    ['a hash', "'sha384-AbC+/_-0=='"],
    ["'strict-dynamic'", "'strict-dynamic'"],
  ])("adds the nonce where %s already switched 'unsafe-inline' off", (_name, source) => {
    expect(
      mergeCspHeader(`script-src 'unsafe-inline' ${source}`, { 'script-src': "'nonce-abc'" }),
    ).toBe(`script-src 'unsafe-inline' ${source} 'nonce-abc'`);
  });

  it("keeps the nonce when the addition asks for 'strict-dynamic'", () => {
    // strictDynamic is the documented opt-in to trusting the nonce alone.
    expect(
      mergeCspHeader("script-src 'self' 'unsafe-inline'", {
        'script-src': "'self' 'nonce-abc' 'strict-dynamic'",
      }),
    ).toBe("script-src 'self' 'unsafe-inline' 'nonce-abc' 'strict-dynamic'");
  });

  it('reads the keywords ASCII case-insensitively, as a browser does', () => {
    expect(mergeCspHeader("script-src 'Unsafe-Inline'", { 'script-src': "'nonce-abc'" })).toBe(
      "script-src 'Unsafe-Inline'",
    );
    expect(
      mergeCspHeader("script-src 'unsafe-inline' 'NONCE-page'", { 'script-src': "'nonce-abc'" }),
    ).toBe("script-src 'unsafe-inline' 'NONCE-page' 'nonce-abc'");
    expect(
      mergeCspHeader("script-src 'unsafe-inline' 'Strict-Dynamic'", { 'script-src': "'nonce-a'" }),
    ).toBe("script-src 'unsafe-inline' 'Strict-Dynamic' 'nonce-a'");
  });

  it('counts only a well-formed nonce or hash as switching it off', () => {
    // A browser drops a source it cannot parse, so 'unsafe-inline' stays in force there.
    const malformed = "'nonce-' 'sha1-abc' 'nonce-a=b' x'nonce-abc' 'nonce-abc'x 'sha256-a==='";
    expect(
      mergeCspHeader(`script-src 'unsafe-inline' ${malformed}`, { 'script-src': "'nonce-abc'" }),
    ).toBe(`script-src 'unsafe-inline' ${malformed}`);
  });

  it('treats a style directive the same way', () => {
    expect(mergeCspHeader("style-src 'self' 'unsafe-inline'", { 'style-src': "'nonce-abc'" })).toBe(
      "style-src 'self' 'unsafe-inline'",
    );
  });

  it('decides for each policy on its own', () => {
    expect(
      mergeCspHeader("script-src 'unsafe-inline', script-src 'nonce-page'", {
        'script-src': "'nonce-abc'",
      }),
    ).toBe("script-src 'unsafe-inline', script-src 'nonce-page' 'nonce-abc'");
  });

  it('still replaces the directive as given under mode replace', () => {
    expect(
      mergeCspHeader("script-src 'unsafe-inline'", {
        'script-src': { value: "'nonce-abc'", mode: 'replace' },
      }),
    ).toBe("script-src 'nonce-abc'");
  });
});

describe('CSP whitespace handling', () => {
  // The whitespace table in csp.test.ts puts each character between the name and the
  // value, which the split regex handles. Around a directive it is the trim's
  // job — a policy that survives `;` splitting carries exactly that — and each
  // character has to be tried there too, or one of them can quietly stop
  // counting. Leading-only and trailing-only tell the two ends of the trim
  // apart: a shortcut that returns the input untouched passes when both ends
  // are dirty and fails only when one is clean.
  it.each([
    ['horizontal tab', '\t'],
    ['line feed', '\n'],
    ['form feed', '\f'],
    ['carriage return', '\r'],
    ['space', ' '],
  ])('trims %s around a directive, not only between name and value', (_name, ws) => {
    const canonical = mergeCspHeader("default-src 'self'", {});
    expect(canonical).toBe("default-src 'self'");
    expect(mergeCspHeader(`${ws}${ws}default-src 'self'${ws}${ws}`, {})).toBe(canonical);
    expect(mergeCspHeader(`${ws}default-src 'self'`, {})).toBe(canonical);
    expect(mergeCspHeader(`default-src 'self'${ws}`, {})).toBe(canonical);
  });

  it('trims a pathological run in milliseconds, not minutes', () => {
    // The obvious `/^\s+|\s+$/` is superlinear by construction: for a long run
    // the trailing alternative is retried at every position. V8 optimises that
    // shape away today, but this header can come from a consumer's response and
    // the module runs in every engine — so the bound has to hold regardless.
    // Linear is milliseconds here; a reintroduced regex trim is minutes, which
    // is why a loose ceiling is a stable assertion rather than a flaky one.
    const header = `script-src ${'\t'.repeat(200_000)}'self'`;
    const started = performance.now();
    const merged = mergeCspHeader(header, { 'frame-ancestors': "'self'" });
    expect(performance.now() - started).toBeLessThan(2_000);
    expect(merged).toContain('frame-ancestors');
  });
});
