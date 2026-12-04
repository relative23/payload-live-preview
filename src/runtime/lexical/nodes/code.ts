/** `code` (fenced block) and `code-highlight` (token span) renderers. */

import { escapeHtml } from '@security/escape';
import type { NodeRenderer } from '../registry';
import type { LexicalNode } from '../types';
import { sanitizeIdent } from '../value-shapes';

const codeRenderer: NodeRenderer = (node): string => {
  const language = sanitizeIdent(typeof node['language'] === 'string' ? node['language'] : '');
  const langClass = language === '' ? '' : ` class="language-${language}"`;
  return `<pre><code${langClass}>${escapeHtml(extractText(node))}</code></pre>`;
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

const MAX_CODE_DEPTH = 256;

function extractText(node: LexicalNode, depth = 1, ancestors = new Set<object>()): string {
  if (depth > MAX_CODE_DEPTH || ancestors.has(node)) return '';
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
