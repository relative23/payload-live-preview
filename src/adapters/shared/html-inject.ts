/**
 * Placing the runtime's script tag inside an HTML document, by text: the
 * adapters see a rendered string or a streamed chunk, never a DOM.
 */

/** The opening `<head>` tag the runtime script is inserted into. */
export const HEAD_INSERT = /<head(\s[^>]*)?>/i;

/** `text/html` with or without parameters. */
export const HTML_CONTENT_TYPE = /text\/html/i;

// Browsers prescan only the first 1024 bytes for the encoding; a script
// inserted ahead of `<meta charset>` would push it out of that window.
const META_CHARSET =
  /<meta\s+(?:[^>]*\s)?(?:charset\s*=|http-equiv\s*=\s*["']?content-type)[^>]*>/i;

/** The closing `</head>` tag that bounds the `<meta charset>` search. */
const HEAD_CLOSE = /<\/head\b/i;

function findOutsideComments(
  html: string,
  pattern: RegExp,
  start: number,
  end: number,
): { readonly index: number; readonly length: number } | undefined {
  let cursor = start;
  while (cursor < end) {
    const commentStart = html.indexOf('<!--', cursor);
    const limit = commentStart === -1 || commentStart >= end ? end : commentStart;
    if (limit > cursor) {
      const match = pattern.exec(html.slice(cursor, limit));
      if (match !== null) return { index: cursor + match.index, length: match[0].length };
    }
    if (commentStart === -1 || commentStart >= end) return undefined;
    const commentEnd = html.indexOf('-->', commentStart + 4);
    if (commentEnd === -1) return undefined;
    cursor = commentEnd + 3;
  }
  return undefined;
}

/**
 * `html` with the script tag after `<meta charset>`, else right after
 * `<head>`; `undefined` when there is no `<head>` to insert into.
 */
export function injectIntoHead(html: string, scriptTag: string): string | undefined {
  const head = findOutsideComments(html, HEAD_INSERT, 0, html.length);
  if (head === undefined) return undefined;
  const headEnd = head.index + head.length;
  const headClose = findOutsideComments(html, HEAD_CLOSE, headEnd, html.length);
  const meta = findOutsideComments(
    html,
    META_CHARSET,
    headEnd,
    headClose === undefined ? html.length : headClose.index,
  );
  const at = meta === undefined ? headEnd : meta.index + meta.length;
  return `${html.slice(0, at)}${scriptTag}${html.slice(at)}`;
}
