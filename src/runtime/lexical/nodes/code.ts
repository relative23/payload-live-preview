/** `code` (fenced block) and `code-highlight` (token span) renderers. */

import { escapeHtml } from '@security/escape';
import type { NodeRenderer, RenderNodeContext } from '../registry';
import type { LexicalNode } from '../types';
import { getLexicalTraversal, MAX_LEXICAL_DEPTH } from '../utils';
import { sanitizeIdent } from '../value-shapes';

const codeRenderer: NodeRenderer = (node, context): string => {
  const language = sanitizeIdent(typeof node['language'] === 'string' ? node['language'] : '');
  const langClass = language === '' ? '' : ` class="language-${language}"`;
  return `<pre><code${langClass}>${escapeHtml(extractCodeText(node, context))}</code></pre>`;
};

const codeHighlightRenderer: NodeRenderer = (node): string => {
  const text = typeof node.text === 'string' ? node.text : '';
  const highlight =
    typeof node['highlightType'] === 'string'
      ? ` class="token-${sanitizeIdent(node['highlightType'])}"`
      : '';
  return `<span${highlight}>${escapeHtml(text)}</span>`;
};

export { codeRenderer, codeHighlightRenderer };

function extractCodeText(node: LexicalNode, context: RenderNodeContext): string {
  if (typeof node.text === 'string') return node.text;
  if (!node.children) return '';
  const state = getLexicalTraversal(context);
  const depth = state === undefined ? 1 : state.depth();
  const ancestors = state === undefined ? new Set<object>([node]) : state.ancestors;
  let out = '';
  for (const child of node.children) out += extractText(child, depth + 1, ancestors);
  return out;
}

function extractText(node: LexicalNode, depth: number, ancestors: Set<object>): string {
  if (depth > MAX_LEXICAL_DEPTH || ancestors.has(node)) return '';
  if (typeof node.text === 'string') return node.text;
  if (!node.children) return '';
  ancestors.add(node);
  try {
    let out = '';
    for (const child of node.children) out += extractText(child, depth + 1, ancestors);
    return out;
  } finally {
    ancestors.delete(node);
  }
}
