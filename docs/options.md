# Options

One table for every option, and where it is accepted. The columns are the
four places configuration enters: the programmatic client
(`LivePreviewClient` / `initLivePreview()`), the inline script
(`generateInlineScript()`, or the loader an adapter emits in its place under
`delivery: 'asset'` or Astro's `mode: 'loader'`), the adapter option
objects (`livePreview()`, `createLivePreviewMiddleware()`,
`livePreviewHandle()`, `livePreviewNitroPlugin()`,
`defineLivePreviewServerHandler()`, the render helpers) and the server read
(`definePreview()`). The adapters serialize what they are given into the
inline script, so an adapter row is also an inline-script row.

The defaults are one table, and an explicit option always wins. Through 2.x
`defaults: 'v1'` restored every 1.x row at once; 3.0 removed it. An adapter,
the generator and the client given it refuse to start, and `pll migrate`
writes the rows it stood for into the options, except the two 3.0 cannot keep:
`strict: false` and `'referer'` among the preview signals
([ADR 0026](architecture/0026-deprecations-warn-before-3-0.md)). The ledger of what changed is
[ADR 0007 — 2.0 defaults, migration policy, and the renames ledger](architecture/0007-v2-defaults-and-renames-ledger.md).

| Option                    | Client | Inline script | Adapter                                                             | Server (`definePreview`) | Default                                                                                                        |
| ------------------------- | ------ | ------------- | ------------------------------------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `allowedOrigins`          | yes    | yes           | yes; needed non-empty, `https:` in production                       | —                        | `[]`                                                                                                           |
| `serverURL`               | yes    | yes           | yes                                                                 | yes, required            | — (no REST merge)                                                                                              |
| `apiRoute`                | yes    | yes           | yes                                                                 | yes                      | `'/api'`                                                                                                       |
| `mergeDepth`              | yes    | yes           | yes                                                                 | as `depth`, required     | — (required with `serverURL`; `0` for none)                                                                    |
| `mergeTimeoutMs`          | yes    | yes           | yes                                                                 | —                        | `10000` ms (`0` for none)                                                                                      |
| `internalLinkPattern`     | yes    | yes           | yes                                                                 | —                        | off                                                                                                            |
| `mergeFetch`              | yes    | —             | —                                                                   | as `fetch`               | global `fetch`                                                                                                 |
| `timeoutMs`               | —      | —             | —                                                                   | yes                      | `5000` (floor `250`)                                                                                           |
| `onDiagnostic`            | —      | —             | —                                                                   | yes                      | —                                                                                                              |
| `debug`                   | yes    | yes           | yes                                                                 | —                        | client: dev detection; inline and adapters: `false`                                                            |
| `debounceMs`              | yes    | yes           | yes                                                                 | —                        | `50`                                                                                                           |
| `heartbeatMs`             | yes    | yes           | yes                                                                 | —                        | `0` (off; the admin sends no keepalive)                                                                        |
| `enableA11y`              | yes    | yes           | —                                                                   | —                        | `true`                                                                                                         |
| `a11yLocale`              | yes    | —             | —                                                                   | —                        | detected locale                                                                                                |
| `enableVisibilityGate`    | yes    | yes           | yes                                                                 | —                        | `true`                                                                                                         |
| `visibilityGateThreshold` | yes    | yes           | yes                                                                 | —                        | `50` bindings                                                                                                  |
| `intersectionRootMargin`  | yes    | yes           | —                                                                   | —                        | `'200px'`                                                                                                      |
| `skipUnchanged`           | yes    | yes           | yes                                                                 | —                        | `true`                                                                                                         |
| `dependencies`            | yes    | —             | —                                                                   | —                        | `{}`                                                                                                           |
| `revealEditedField`       | yes    | yes           | yes                                                                 | —                        | `false`                                                                                                        |
| `scopeBindingsByOwner`    | yes    | yes           | yes                                                                 | —                        | `false`                                                                                                        |
| `sanitizerPolicy`         | yes    | yes           | yes                                                                 | —                        | `'strict'`                                                                                                     |
| `eventSourcePolicy`       | yes    | yes           | yes                                                                 | —                        | `'parent-or-opener'`                                                                                           |
| `enableReferrerDetection` | yes    | yes           | yes                                                                 | —                        | `false`                                                                                                        |
| `enableLocalhostMatching` | yes    | yes           | yes                                                                 | —                        | `true`                                                                                                         |
| `strategies`              | yes    | —             | —                                                                   | —                        | — (patch only)                                                                                                 |
| `fragmentEndpoint`        | —      | yes           | as `fragments: { endpoint }`                                        | —                        | — (no fragment client)                                                                                         |
| `routeStrategy`           | —      | yes           | yes                                                                 | —                        | `'router'` in the Next.js, SvelteKit and Nuxt adapters where no `fragments` endpoint is set; `false` elsewhere |
| `onUnfaithfulPatch`       | —      | yes           | yes                                                                 | —                        | `'escalate'`                                                                                                   |
| `autoBind`                | yes    | yes           | yes                                                                 | —                        | `'off'`                                                                                                        |
| `subfieldCoverage`        | yes    | yes           | yes                                                                 | —                        | `'declared'`                                                                                                   |
| `hydration`               | —      | yes           | `'manual'`; the Next.js, Nuxt and SvelteKit adapters set the others | —                        | — (start on `DOMContentLoaded`)                                                                                |
| `softNavigationEvents`    | —      | yes           | set by Astro, Next.js, SvelteKit and Nuxt                           | —                        | `[]`                                                                                                           |
| `resolveRenderer`         | yes    | —             | —                                                                   | —                        | —                                                                                                              |
| `renderRichText`          | yes    | —             | —                                                                   | —                        | built-in Lexical renderer                                                                                      |
| `root`                    | yes    | —             | —                                                                   | —                        | `document`                                                                                                     |
| `autoStart`               | yes    | —             | —                                                                   | —                        | `true`                                                                                                         |
| `validateToken`           | yes    | —             | —                                                                   | —                        | — (stock Payload sends no token)                                                                               |
| `defaults`                | yes    | yes           | yes                                                                 | —                        | `'v2'`, the only value (ADR 0007, row 21)                                                                      |
| `strict`                  | —      | —             | yes                                                                 | —                        | `true`, the only value (ADR 0007, row 36)                                                                      |
| `authorizePreview`        | —      | —             | yes (not Astro's `livePreview()` or the Nuxt module)                | —                        | — (required)                                                                                                   |
| `authorizePreviewModule`  | —      | —             | Astro `mode: 'middleware'`, the Nuxt module                         | —                        | — (the hook by reference, ADR 0024)                                                                            |
| `previewSignals`          | —      | —             | yes                                                                 | —                        | `['query']`                                                                                                    |
| `previewQueryParams`      | —      | —             | yes                                                                 | —                        | `['preview', 'draft', 'livePreview']`                                                                          |
| `inject`                  | —      | —             | yes                                                                 | —                        | `'preview-only'`                                                                                               |
| `autoInject`              | —      | —             | yes                                                                 | —                        | `true`                                                                                                         |
| `shouldInject`            | —      | —             | yes (not Astro's `livePreview()` or the Nuxt module)                | —                        | — (inject on every preview response)                                                                           |
| `manageCsp`               | —      | —             | yes                                                                 | —                        | `'frame-ancestors'` (`true` is an alias)                                                                       |
| `strictDynamic`           | —      | —             | yes                                                                 | —                        | `false`                                                                                                        |
| `frameAncestorsExtra`     | —      | —             | yes                                                                 | —                        | `[]`                                                                                                           |
| `scriptSrcExtra`          | —      | —             | yes                                                                 | —                        | `[]`                                                                                                           |
| `delivery`                | —      | —             | yes (Astro uses `mode`)                                             | —                        | `'inline'`                                                                                                     |
| `assetPath`               | —      | —             | yes, with `delivery: 'asset'`                                       | —                        | `'/payload-live-preview'`                                                                                      |
| `mode`                    | —      | —             | Astro integration only                                              | —                        | `'loader'`                                                                                                     |
| `runtime`                 | —      | yes           | yes                                                                 | —                        | — (the full runtime)                                                                                           |
| `nonce`                   | —      | —             | render helpers only                                                 | —                        | —                                                                                                              |

Three option objects outside these four places have options of their own.
`useLivePreviewDocument()` from `/react` and `/vue` takes `initialData` and
`serverURL` (both required) and names some rows differently: `depth` (`1`),
`enableReferrerDetection` (`false`), `enableLocalhostMatching` (`true`)
([docs/react.md](react.md#the-hook)).
`withLivePreview()` in `next.config.ts` takes `allowedOrigins` (required,
non-empty), `previewQueryParams` (`['preview', 'draft', 'livePreview']`) and
`allowDevOrigins` (`true`) ([docs/nextjs.md](nextjs.md#headers-on-preview-requests)).
`createFragmentEndpoint()` takes `registry`, `authorizePreview` or `authorize`
(exactly one of the two), `render`, `allowedOrigins` and `limits`
(`bodyBytes`, `timeoutMs`, `fieldDepth`, `totalTimeoutMs`)
([docs/hybrid.md](hybrid.md#what-both-decide)). The Payload config plugin has
its own table [below](#payload-config-plugin).

### Why each of these exists

Every option is a decision someone had to be able to make differently. Grouped
by the decision, so the table above can be read as eight questions rather than
fifty-five rows.

- **Which document, and how complete** — `allowedOrigins`, `serverURL`,
  `apiRoute`, `mergeDepth`, `mergeFetch`. Payload 3.x posts raw form values, so
  a relationship arrives as an id; re-fetching through the REST API is the only
  way to show the populated document, and it needs an origin, a route and an
  explicit depth ([below](#serverurl-and-mergedepth)).
- **May this request see a preview** — `previewSignals`, `previewQueryParams`,
  `inject`, `authorizePreview`, `authorizePreviewModule`. Intent is
  client-controlled and authorization is not; both exist because collapsing
  them into one option is exactly the mistake this package is built to avoid
  ([ADR 0006](architecture/0006-authorized-preview-context.md)).
- **How the runtime reaches the page** — `autoInject`, `shouldInject`,
  `delivery`, `assetPath`, `mode`, `runtime`, `nonce`, `hydration`, for a page
  a framework takes over after it is parsed, and `softNavigationEvents`, for
  one whose router replaces content without a load. A site that renders the
  tag itself, one that serves the runtime as a cached asset, and one that ships
  a smaller build all need a different answer, and the wrong default costs
  every visitor bytes ([deployment.md](deployment.md#what-a-public-visitor-pays)).
- **What the response's CSP says** — `manageCsp`, `strictDynamic`,
  `frameAncestorsExtra`, `scriptSrcExtra`. The admin has to be allowed to frame
  the page and the injected script has to be allowed to run, without the package
  ever loosening a policy the site already sends. An entry of
  `allowedOrigins`, `frameAncestorsExtra` or `scriptSrcExtra` that holds `;`,
  `,` or a control character is refused at startup: in the header it would end
  the directive and start one of its own.
- **How an update reaches an element** — `fragmentEndpoint` / `fragments`,
  `routeStrategy`, `onUnfaithfulPatch`,
  `strategies`, `dependencies`, `autoBind`, `subfieldCoverage`. Three
  strategies exist because patching cannot create markup and a route refresh
  cannot be done per keystroke
  ([overview](architecture/overview.md#the-five-objects)); `autoBind` is how a
  page with no `data-payload-field` at all gets its bindings;
  `subfieldCoverage` says whether an edit inside a partly bound group counts
  as unbound unless the page binds or covers that path (`'declared'`, the
  default) or is covered by the bound path beside it (`'descendant'`)
  ([bindings](bindings.md#what-a-page-accounts-for),
  [ADR 0022](architecture/0022-subfield-coverage-is-declared.md)).
- **What the page does with a value** — `sanitizerPolicy`, `resolveRenderer`,
  `renderRichText`, `revealEditedField`, `scopeBindingsByOwner`. Unsaved editor
  input is untrusted input; the rest is how a site renders what it already
  trusts.
- **Which sender is believed** — `eventSourcePolicy`,
  `enableReferrerDetection`, `enableLocalhostMatching`, `validateToken`. A
  page inside an iframe can be addressed by anything that framed it, and each of
  these narrows who counts as the admin.
- **Cost and noise** — `debounceMs`, `heartbeatMs`, `skipUnchanged`,
  `enableVisibilityGate`, `visibilityGateThreshold`, `intersectionRootMargin`,
  `enableA11y`, `a11yLocale`, `debug`, `timeoutMs`, `onDiagnostic`, `root`,
  `autoStart`, `defaults`. Typing produces dozens of messages a second; these
  decide how much work each one causes, how much of it is announced to a screen
  reader, and how loudly the runtime reports what it did.

Notes on the rows that need one:

- An adapter that decides per request refuses an insecure configuration when it is created (when its module loads; `LivePreviewScript` creates one each time it renders, so its first render throws), not on a public response: it requires
  `authorizePreview`, non-empty `allowedOrigins` (`https:` ones in
  production), and no `'referer'` in the resolved `previewSignals`. 2.x called
  this `strict` and could switch it off; 3.0 removed `strict: false`
  (ADR 0007, row 36), refuses it at startup, and still takes `strict: true`.
  Astro's `livePreview()` integration builds no per-request policy in
  `mode: 'inline'` or `'loader'`, which inject at build time; `'middleware'`
  refuses to start unless `authorizePreviewModule` names the hook (below).
- `authorizePreview` runs on requests carrying preview intent. Only a context
  produced by `authorizePreviewRequest()` authorizes; anything else — a
  `{ authorized: true }` literal, an unfrozen copy, `null` — refuses, and a refusal
  leaves the response as rendered: no runtime, no CSP change, no nonce.
  [docs/authorization.md](authorization.md) has the strategies.
- `previewSignals` and `previewQueryParams` are intent, not authorization.
  `inject: 'always'` treats every request as intent, so the hook runs on each.
- `shouldInject` filters script injection only; it never suppresses CSP
  handling. `autoInject: false` keeps CSP management and lets you place the
  tag with `renderLivePreviewScript()` (Astro, Next.js, Nuxt).
- `delivery: 'asset'` replaces the inlined runtime with a bootstrap of a few
  hundred bytes that fetches it as `<assetPath>/runtime.<hash>.js` — but only
  once it finds itself in a preview context. The current Next.js fixture's
  delivery, held by `tests/e2e/specs/public-response.spec.ts`, is 1 344 bytes
  in its direct script element, including the arming for React's first commit
  (ADR 0015), against 158 181 for authorized inline delivery. It fetches one
  response the browser may
  keep for a year, because the file name is the hash of its contents. It needs
  the asset route mounted, which each adapter page shows; the caching, the
  integrity check and what a proxy must not do to the file are in
  [docs/deployment.md](deployment.md#the-runtime-as-a-cached-asset).
- `mode` (Astro): `'loader'`, the default since 3.0, injects a small bootstrap
  that fetches the runtime as a hashed, SRI-verified asset only inside a
  preview; `'inline'` bakes the runtime into every page at build time. Neither
  decides anything per request. `authorizePreview` and `shouldInject` are functions that would have
  to run on one, so both modes refuse them at startup, as they refuse
  `authorizePreviewModule`, and the message names where they can run. The
  options that only describe a request (`previewSignals`,
  `previewQueryParams`, `inject` and the CSP options) are accepted and have no
  effect there, so one options object can be shared. `'middleware'` registers
  the request-time middleware from serialized options, so it cannot carry
  `authorizePreview` or `shouldInject` as functions either. It takes the hook
  by module reference instead, `authorizePreviewModule`, and refuses to start
  without one; register `createLivePreviewMiddleware()`
  yourself for `shouldInject`. The loader asset's caching and CSP are in
  [docs/deployment.md](deployment.md#the-runtime-as-a-cached-asset).
- `authorizePreviewModule` (Astro `mode: 'middleware'`, the Nuxt module): a
  server module whose default export is the `authorizePreview` hook. A path
  beginning with `./` is relative to the project root; a package specifier is
  passed to the bundler unchanged, and so is an alias, except that the Nuxt
  module writes the file an alias names, with its extension, where it finds
  one; a reference beginning `../` is refused. The generated code throws when
  the server loads it if the export is not a function
  ([ADR 0024](architecture/0024-authorization-by-module-reference.md)).
- `manageCsp: 'full'` also manages a nonce'd `script-src`; `strictDynamic`
  adds `'strict-dynamic'`, after which CSP 3 ignores `'self'` and host
  sources, so every script on the page must carry the nonce. When the page's
  policy has no `script-src`, the merge starts from what the browser used
  instead (`default-src`), so the page's own script sources keep working.
  Where that list already lets inline scripts run with `'unsafe-inline'` and
  holds no nonce, hash or `'strict-dynamic'`, the nonce stays out of it unless
  `strictDynamic` asks for it: a nonce would switch `'unsafe-inline'` off for
  the page's own scripts, and the injected one runs under `'unsafe-inline'` too. A `script-src-elem` the page
  sets gets the same sources by the same rule, since browsers ask it for
  script elements. The Next.js
  middleware writes that `script-src` only into a response it injects the
  script into; on any other response, such as `NextResponse.next()`, it keeps
  `frame-ancestors` and warns once in development.
- `fragmentEndpoint` / `fragments` put the fragment client ahead of the runtime
  in the injected script. Every adapter takes `fragments`: the option names a
  same-origin path the runtime posts to, and which framework serves that path
  is the endpoint's business, not the option's. `LivePreviewClient` takes
  `strategies` instead ([docs/hybrid.md](hybrid.md)).
- `routeStrategy: 'after-save'` holds every route render until Payload reports a
  save: before it, a GET shows nothing the editor typed and costs a server render.
  What the page binds is patched in place meanwhile, in the same edit too.
  It also applies beside `fragments`. `LivePreviewClient` takes `routeAfterSave:
true`.
- `routeStrategy: 'router'` is what the Next.js, SvelteKit and Nuxt adapters do
  since 3.0 where neither `routeStrategy` nor `fragments` is set (ADR 0007, row
  40). The route is refreshed after a save, as with `'after-save'`, and only
  through the route refresh the page lent: `LivePreviewNavigation` in Next.js,
  `livePreviewNavigation()` in SvelteKit, the module in Nuxt. A page that lent
  none is not fetched and morphed, and LP0808 says what to render. `false`
  turns it off. The script `livePreviewScriptProps()` builds goes to every
  visitor and carries a route strategy only where the option asks for one.
- On a page a framework hydrates (`hydration: 'react'`, `'vue'` or
  `'sveltekit'`, which the Next.js, Nuxt and SvelteKit adapters set), every
  route strategy refreshes through the lent refresh alone, `true`,
  `'after-save'` and the one a fragment endpoint brings included: the
  framework's reconciler owns that DOM, and a morph of fetched HTML also takes
  away what the browser's own code put under `<body>` (ADR 0007, row 47).
  `true` and `'after-save'` keep deciding when the route is refreshed. A page
  without a hydration owner, as Astro and plain HTML serve it, and one with
  `hydration: 'manual'` keep the fetch and morph.
- `routeStrategy` puts the route strategy alone ahead of the runtime, for a page
  that wants a route refresh without a fragment endpoint. `fragmentEndpoint`
  implies it and the two are never emitted together, because the fragment
  prelude already carries the route strategy. Its GET or registered host
  refresh receives no live-preview fields, so the built-in strategy reports a
  successful render as `partial`. The runtime reapplies reachable bindings;
  server-derived or unbound output may still reflect saved data until Payload
  reports the save, which renders such a route once more
  ([ADR 0018](architecture/0018-route-refresh-fidelity.md)).
- `onUnfaithfulPatch` decides what happens when the runtime knows a patch cannot
  reach what the server would have drawn: a value no renderer can represent, a
  Lexical block whose markup the write has to drop, or a changed field the page
  has no binding for at all. `'escalate'`, the default, hands a patch that fell
  short to the fragment strategy when a boundary covers its element and to the
  route otherwise, and a changed field with no binding to the route alone. It
  does nothing without `fragments` or `routeStrategy` (an unbound field is
  answered by the route strategy, which either option brings, and the Next.js,
  SvelteKit and Nuxt adapters by default) — and says so
  once, as LP0808, the first time it has
  something to hand over and nothing to hand it to; `inspect().fidelity.canEscalate`
  reports whether any strategy exists. `'warn'` reports a patch that fell short
  as LP0411 and keeps it, and a scalar field with no binding is named by LP0203
  under every mode; `'ignore'` keeps the patch silently. The connection's first
  message is no edit: every field counts as changed there, so nothing is
  reported and no render is asked for at once. A page with a field it does not
  bind is rendered once by the next save Payload reports, because the runtime
  does not know which save the page was rendered from
  ([docs/hybrid.md](hybrid.md#a-change-nothing-binds)).
  `inspect().fidelity` counts the findings under every mode — `unfaithful`,
  and `escalated` for the ones a strategy took — so a page that has nowhere to
  escalate to shows the gap rather than hiding it.
  3.0 removed `onUnboundChange`, the 1.x name for the same decision (`'route'`
  meant `'escalate'`): an adapter or the generator given it refuses to start and
  names `pll migrate`, which renames it.
- `hydration: 'react'` holds the runtime's start — no `ready`, no listener —
  until React has committed the tree that holds the bindings, so the first
  write lands on markup React keeps instead of on markup React is about to
  compare with its own render and regenerate
  ([ADR 0015](architecture/0015-first-write-after-hydration.md)). The Next.js
  adapter sets it on every script it emits. `hydration: 'vue'` holds it until
  Vue has mounted the app around the bindings — and, on Nuxt, until a Suspense
  still hydrating at the mount has resolved — so the write is not repaired
  back to the server's value by Vue's hydration; the Nuxt adapter sets it.
  `hydration: 'sveltekit'` holds it until SvelteKit's root has mounted, so
  Svelte's hydration does not set its own text back over the write; the
  SvelteKit handle sets it, and a page served with `csr = false` starts at
  once. A page built by hand with `generateInlineScript()` may set any of
  them. `hydration: 'manual'` holds it until the page calls `markHydrated()`
  from `payload-live-preview`, for a framework this package cannot observe. It
  is the one value an adapter takes, and it replaces the wait the adapter sets
  itself. The call may come before the runtime has loaded. Capped at five
  seconds, then `LP0607`.
- `autoBind: 'unique'` lets the runtime find bindings by value on the
  connection's first message, once: a scalar whose value is the whole content
  of exactly one element in the body is bound to that element as if
  `data-payload-field` stood there, and everything else stays unbound. A
  route refresh keeps those guesses — the fresh markup is searched for them
  again, and for nothing else. A
  declared attribute always wins, `data-payload-no-bind` keeps a subtree out,
  and every guess is stamped `data-payload-guessed` and listed in
  `inspect().bindings.guessed`. Off by default; what it finds and what it must
  never find are in [docs/bindings.md](bindings.md#letting-the-runtime-find-bindings-by-value)
  and [ADR 0014](architecture/0014-auto-binding.md).
- `debounceMs` is the window a burst of messages shares, not a delay on every
  one: the first write of a quiet phase is applied on the next animation frame
  and opens the window, and everything that arrives inside it is coalesced into
  one flush when it closes. A write waits at most 100 ms for that frame: WebKit
  gave a visible preview frame none for seconds (2026-10-22), and the fallback
  timer writes instead. Typing therefore costs one frame at the start of a
  phrase and one at the end of it, not 50 ms per keystroke. `debounceMs: 0`
  removes the window entirely — and with it the merge coalescing that shares it.
- `intersectionRootMargin` may not pull a write in ahead of the fold inside a
  preview iframe. With an implicit root the browser measures the intersection
  against the top-level viewport and clips it to the frame's own box, and a
  preview is always framed. An observation recorded for this package (a footer
  far below a 600 px frame stayed deferred, LP0301, with a margin of `'3000px'`
  as with `'0px'`) is not held by any test here, so treat the option as unproven
  for a framed preview. What does work is the replay — the write lands as soon
  as the element is scrolled into view. `visibilityGateThreshold` does not share
  the doubt: it counts bindings rather than pixels and decides whether the gate
  runs at all, so a page that must stay live below the fold raises it or sets
  `enableVisibilityGate: false`.
- `dependencies` and `data-payload-depends` say the same thing from two sides;
  both matter only under `skipUnchanged`. `revealEditedField` is described in
  [docs/reveal.md](reveal.md), `scopeBindingsByOwner` in
  [docs/bindings.md](bindings.md).

## Payload config plugin

`livePreview()` from `payload-live-preview/plugin` is a separate configuration
surface. It transforms `payload.config.ts`; these options are not serialized
into the frontend runtime:

| Option         | Meaning                                                                                                               | Default     |
| -------------- | --------------------------------------------------------------------------------------------------------------------- | ----------- |
| `baseUrl`      | Frontend origin used by the installed `admin.livePreview.url` callback                                                | required    |
| `collections`  | Collection slug to a path string, `null`, or `({ data, locale }) => string \| null`; `null` means no preview          | `{}`        |
| `globals`      | Global slug to a path string, `null`, or `({ data, locale }) => string \| null`; `null` means no preview              | `{}`        |
| `fallback`     | Path for an unmapped entity or a resolver that returns `''`; `null` means no preview                                  | `'/'`       |
| `previewParam` | Query parameter appended as `<name>=true`; keep a custom name in the adapter's `previewQueryParams`; `null` adds none | `'preview'` |
| `breakpoints`  | Toolbar breakpoints with number or CSS-string dimensions; a supplied list replaces the root list                      | preserved   |
| `order`        | Position among plugins in Payload 3 and 4, which run lower values first                                               | unset (`0`) |

The mapped keys are added to the existing root collection/global lists with
stable order and no duplicates. Other root Live Preview fields are preserved.
The plugin refuses a competing root URL and a URL on a selected entity when
either is already present. A plugin that runs later in Payload's effective
execution order can still replace that URL; make this transform run after
URL-writing plugins with `order`, or compose their callbacks explicitly. It accepts no
signing secret, token or authorization hook. Full setup and conflict rules:
[payload.md](payload.md). The reason this cross-version surface stays structural
and authorization-free is [ADR 0017](architecture/0017-structural-payload-config-plugin.md).

## What the adapters publish per request

The Astro middleware, the SvelteKit handle and the Nuxt server handler or
plugin write three optional keys on the request context — `Astro.locals`,
`event.locals`, `event.context` — typed by `LivePreviewLocals`, exported from
`payload-live-preview/astro`, `payload-live-preview/sveltekit` and
`payload-live-preview/nuxt`:

| Key                               | Set when                                                                      |
| --------------------------------- | ----------------------------------------------------------------------------- |
| `livePreviewNonce`                | Every request except a preview the hook refused                               |
| `livePreviewAuthorization`        | The hook authorized an intent-bearing request; the `AuthorizedPreviewContext` |
| `livePreviewAuthorizationOutcome` | The hook ran at all; `'authorized'` or the refusal outcome                    |

Next.js middleware has no request context; call `authorizePreviewRequest()`
in the route when a page needs the authorization.

## Package entries

The root import does not carry every export. These live only in a focused
entry: `livePreview()` and `buildLivePreviewUrl()` in `/plugin`,
`definePreview()` in `/server`, `createFragmentStrategy()` and
`createRouteStrategy()` in `/fragment`, and `registerLexicalNode()` and
`registerDefaultBlocks()` in `/lexical`.

`payload-live-preview/client` is the one browser entry (ADR 0007, row 46):
everything of the root that runs in a browser, and nothing else. The root
exports every name of `/client` and, beside it, what a server needs: the script
generator, which holds the runtime as text, and the authorization, CSP and
binding helpers. A bundler gives the same bytes for a name from either; a page
that loads an entry without a bundler loads it whole, and there `/client` is
about half the root (the numbers are below).

Since 3.0 the entries are one module graph (ADR 0007, row 43). A module two
entries share is built once, as a chunk both import, so a class or a registry
exists once whichever entries a project imports: a Lexical node or block
renderer registered through `/lexical` is the one the root entry renders with
([docs/renderers.md](renderers.md#renderrichtext-one-renderer-for-ssr-and-preview)).
A server call still names the document it sanitises with
(`sanitizeHtml(html, { document })`, `lexicalToHtml(content, { document })`);
no entry holds one for another. The package is ESM-only: there is no CommonJS
build. A CommonJS file still loads the entries that had one, and `/nextjs`,
with `require()`, which every supported Node answers with the same ES module:
the root, `/client`, `/server`, `/plugin`, `/lexical`, `/fragment` and
`/codegen`. The other entries are for `import`.
Import an entry by its name: the files under `dist/` that the entries share
have names that change with every release. A page that loads an entry in the
browser without a bundler has to serve those files with it, so it serves the
package's `dist/` folder and not one copied file; `/client` is 38 files with
187 kB together, the root 49 files with 376 kB. The files are many because
every module that defines a public name is a file of its own: a bundler that
takes a file whole, as a Next.js project's does, then ships the feature a
project imports and not its neighbours.

Every entry has a stability class, stated here and, for the experimental
ones, as `@beta` on the declarations in the API reports (`etc/api/*.api.md`):

- **Stable** — semver. A removal or a default change waits for 3.0 and is
  recorded in the ADR 0007 ledger; a deprecated alias stays until then.
- **Experimental** — may change in a minor, with a changeset that names the
  change and how to move; the declarations carry `@beta`.
- **Tooling** — programmatic access to what the `pll` commands and the build
  integrations do. It follows the CLI: an option or a finding may change in a
  minor with a changeset, and the exit codes and the report shapes are the
  contract.

The options in the table at the top of this page are all Stable: none of them
carries `@beta`, in the adapter options, the inline configuration, the client or
the runtime.

| Entry                                                | Class        | Contents                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `payload-live-preview`                               | Stable       | Everything `payload-live-preview/client` exports, and the script generator and the authorization, CSP and binding helpers a server calls.                                                                                                                                                                                                 |
| `payload-live-preview/client`                        | Stable       | What runs in a browser: `LivePreviewClient` and `initLivePreview()`, `createDocumentSession()` (`@beta`), `PluginManager` and the built-in plugins, the protocol and origin helpers, the sanitizer, the Lexical renderer, and the keyed morph of ADR 0008 (`morphElement()`, `isMorphBoundary()`, `retainIslandBoundary()`, all `@beta`). |
| `payload-live-preview/lexical`                       | Stable       | `lexicalToHtml()`, `lexicalToPlainText()`, `isLexicalContent()`, `registerLexicalNode()`, `registerBlockRenderer()`.                                                                                                                                                                                                                      |
| `payload-live-preview/fragment`                      | Stable       | `createFragmentStrategy()` and `createRouteStrategy()`: the browser half of fragment boundaries.                                                                                                                                                                                                                                          |
| `payload-live-preview/server`                        | Stable       | `definePreview()`, `authorizePreviewRequest()`, `issuePreviewToken()`, `createPreviewBindings()`, `previewBindingsFromLocals()`, `bind()`.                                                                                                                                                                                                |
| `payload-live-preview/plugin`                        | Stable       | `livePreview()` configures Payload 3 or 4 structurally: one root URL callback, merged entity lists and optional root breakpoints; no authentication or Payload import. Also the lower-level `buildLivePreviewUrl()` callback for manual or nullable routing, which had the entry `/payload` until 3.0.                                    |
| `payload-live-preview/{astro,nextjs,sveltekit,nuxt}` | Stable       | One framework adapter each.                                                                                                                                                                                                                                                                                                               |
| `payload-live-preview/nuxt-module`                   | Stable       | The Nuxt module: registers the Nitro plugin from `nuxt.config.ts`; data options, `authorizePreview` by module reference (`authorizePreviewModule`), no `shouldInject`.                                                                                                                                                                    |
| `payload-live-preview/react`                         | Stable       | `useLivePreviewDocument()`: the merged document as a hook, and `LivePreviewRouteRefresh`, which lends the runtime the router's refresh (needs `react`).                                                                                                                                                                                   |
| `payload-live-preview/vue`                           | Stable       | The same as a composable (needs `vue`).                                                                                                                                                                                                                                                                                                   |
| `payload-live-preview/annotate`                      | Experimental | `livePreviewAnnotate()`: the build-time annotator as a Vite plugin (`@beta`). No `ts-morph`.                                                                                                                                                                                                                                              |
| `payload-live-preview/astro/RichText.astro`          | Stable       | The `RichText` component.                                                                                                                                                                                                                                                                                                                 |
| `payload-live-preview/astro/PreviewBoundary.astro`   | Stable       | The `PreviewBoundary` component.                                                                                                                                                                                                                                                                                                          |
| `payload-live-preview/codegen`                       | Tooling      | Type generation from a Payload config (needs `ts-morph`).                                                                                                                                                                                                                                                                                 |
| `payload-live-preview/codegen/astro`                 | Tooling      | `livePreviewCodegen()`: the Astro integration that runs that generation on start and in `astro dev`.                                                                                                                                                                                                                                      |

`payload-live-preview/astro/middleware-entry` also exists; Astro's
`mode: 'middleware'` registers it and nothing else imports it.

Since 3.0 an entry exports no value marked `@internal`: what is exported is
for a project to use (ADR 0007, row 15).

A few exports serve integrations more than pages:

- `VERSION` (root) is the version of this package, and `generateCspNonce()`
  (root) a base64url nonce for a `script-src` policy; it throws where the
  runtime has no Web Crypto.
- `isLexicalContent()` (root, `/lexical`) says whether a value has the shape
  of Lexical editor state, before it is handed to `lexicalToHtml()`.

- `createDocumentSession()` (`/core`, `@beta`) returns a `DocumentSession`, the
  session behind the React and Vue hooks, for a framework that has no hook
  ([docs/sveltekit.md](sveltekit.md) has a store recipe).
- `isAuthorizedPreviewContext()` (root, `/core`, `/server`) says whether a value
  is a context `authorizePreviewRequest()` made. Since 3.0 that is the only thing
  it accepts: a copy, a JSON round trip and an object built by hand are refused,
  and the context carries no key a reader could write
  ([ADR 0006](architecture/0006-authorized-preview-context.md)).
- `extractCookie()` (`/server`) returns exactly one value for a cookie name from
  a `Cookie` header, or `null` when it is absent, empty, too long or repeated.
- `negotiateProtocol()`, `detectProtocolProfile()` and `CAPABILITY_DECLARATIONS`
  (root, `/core`) are the protocol version, capabilities and Payload profile the
  runtime settles on ([ADR 0010](architecture/0010-protocol-capabilities-by-observation.md)).
- `EventEmitter` (root, `/core`, `/client`, `/plugins`) is the per-instance typed
  emitter behind the client's events: handlers run in registration order, and
  one that throws is logged and isolated.
- `registerBuiltinRenderer()` (root) registers or replaces a field renderer for
  the renderer maps built after the call ([docs/renderers.md](renderers.md)).

## `serverURL` and `mergeDepth`

Payload 3.x posts raw form values on every edit, so relationship and upload
fields arrive as bare ids. With `serverURL` set, the runtime re-fetches the
update through the Payload REST API (`POST` with
`X-Payload-HTTP-Method-Override: GET`, `credentials: 'include'` — the same
request the official client makes) and renders the populated document; on
failure it renders the raw values.

The merge request has a deadline of ten seconds unless you set another:
`mergeTimeoutMs` for the DOM runtime, `timeoutMs` on a hook. When it passes, the
merge is aborted and an answer that comes later is not read. The runtime then
renders the raw values and reports the shortfall, as it does for a merge the
server refused; a hook reports `unavailable` and keeps the last good document
(`tests/unit/core/merge-timeout.test.ts`). A fragment render gives up after 5
seconds and a route refresh after 8.

`0` removes the deadline, which is what 2.x did by default. A merge that never
answers then leaves its update unshown: after ten minutes the DOM runtime still
shows what it showed before, with `inspect().revisions.display` at `pending`, and
a hook still has `isLoading: true` and `status: 'idle'` with no `error`
(`tests/unit/core/merge-deadline.test.ts`), so a stalled Payload API shows up as
an update that never arrives, not as a failure. The default of 10 000 ms is about
seven times the slowest request of a measurement against Payload 3.92.1 (ADR
0026, 2026-11-03); a CMS that answers more slowly than that needs a higher value
(ADR 0007 ledger, row 27).

An update with `fieldSchemaJSON`, which only a Payload 2 admin sends, is
refused, and so is every later update of that sender (`LP0504`,
[ADR 0010](architecture/0010-protocol-capabilities-by-observation.md)).

The DOM runtime asks only when the answer can change what the page shows. A page whose every
binding renders a plain scalar of a top-level field, and a page with no binding,
no island, no `data-payload-fragment` boundary and no `beforeUpdate`/`afterUpdate`
listener, never merge at all; a message that moved no field anything populates is
answered from its own values over the document the last merge resolved. What is
left costs one request that opens a burst of edits and one that closes it — the
window is `debounceMs`, and `debounceMs: 0` turns it off. A field that names a
document keeps the value the last merge resolved until the new one arrives, so a
bare id never reaches the page. One consequence worth knowing: on a page that
reads no populated value, an `afterRead` hook that rewrites a scalar no longer
reaches the preview between saves. `mergeDepth` has no default: every
adapter, `generateInlineScript()` and `LivePreviewClient` throw when
`serverURL` is set without it (`0` means no population). The depth must match the `depth` of the
initial page fetch, or nested relationships that were objects on first load
degrade to ids after the first edit. `definePreview({ serverURL, depth })`
binds both once: where the browser reaches Payload at the same origin as your
server code, spread its `runtimeOptions` (`serverURL`, `apiRoute`, `mergeDepth`)
into the adapter; otherwise pass the browser's origin as `serverURL` and take
`apiRoute` and `mergeDepth` from it. `serverURL` is also the server a media
document's relative `url` resolves against ([Media URLs](renderers.md#media-urls)).
The preview page must reach the Payload API
with the editor's credentials — same-site cookies, or CORS with credentials
([docs/authorization.md](authorization.md)).
