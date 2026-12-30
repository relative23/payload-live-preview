/**
 * The gzip budgets of the tree-shaking gate (`scripts/check-tree-shaking.ts`),
 * one per consumer fixture, bundled with Vite 8 (Rolldown).
 *
 * Full chronological history: `quality/budget-history.md`.
 */

export interface Fixture {
  /** The specifier the consumer imports from. */
  readonly from: string;
  /** The one symbol it imports. */
  readonly symbol: string;
  /** How the consumer uses it, so nothing is dropped as unused. */
  readonly use: string;
  /** Gzip budget in bytes. */
  readonly gzip: number;
  /** What the number stands for. */
  readonly why: string;
}

// 2026-12-04 (3.0.0-rc.7): updated changed consumer rows after Lexical depth/cycle
// guards, morph depth ceiling, and pre-GA runtime hardening. See `quality/budget-history.md`.
export const TREE_SHAKING_FIXTURES: readonly Fixture[] = [
  {
    from: 'payload-live-preview',
    symbol: 'escapeHtml',
    use: 'export const out = escapeHtml(String(Date.now()));',
    gzip: 223,
    why: 'a pure helper from the root barrel: the barrel itself costs nothing',
  },
  {
    from: 'payload-live-preview',
    symbol: 'lexicalToHtml',
    use: 'export const out = lexicalToHtml({ root: { children: [] } });',
    gzip: 6_420,
    why: 'the Lexical renderer from the root barrel, on par with payload-live-preview/lexical',
  },
  {
    // 2026-12-05, the page's coverage is kept between messages: +153 B gzip; reserve kept.
    // 2026-12-05, the paths above a name are built on first use: +17 B gzip; reserve kept.
    // 2026-12-05, a path's segments and a binding's format text are kept between messages: +94 B gzip; reserve kept.
    // 2026-12-06, the declared look tells plain content alike without writing it out: +326 B gzip; reserve kept.
    // 2026-12-06, the walk reads no member past the values it may meet: +10 B gzip; reserve kept.
    // 2026-12-06, the walk lists the older group after the members: +6 B gzip; reserve kept.
    // 2026-12-06, a value too long for an identity is told changed without writing it: +34 B gzip; reserve kept.
    // 2026-12-06, two members that are undefined are told alike: +18 B gzip; reserve kept.
    // 2026-12-06, a value that throws when read is left to the identities: +7 B gzip; reserve kept.
    // 2026-12-06, a walk keeps its count when a member read compares: +20 B gzip; reserve kept.
    // 2026-12-14, siblings without a key pair in order: +613 B gzip; reserve kept.
    // 2026-12-15, a save after an unbound edit renders the route once more: +64 B gzip; reserve kept.
    // 2026-12-15, a save's held-back render runs for the current revision: +15 B gzip; reserve kept.
    // 2026-12-15, a later save's render replaces a held-back one, and a late retry is ignored: +15 B gzip; reserve kept.
    // 2026-12-15, any later route render replaces a held-back one, and a settled refresh asks for no retry: +5 B gzip; reserve kept.
    // 2026-12-15, a refresh being aborted asks for no retry: +3 B gzip; reserve kept.
    from: 'payload-live-preview',
    symbol: 'initLivePreview',
    use: 'export const out = initLivePreview({});',
    // 2026-12-16, a nested array stays in view where a custom element around its slot changes its classes: +396 B gzip; reserve kept.
    // 2026-12-17, Astro's swap ends the route work of the page that was left: +34 B gzip; reserve kept.
    gzip: 57_540,
    why: 'the client with its built-in renderers from the root barrel, on par with payload-live-preview/client',
  },
  {
    // 2026-12-05, the page's coverage is kept between messages: +145 B gzip; reserve kept.
    // 2026-12-05, the paths above a name are built on first use: +24 B gzip; reserve kept.
    // 2026-12-05, a path's segments and a binding's format text are kept between messages: +88 B gzip; reserve kept.
    // 2026-12-06, the declared look tells plain content alike without writing it out: +270 B gzip; reserve kept.
    // 2026-12-06, the walk reads no member past the values it may meet: +5 B gzip; reserve kept.
    // 2026-12-06, the walk lists the older group after the members: -2 B gzip; reserve kept.
    // 2026-12-06, a value too long for an identity is told changed without writing it: +52 B gzip; reserve kept.
    // 2026-12-06, two members that are undefined are told alike: +14 B gzip; reserve kept.
    // 2026-12-06, a value that throws when read is left to the identities: +6 B gzip; reserve kept.
    // 2026-12-06, a walk keeps its count when a member read compares: +28 B gzip; reserve kept.
    // 2026-12-14, siblings without a key pair in order: +1165 B gzip; reserve kept.
    // 2026-12-15, a save after an unbound edit renders the route once more: +77 B gzip; reserve kept.
    // 2026-12-15, a save's held-back render runs for the current revision: +7 B gzip; reserve kept.
    // 2026-12-15, a later save's render replaces a held-back one, and a late retry is ignored: +21 B gzip; reserve kept.
    // 2026-12-15, any later route render replaces a held-back one, and a settled refresh asks for no retry: +7 B gzip; reserve kept.
    // 2026-12-15, a refresh being aborted asks for no retry: +4 B gzip; reserve kept.
    from: 'payload-live-preview',
    symbol: 'generateInlineScript',
    use: 'export const out = generateInlineScript({});',
    // 2026-12-16, a nested array stays in view where a custom element around its slot changes its classes: +251 B gzip; reserve kept.
    // 2026-12-17, Astro's swap ends the route work of the page that was left: +63 B gzip; reserve kept.
    // 2026-12-20, Vite 8.4.4 and Rolldown 1.5.1: +23 B gzip on the same dist, reserve kept.
    gzip: 59_778,
    why: 'the generator carries the inline runtime source and nothing of the client',
  },
  {
    // 2026-12-05, the page's coverage is kept between messages: +162 B gzip; reserve kept.
    // 2026-12-05, the paths above a name are built on first use: +15 B gzip; reserve kept.
    // 2026-12-05, a path's segments and a binding's format text are kept between messages: +81 B gzip; reserve kept.
    // 2026-12-06, the declared look tells plain content alike without writing it out: +320 B gzip; reserve kept.
    // 2026-12-06, the walk reads no member past the values it may meet: +8 B gzip; reserve kept.
    // 2026-12-06, the walk lists the older group after the members: +8 B gzip; reserve kept.
    // 2026-12-06, a value too long for an identity is told changed without writing it: +43 B gzip; reserve kept.
    // 2026-12-06, two members that are undefined are told alike: +15 B gzip; reserve kept.
    // 2026-12-06, a value that throws when read is left to the identities: +9 B gzip; reserve kept.
    // 2026-12-06, a walk keeps its count when a member read compares: +14 B gzip; reserve kept.
    // 2026-12-14, siblings without a key pair in order: +620 B gzip; reserve kept.
    // 2026-12-15, a save after an unbound edit renders the route once more: +63 B gzip; reserve kept.
    // 2026-12-15, a save's held-back render runs for the current revision: +18 B gzip; reserve kept.
    // 2026-12-15, a later save's render replaces a held-back one, and a late retry is ignored: +13 B gzip; reserve kept.
    // 2026-12-15, any later route render replaces a held-back one, and a settled refresh asks for no retry: +6 B gzip; reserve kept.
    // 2026-12-15, a refresh being aborted asks for no retry: +3 B gzip; reserve kept.
    from: 'payload-live-preview/client',
    symbol: 'initLivePreview',
    use: 'export const out = initLivePreview({});',
    // 2026-12-16, a nested array stays in view where a custom element around its slot changes its classes: +398 B gzip; reserve kept.
    // 2026-12-17, Astro's swap ends the route work of the page that was left: +35 B gzip; reserve kept.
    gzip: 57_551,
    why: 'the client from the browser entry: the same code, the same size',
  },
  {
    from: 'payload-live-preview/lexical',
    symbol: 'lexicalToHtml',
    use: 'export const out = lexicalToHtml({ root: { children: [] } });',
    gzip: 6_420,
    why: 'the Lexical renderer from its focused entry',
  },
  {
    // 2026-12-14, siblings without a key pair in order: +526 B gzip; reserve kept.
    from: 'payload-live-preview/client',
    symbol: 'morphElement',
    use: 'export const out = morphElement(document.body, document.body, { keyAttributes: [] });',
    // 2026-12-16, a nested array stays in view where a custom element around its slot changes its classes: +30 B gzip; reserve kept.
    gzip: 2_071,
    why: 'the keyed morph alone: the browser entry gives a bundler the morph without the client',
  },
  {
    // 2026-12-05, the refusal of another copy's context is named: +185 B gzip; reserve kept.
    // 2026-12-05, the page's coverage is kept between messages: +145 B gzip; reserve kept.
    // 2026-12-05, the paths above a name are built on first use: +25 B gzip; reserve kept.
    // 2026-12-05, a path's segments and a binding's format text are kept between messages: +89 B gzip; reserve kept.
    // 2026-12-06, the declared look tells plain content alike without writing it out: +276 B gzip; reserve kept.
    // 2026-12-06, the walk reads no member past the values it may meet: +7 B gzip; reserve kept.
    // 2026-12-06, the walk lists the older group after the members: -3 B gzip; reserve kept.
    // 2026-12-06, a value too long for an identity is told changed without writing it: +49 B gzip; reserve kept.
    // 2026-12-06, two members that are undefined are told alike: +17 B gzip; reserve kept.
    // 2026-12-06, a value that throws when read is left to the identities: +1 B gzip; reserve kept.
    // 2026-12-06, a walk keeps its count when a member read compares: +26 B gzip; reserve kept.
    // 2026-12-14, siblings without a key pair in order: +1157 B gzip; reserve kept.
    // 2026-12-15, a save after an unbound edit renders the route once more: +72 B gzip; reserve kept.
    // 2026-12-15, a save's held-back render runs for the current revision: +17 B gzip; reserve kept.
    // 2026-12-15, a later save's render replaces a held-back one, and a late retry is ignored: +19 B gzip; reserve kept.
    // 2026-12-15, any later route render replaces a held-back one, and a settled refresh asks for no retry: +1 B gzip; reserve kept.
    // 2026-12-15, a refresh being aborted asks for no retry: +4 B gzip; reserve kept.
    from: 'payload-live-preview/nextjs',
    symbol: 'createLivePreviewMiddleware',
    use: 'export const out = createLivePreviewMiddleware({});',
    // 2026-12-16, a nested array stays in view where a custom element around its slot changes its classes: +256 B gzip; reserve kept.
    // 2026-12-17, Astro's swap ends the route work of the page that was left: +63 B gzip; reserve kept.
    gzip: 66_046,
    why: 'the Next.js middleware without the fragment endpoint: ~2.4 KB gzip less than the whole entry, so a project that registers no fragment ships none of it. It does carry the bootstrap source, because delivery is decided where the script body is built',
  },
  {
    from: 'payload-live-preview/react',
    symbol: 'useLivePreviewDocument',
    use: 'export const out = useLivePreviewDocument;',
    // 2026-12-28, Vite 8.4.6 and Rolldown 1.6.0 on the same dist moved gzip from 6317 to 6387 B.
    gzip: 6_453,
    why: 'the hook: the message bus, the origin detector and the merger, and nothing that touches an element (Vite re-bundles unminified, hence above the 4 637 published bytes)',
  },
  {
    from: 'payload-live-preview/vue',
    symbol: 'useLivePreviewDocument',
    use: 'export const out = useLivePreviewDocument;',
    gzip: 6_270,
    why: 'the composable: the same session as the React hook, with Vue reactivity instead',
  },
  {
    from: 'payload-live-preview/client',
    symbol: 'PluginManager',
    use: 'export const out = PluginManager;',
    gzip: 3_299,
    why: 'the plugin manager without the built-in plugins and without the client',
  },
  {
    from: 'payload-live-preview/plugin',
    symbol: 'livePreview',
    use: "export const out = livePreview({ baseUrl: 'https://site.example.com', fallback: '/' });",
    // 2026-12-20, Vite 8.4.4 and Rolldown 1.5.1: +6 B gzip on the same dist, reserve kept.
    // 2026-12-28, Vite 8.4.6 and Rolldown 1.6.0 on the same dist moved gzip from 1197 to 1219 B.
    gzip: 1_224,
    why: 'the Payload config transform and URL builder, without Payload itself',
  },
];
