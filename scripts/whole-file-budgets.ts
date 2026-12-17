/**
 * What a bundler that takes a file whole ships for one export: the chunk the
 * entry takes the name from and everything that chunk imports, in raw bytes.
 * webpack and Turbopack bundle that way, and so does a Next.js project; the
 * tree-shaking rows measure Vite, which drops what is unused inside a file, and
 * would not move if two features became one chunk. Read off `dist` without a
 * bundler, so a row moves with the build alone (ADR 0007, row 46).
 */

export interface WholeFileRow {
  /** The entry's file under `dist/`. */
  readonly entry: string;
  /** The one export a project takes from it. */
  readonly symbol: string;
  /** Budget in raw bytes. */
  readonly raw: number;
  /** What the number stands for. */
  readonly why: string;
}

/**
 * Measured 2026-11-27 on the build that draws a chunk boundary around every
 * module that defines a public name (scripts/chunk-boundaries.ts), Node 24.22.3
 * and npm 12.0.2; each budget is the measurement and about half a percent.
 * Without the boundaries the client, the plugin manager and the built-in
 * plugins were one chunk of 123 596 bytes, which is what every one of the first
 * four rows would have taken; a Next.js 16 app then shipped 17 kB gzip for
 * `PluginManager` where it ships 2.8 kB.
 */
export const WHOLE_FILE_ROWS: readonly WholeFileRow[] = [
  {
    entry: 'client.js',
    symbol: 'escapeHtml',
    raw: 576,
    why: 'the escape tables and one function: no part of the sanitizer',
  },
  {
    entry: 'client.js',
    symbol: 'highlightPlugin',
    raw: 2_310,
    why: 'one built-in plugin, without the manager, the other plugins or the client',
  },
  {
    entry: 'client.js',
    symbol: 'PluginManager',
    raw: 10_240,
    why: 'the manager and the event emitter, without a built-in plugin or the client',
  },
  {
    entry: 'client.js',
    symbol: 'morphElement',
    // 2026-12-14, siblings without a key pair in order: +1067 B; reserve kept.
    // 2026-12-16, a nested array stays in view where a custom element around its slot changes its classes: +51 B; reserve kept.
    raw: 6_773,
    why: 'the keyed morph and the island rules it obeys',
  },
  {
    entry: 'client.js',
    symbol: 'createDocumentSession',
    raw: 19_700,
    why: 'the session behind the hooks: the message bus, the origin detector and the merger, no renderer',
  },
  {
    entry: 'client.js',
    symbol: 'initLivePreview',
    // 2026-12-05, the page's coverage is kept between messages: +364 B; reserve kept.
    // 2026-12-05, the paths above a name are built on first use: +35 B; reserve kept.
    // 2026-12-05, a path's segments and a binding's format text are kept between messages: +165 B; reserve kept.
    // 2026-12-06, the declared look tells plain content alike without writing it out: +933 B; reserve kept.
    // 2026-12-06, the walk reads no member past the values it may meet: +16 B; reserve kept.
    // 2026-12-06, the walk lists the older group after the members: +2 B; reserve kept.
    // 2026-12-06, a value too long for an identity is told changed without writing it: +102 B; reserve kept.
    // 2026-12-06, two members that are undefined are told alike: +56 B; reserve kept.
    // 2026-12-06, a value that throws when read is left to the identities: +11 B; reserve kept.
    // 2026-12-06, a walk keeps its count when a member read compares: +39 B; reserve kept.
    // 2026-12-14, siblings without a key pair in order: +1177 B; reserve kept.
    // 2026-12-15, a save after an unbound edit renders the route once more: +234 B; reserve kept.
    // 2026-12-15, a save's held-back render runs for the current revision: +25 B; reserve kept.
    // 2026-12-15, a later save's render replaces a held-back one, and a late retry is ignored: +70 B; reserve kept.
    // 2026-12-15, any later route render replaces a held-back one, and a settled refresh asks for no retry: −3 B; reserve kept.
    // 2026-12-15, a refresh being aborted asks for no retry: +5 B; reserve kept.
    // 2026-12-16, a nested array stays in view where a custom element around its slot changes its classes: +1032 B; reserve kept.
    // 2026-12-17, Astro's swap ends the route work of the page that was left: +123 B; reserve kept.
    raw: 179_111,
    why: 'the client with its renderers: what it needs, and not what the entry exports beside it',
  },
];
