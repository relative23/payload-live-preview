# Astro

Real-time live preview between the Payload admin and an Astro frontend: edit in the CMS, watch the iframe update. This guide starts with a page your server renders, which needs no attribute in its templates, adds the fields that change while the editor types, and ends with [static sites](#static-sites), where every field is marked.

> Payload's framework-independent [`@payloadcms/live-preview`](https://payloadcms.com/docs/live-preview/client) client powers its official React and Vue wrappers. Use a framework hook where a hydrated client tree owns the output. This guide covers Astro markup outside such a tree; an Astro page may use both.

## How it works

```
Payload admin (iframe parent)                      Astro page (iframe)
  Payload saves the draft  ──postMessage──▶  runtime fetches the page again
                                              and applies what changed
  editor types in a field  ──postMessage──▶  runtime writes the value into
                                              the element that is marked for it
```

The first line needs a server that renders the page on request, and nothing in the templates. After each save, the autosave included, the runtime fetches the page, which your server renders from the saved draft, and morphs the result into the open document. The document stays open and keeps its scroll position, and conditional sections, derived values and lists come out as your templates render them.

The second line is for the fields an editor watches while typing. Elements carry `data-payload-field="…"`, and the runtime patches them from the unsaved form values. Both work on the same page.

Environment names used below: `PUBLIC_PAYLOAD_ADMIN_ORIGIN` is the admin origin the browser sees, `PAYLOAD_URL` the Payload origin server code talks to, `PREVIEW_TOKEN_SECRET` the secret shared with the Payload side for signed tokens.

## 1. Install

```bash
npm install payload-live-preview
```

If Payload is a separate project, install the package there too.

## 2. Point the Payload admin at your Astro URLs

The admin has to know which frontend URL to show for each document. In the Payload project's `payload.config.ts`, the config plugin from `payload-live-preview/plugin` maps collections and globals to paths on this site, enables Live Preview for them and installs the `admin.livePreview.url` callback.

```ts
// payload.config.ts
import { livePreview } from 'payload-live-preview/plugin';

export default buildConfig({
  // collections, db, editor …
  plugins: [
    livePreview({
      baseUrl: process.env.FRONTEND_URL ?? 'http://localhost:4321',
      collections: { posts: ({ data }) => `/blog/${String(data['slug'] ?? '')}` },
      globals: { homepage: '/' },
    }),
  ],
});
```

Let the collection save drafts on its own, so that the preview follows the editor without a click on Save:

```ts
// the collection's config in the Payload project
versions: {
  drafts: { autosave: { interval: 375 } },
},
```

`interval` is the wait in milliseconds after the last change; without it Payload waits longer. A collection without an autosave works too, and its preview then follows every save the editor makes.

The callback appends `?preview=true`, which the frontend reads as preview intent — a delivery hint, not a credential. Breakpoints, merge rules and conflicts are in [payload.md](payload.md).

Use `buildLivePreviewUrl` from `payload-live-preview/plugin` instead when another plugin already sets the Live Preview URL, or when the iframe request has to be verifiable without a cookie. The plugin takes no secret, so for the last case wrap the helper's callback and add a token from `issuePreviewToken()`; the module in step 3 then verifies it with the `signed-token` strategy. Both sides are in [authorization.md](authorization.md).

## 3. Render the draft for an editor

Three files make the preview work. The page has to render on request: `output: 'server'`, or `prerender = false` on the page, under an adapter (`npx astro add node` installs the one used here).

```js
// astro.config.mjs
import node from '@astrojs/node';
import { defineConfig } from 'astro/config';
import { livePreview } from 'payload-live-preview/astro';

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [
    livePreview({
      mode: 'middleware',
      authorizePreviewModule: './src/live-preview.ts',
      // Fetch the page again after a save, and not before it.
      routeStrategy: 'after-save',
      // process.env, not import.meta.env: see below.
      allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN],
      // For the fields of step 4: re-fetch the populated document, so that
      // relationship and upload fields render as content, not as IDs.
      serverURL: process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN,
      // Required with serverURL: the population depth (0 for none).
      mergeDepth: 1,
    }),
  ],
});
```

```ts
// src/live-preview.ts (server code: the middleware and your pages import it)
import { authorizePreviewRequest, definePreview } from 'payload-live-preview/server';

const serverURL = import.meta.env.PAYLOAD_URL;

/** Reads a document at one population depth. */
export const preview = definePreview({ serverURL, depth: 1 });

/** Who may see a preview: an editor with a session in this Payload. */
export default (request: Request) =>
  authorizePreviewRequest(request, { type: 'payload-session', serverURL });
```

```astro
---
// src/pages/blog/[slug].astro
import { preview } from '../../live-preview';

const result = await preview.fetchDocument<Post>({
  collection: 'posts',
  where: { slug: { equals: Astro.params.slug ?? '' } },
  // A verified context reads the draft, null the published document.
  authorization: Astro.locals.livePreviewAuthorization ?? null,
  signal: Astro.request.signal,
});
// The read failed, which does not mean that the post is gone.
if (!result.ok) return new Response(null, { status: 503 });
if (result.data === null) return new Response(null, { status: 404 });
const post = result.data;
---
<h1>{post.title}</h1>
{post.subtitle && <p class="lede">{post.subtitle}</p>}
```

`Post` is your document type, generated by `pll-codegen` or written by hand. The session cookie has to reach the Astro server. It does on `localhost`, where ports share cookies, and in production when the admin and the site share a domain and Payload sets the cookie for it (`auth.cookies.domain`); otherwise use the `signed-token` strategy ([Authorization](#authorization)).

Open a post in the admin, switch Live Preview on and edit it. With the interval above and a local server, edits to text, rich text, a checkbox with a conditional section and an array were on the page 0.5 to 1.1 seconds after the last key (measured on 2026-12-14 with Astro 7.5.1, Payload 3.94.2 and Chromium). Each save costs one render of the page per open preview.

The page shows what Payload saved, so nothing appears before the save. Step 4 is for the fields where that is too late.

Astro evaluates `astro.config.mjs` before it loads `.env`, and `import.meta.env` there carries no `PUBLIC_` variables, so an origin read that way is `undefined`. Read `process.env` instead, with the variable set in the environment that runs `astro dev` or `astro build`, or loaded from `.env` with Vite's `loadEnv()`. Code that Astro builds, such as `src/middleware.ts` below, reads `import.meta.env` as usual.

`allowedOrigins` protects the browser's `postMessage` channel; it does not authorize the HTTP request.

A path beginning with `./` is relative to the project root; a package specifier is passed to Vite unchanged, and a reference beginning `../` is refused. The module is server code: the middleware imports it, and so does the frontmatter of your pages; a script in the browser never does. If its default export is not a function, the server says so when it loads. [Authorization](#authorization) describes the hook and its strategies.

The integration serializes its options into the build, so it cannot carry the hook as a function; it takes the module that exports it ([ADR 0024](architecture/0024-authorization-by-module-reference.md)).

## 4. Mark what should change while typing

Everything on the page now follows the save. For the fields an editor watches while typing, name the Payload field on the element that shows it, and the runtime writes each keystroke into that element:

```astro
<h1 data-payload-field="title">{post.title}</h1>
<p data-payload-field="subtitle">{post.subtitle}</p>
<img data-payload-field="hero" data-payload-type="image" src={post.hero.url} alt={post.hero.alt} />
```

An edit that touches only marked fields costs no render of the page. Written by hand, the attributes are in the page for every visitor. `createPreviewBindings()` writes them for an authorized preview alone, and typed by your document:

```astro
---
import { createPreviewBindings } from 'payload-live-preview/server';

// after the read of step 3
const bindings = createPreviewBindings({
  authorization: Astro.locals.livePreviewAuthorization ?? null,
  owner: `collection:posts:${post.id}`,
});
---
<h1 {...bindings.bind<Post>('title')}>{post.title}</h1>
```

Where the output depends on several fields and should still change before the save, one attribute per component is enough: the region is rendered again from the unsaved form state, so conditional sections and derived values come out right without naming a single element. It needs an endpoint on your server ([Fragments](#fragments)).

```astro
<section data-payload-fragment="hero" data-payload-depends="title,subtitle,hero">
  <Hero {...post} />
</section>
```

Which to reach for, and what each costs: [bindings.md](bindings.md#how-much-markup-this-actually-needs). `pll-codegen annotate` writes further field bindings into a file in which you have bound one field of the same document, and reports every element it leaves alone with the reason.

### Rich text

Rich text is written from the value shape, and on an element with no `data-payload-type` a value that holds an upload, a relationship or a block has the runtime ask Payload to fill those nodes in. The `<RichText />` component renders the field through the same built-in Lexical serializer the runtime uses for live patches, which reduces drift between the server render and the preview and gives an empty field a stable anchor. Exact markup parity also needs the same sanitizer availability and the same custom node and block registrations in both JavaScript realms; server-side registrations are not copied into the prebuilt inline runtime.

```astro
---
import RichText from 'payload-live-preview/astro/RichText.astro';
---
<RichText value={post.body} field="body" class="prose" />
```

On a server without a global DOM, pass the document the sanitizer should parse
with as the `document` prop (linkedom's `parseHTML(...).document`, for example);
it is per render, so two requests never share one. Up to 2.2.0 a linkedom
document left the markup unsanitised; 2.2.1 fixes that
([docs/security.md](security.md#html-sanitization)). Without the prop the
component has the global document or none, and with none the render throws
instead of returning unsanitised markup
([ADR 0025](architecture/0025-lexical-render-can-require-a-document.md));
`requireDocument={false}` is the 2.x behaviour, the markup as rendered with one
warning.

## Authorization

Draft reads need a server-side decision. The middleware makes the decision through `authorizePreview`, which is the default export of the module in step 3. The hook runs only on requests carrying preview intent, and a refusal leaves the response exactly as rendered: no runtime, no CSP change, no nonce in `Astro.locals`. The verified context is published as `Astro.locals.livePreviewAuthorization` and the hook's outcome (`'authorized'`, `'expired'`, `'missing-credential'`, …) as `Astro.locals.livePreviewAuthorizationOutcome`. A response the middleware changed is sent with `Cache-Control: private, no-store`. The middleware refuses an insecure configuration instead of serving it. `astro dev` and `astro build` stop when the integration in `mode: 'middleware'` names no hook (`authorizePreviewModule`). The other rules, and a hand-composed `createLivePreviewMiddleware()` without `authorizePreview`, are checked when Astro loads the middleware, which is with the first request: with no explicit `allowedOrigins`, with an `http:` admin origin, or with referer trust, the server starts and every request answers with a 500 that names the rule, so no runtime is ever served. An `http:` origin passes only where `NODE_ENV` is `development` or `test`. `astro dev` sets `development`; a built server you try out locally needs `NODE_ENV=test node ./dist/server/entry.mjs`.

To combine the middleware with your own, compose `createLivePreviewMiddleware()` yourself and take `livePreview()` out of `integrations`; left there without `mode: 'middleware'`, it would write the static bootstrap into every page. The middleware takes the hook as a function:

```ts
// src/middleware.ts
import { createLivePreviewMiddleware } from 'payload-live-preview/astro';
import authorizePreview from './live-preview';

export const onRequest = createLivePreviewMiddleware({
  authorizePreview,
  routeStrategy: 'after-save',
  allowedOrigins: [import.meta.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN],
  serverURL: import.meta.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN,
  mergeDepth: 1,
});
```

`Astro.locals` is typed through `App.Locals`; extend it once with the adapter's `LivePreviewLocals`. Every key is optional: the nonce is withheld after a refusal, and the other two exist only once the hook ran on a request carrying preview intent.

```ts
// src/env.d.ts
import type { LivePreviewLocals } from 'payload-live-preview/astro';

declare global {
  namespace App {
    interface Locals extends LivePreviewLocals {}
  }
}
```

To place the tag yourself, give the middleware `autoInject: false`: it still decides and publishes on `Astro.locals`, merges the CSP under the default `manageCsp`, and marks an authorized response `private, no-store`, but injects nothing. `renderLivePreviewScript()` from `payload-live-preview/astro` returns the complete tag for `<Fragment set:html={…} />`. It builds the tag for whoever renders it, so render it only when `Astro.locals.livePreviewAuthorization` is set, and pass the same options with `nonce: Astro.locals.livePreviewNonce`.

Three strategies exist. `payload-session` is the one in step 3: it forwards exactly one cookie (`payload-token`) to `/api/users/me`. `signed-token` verifies a short-lived HMAC token the Payload side mints with `issuePreviewToken()` — bound to this site, this path, the locale and a few minutes — which is how a preview works without a cookie crossing origins. `verifier` is your own async function for an SSO or edge-auth setup; it returns claims or `null`. [authorization.md](authorization.md) has all three and the threat model behind them.

`definePreview` has no draft default: `authorization` is the decision, and `depth` is written once for the read. Never attach a long-lived API key or service token merely because `hasPreviewIntent()` returned `true`. One decision governs the draft flag, forwarded credentials, attribute emission, CSP changes and runtime injection together; a page cache of your own consumes the same decision. `<RichText />` and `<PreviewBoundary>` follow it under the middleware: a response `authorizePreview` did not authorize keeps their elements without any `data-payload-*`. On a prerendered page, which has no request to decide for, they write their attributes on every response (`<RichText />` without `field` writes none).

### Intent-only delivery is not authorization

Preview intent alone changes no response, and `hasPreviewIntent()` only detects it: anyone can add the query parameter or load a page in an iframe. The signals are the query parameter (`preview`, `draft` or `livePreview` set to `true` or `1`) and, through `previewSignals`, `Sec-Fetch-Dest: iframe`; all of them are client-controlled, so they only decide whether the hook runs. Through 2.x `strict: false` or `defaults: 'v1'` let a middleware without a hook inject on intent; 3.0 removed both (ADR 0007, rows 36 and 21), and a middleware given either refuses to start.

## Static sites

A static build has no server that could render the draft, so the preview shows the fields you mark ([step 4](#4-mark-what-should-change-while-typing)) and nothing else. The setup is the integration alone, without an adapter and without the module:

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import { livePreview } from 'payload-live-preview/astro';

export default defineConfig({
  integrations: [
    livePreview({
      allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN],
      serverURL: process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN,
      mergeDepth: 1,
    }),
  ],
});
```

`mode` selects how the runtime reaches a static page. `'loader'` and `'inline'` are delivery choices and not authorization boundaries: neither changes a response header, carries a nonce or reads a draft, and the injected runtime does not start at all outside a preview frame. For that reason both refuse `authorizePreview`, `shouldInject` and `authorizePreviewModule` at startup instead of leaving a hook in the configuration that nothing would call.

**`'loader'` (the default)** keeps the pages small. Each page carries a bootstrap of a few hundred bytes that checks the preview context and fetches the runtime as a content-hashed, SRI-verified asset only inside a preview. The asset is published once at `/_payload-live-preview/runtime.<hash>.js` (below Astro's `base`, when one is set), cached across every page, and identical for every site on the same package version, so it carries no deployment secret. `astro dev` serves the same path from memory. The price is one extra request the first time an editor opens a preview.

Under a strict CSP the asset is a same-origin script with an `integrity` attribute and needs no `'unsafe-inline'`. The bootstrap is an inline `<script>` without a nonce, because a static build has no request to derive one from; its content is deterministic for a package version and configuration, so a `'sha256-…'` source expression covers it.

**`'inline'`** bakes the runtime into every page at build time. It works without a second request, and every ordinary visitor downloads about 45 KiB gzip with the default inline script for a feature only an editor uses. It was the default until 3.0 (ADR 0007, row 33); name it to keep that delivery:

```ts
livePreview({
  mode: 'inline',
  allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN],
}),
```

## Fields that may be empty: `PreviewBoundary`

The runtime patches elements that exist. A field that renders nothing when empty has no element to patch: on a page set up as in step 3 it appears with the next save, on a static page not at all. The component renders the anchor always — hidden while empty, out of layout and out of the accessibility tree — and the runtime unhides it the moment a value arrives:

```astro
---
import PreviewBoundary from 'payload-live-preview/astro/PreviewBoundary.astro';
---
<PreviewBoundary field="subtitle" value={page.subtitle} as="p" class="lede">
  {page.subtitle}
</PreviewBoundary>
```

It writes `data-payload-strategy="patch"` explicitly. Markup whose conditional logic cannot be expressed as a patch target — a component that appears or disappears with its own islands and scripts — is what the fragment strategy is for.

## Fragments

Wrap such a component in a `data-payload-fragment` boundary, export an endpoint from a route with `createFragmentEndpoint()` (from `payload-live-preview/astro`), and pass its path to the integration or the middleware as `fragments: { endpoint: '/payload/fragment' }`, with a trailing slash under `trailingSlash: 'always'` ([hybrid.md](hybrid.md#what-a-deployment-needs)). The runtime then posts the unsaved fields to that endpoint and morphs the server-rendered result in. Keep `routeStrategy: 'after-save'` beside it, so that the rest of the page still waits for the save. A boundary on a page without a configured endpoint is patched instead and reports `LP0806` once. Markup, endpoint, registry and deployment requirements: [hybrid.md](hybrid.md).

`PreviewBoundary` and `RichText` read the verdict the middleware published. Where `authorizePreview` decides, a response it did not authorize keeps the element and carries no `data-payload-*`. A prerendered page or a page outside the middleware has no request to decide for, so it keeps the attributes, as `mode: 'inline'` does.

## Client navigation

With Astro's `<ClientRouter />` no bridge is needed: the integration declares `astro:page-load`, so after each swap the runtime rebuilds its bindings and reapplies the last accepted editor document. The first `astro:page-load` of a document is ignored, because it is not a router commit. The Next.js, SvelteKit and Nuxt guides install a small host bridge instead ([deployment.md](deployment.md#navigation)).

## Gotchas

- **Empty fields need an anchor to change while typing.** If you render a binding only when the field is non-empty, editing a previously-empty field has nowhere to land. Render the node unconditionally (`<div data-payload-field="subtitle">{subtitle ?? ''}</div>`) or use `PreviewBoundary`.
- **What a refresh keeps.** After a save the open page is brought in line with the one your server rendered. An element that both have stays in place, with its focus and what was typed into it, also when a conditional element before it comes or goes. Siblings of one tag are told apart by their `id`, their classes, their attributes and their text. Only a `data-payload-key` on each is certain: set it where two siblings can look the same in all of these, and in a list whose items an editor reorders or replaces one by another. An element your scripts add and the server does not render is removed; Astro's dev toolbar goes this way in the preview frame. To keep such content, render its container on the server with `data-payload-owned`.
- **Client islands.** Bind fields in server-rendered regions. A hydrated island that re-renders a bound node overwrites the live patch; mark its root with `data-payload-island` so the runtime never patches or morphs into it. Native `<astro-island>` roots are also boundaries. While Astro keeps their `ssr` marker, the runtime holds the current snapshot and sends it after hydration removes the marker ([renderers.md](renderers.md#islands)). An island inside a fragment hydrates from the build's own modules and takes later revisions through Astro's props handoff; its container needs `resolve: resolveIslandModule` ([hybrid.md](hybrid.md#first-use-astro-resources), ADR 0021). Only React islands with `client:load` are measured there.
- **`Referrer-Policy: no-referrer`** on the admin removes the referrer fallback of origin detection. That fallback is on only with `enableReferrerDetection: true`, so under the defaults the header changes nothing. Set `allowedOrigins` explicitly either way (you already do).
- **`serverURL` credentials.** Browser-side REST merging uses `credentials: 'include'`; Payload still has to authorize that request. The initial server-side draft read forwards only the credentials the verified context carries.

## Working examples

- [`examples/astro-payload`](../examples/astro-payload) — a static page with marked fields, the integration in `mode: 'loader'`.
- [`examples/astro-inline`](../examples/astro-inline) and [`examples/astro-middleware`](../examples/astro-middleware) — the same page with the runtime in every page, and rendered on request with `authorizePreviewModule`.
- [`examples/astro-hybrid`](../examples/astro-hybrid) — server-rendered fragments behind a hand-composed middleware that mints a preview token for the framed URL; the middleware and the fragment endpoint verify that token with the `signed-token` strategy.

## Next

The reading path continues in [README.md](README.md): data attributes and field types in [bindings.md](bindings.md), every option in [options.md](options.md). When something does not update, [troubleshooting.md](troubleshooting.md).
