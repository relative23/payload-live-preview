/**
 * Lexical → HTML. Each node dispatches to the renderer registered for its
 * `type`; an unknown node renders its children so content is never lost.
 */

import { sanitizeHtml, hasSanitizerDocument, type SanitizerDocument } from '@security/sanitizer';
import { lookup, type RenderNodeContext } from './registry';
import type { LexicalNode, LexicalRoot } from './types';
import { resolveAlignment, resolveIndent } from './utils';

export interface LexicalRenderOptions {
  /** Pass the result through `sanitizeHtml()` (default `true`). */
  readonly sanitize?: boolean;
  /**
   * The DOM the sanitizer parses with, for this call: an SSR document such as
   * linkedom's or jsdom's. Without it the global one is used; with neither the
   * call throws, unless `requireDocument: false` asks for the markup as it is.
   */
  readonly document?: SanitizerDocument;
  /**
   * Throw instead of returning unsanitised HTML when no document is available:
   * the `SanitizerEnvironmentError` `sanitizeHtml()` throws (ADR 0025). The
   * default since 3.0 (ADR 0007, row 18). `false` is the 2.x behaviour: the call
   * warns once and returns the markup unsanitised.
   */
  readonly requireDocument?: boolean;
  /**
   * Called for every `block` or `inlineBlock` the registry has no renderer
   * for, with the block's slug as Payload sent it, the class its empty
   * placeholder carries and the block's fields. The `richText` write listens: it is the one caller
   * that later knows whether the server's markup for the block survived, so
   * the diagnostic is spoken there (LP0410, LP0413), not here.
   */
  readonly onUnrenderedBlock?: (
    blockType: string,
    placeholderClass: string,
    fields: unknown,
  ) => void;
  /**
   * The route of an internal link whose document has no `url` of its own, such
   * as `/{locale}/{slug}/`. `{slug}`, `{id}`, `{collection}` and `{locale}` are
   * filled in and encoded; with one of them empty the link falls back to `/<slug>`.
   */
  readonly internalLinkPattern?: string | undefined;
  /** What `{locale}` reads in `internalLinkPattern`. */
  readonly locale?: string | undefined;
}

/**
 * Maximum nesting depth for Lexical node trees (aligned with `MAX_DOM_DEPTH` in
 * `sanitizer.ts`). Nodes deeper than this ceiling or forming an ancestor cycle
 * fail closed to `''` instead of overflowing the JS call stack.
 */
const MAX_LEXICAL_DEPTH = 256;

let warnedNoSanitizer = false;

/** Whether `value` has the shape of Lexical editor state: an object with a `root` node that has children. */
export function isLexicalContent(value: unknown): value is LexicalRoot {
  if (typeof value !== 'object' || value === null) return false;
  if (!('root' in value)) return false;
  const root = value.root;
  if (typeof root !== 'object' || root === null) return false;
  if (!('children' in root)) return false;
  return Array.isArray(root.children);
}

/** Render a Lexical document to sanitised HTML; without a document it throws, or under `requireDocument: false` returns the markup unsanitised and warns once. */
export function lexicalToHtml(content: LexicalRoot, options: LexicalRenderOptions = {}): string {
  if (!isLexicalContent(content)) return '';
  const html = createContext(options).renderChildren(content.root.children);
  if (options.sanitize === false) return html;
  if (options.document !== undefined) return sanitizeHtml(html, { document: options.document });
  // Without a DOM this throws the sanitizer's own error.
  if (options.requireDocument !== false || hasSanitizerDocument()) return sanitizeHtml(html);
  warnNoSanitizerOnce();
  return html;
}

/** Plain text of a document, paragraphs separated by `\n`. */
export function lexicalToPlainText(content: LexicalRoot): string {
  if (!isLexicalContent(content)) return '';
  const ancestors = new Set<object>();
  return content.root.children
    .map((child) => extractPlainText(child, 1, ancestors))
    .join('\n')
    .trim();
}

/** Test-only: allow the SSR warning to fire again. */
export function __resetSanitizerWarningForTests(): void {
  warnedNoSanitizer = false;
}

/**
 * One context per document: `renderChildren` closes over it so a nested
 * block — a `block` inside a list item, an `inlineBlock` inside a paragraph —
 * reports to the same listener as a top-level one.
 */
function createContext(options: LexicalRenderOptions): RenderNodeContext {
  let depth = 0;
  const ancestors = new Set<object>();
  const context: RenderNodeContext = {
    renderChildren: (children) => {
      if (depth >= MAX_LEXICAL_DEPTH) return '';
      depth += 1;
      try {
        let out = '';
        for (const child of children) {
          if (ancestors.has(child)) continue;
          ancestors.add(child);
          try {
            out += renderNode(child, context);
          } finally {
            ancestors.delete(child);
          }
        }
        return out;
      } finally {
        depth -= 1;
      }
    },
    resolveAlignment,
    resolveIndent,
    onUnrenderedBlock: options.onUnrenderedBlock,
    internalLinkPattern: options.internalLinkPattern,
    locale: options.locale,
  };
  return context;
}

function renderNode(node: LexicalNode, context: RenderNodeContext): string {
  const renderer = lookup(node.type);
  if (renderer) return renderer(node, context);
  return node.children !== undefined ? context.renderChildren(node.children) : '';
}

function extractPlainText(node: LexicalNode, depth: number, ancestors: Set<object>): string {
  if (depth > MAX_LEXICAL_DEPTH || ancestors.has(node)) return '';
  if (typeof node.text === 'string') return node.text;
  if (node.type === 'linebreak') return '\n';
  if (node.children === undefined) return '';
  ancestors.add(node);
  try {
    let out = '';
    for (const child of node.children) out += extractPlainText(child, depth + 1, ancestors);
    return out;
  } finally {
    ancestors.delete(node);
  }
}

// This layer may not import `@core/diagnostics` (architecture policy), so the
// warn-once lives here; a hostile or absent console must not break rendering.
function warnNoSanitizerOnce(): void {
  if (warnedNoSanitizer) return;
  warnedNoSanitizer = true;
  try {
    console.warn(
      '[live-preview] lexicalToHtml() has no sanitizer document and returned unsanitised HTML, ' +
        'as { requireDocument: false } asked; pass { document } (linkedom, jsdom) per call. ' +
        'See "HTML sanitization" in docs/security.md.',
    );
  } catch {
    // Diagnostics never become a second failure.
  }
}
