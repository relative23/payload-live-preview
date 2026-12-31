<h1>
  <a name="payload-live-preview"></a>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/relative23/payload-live-preview/main/brand/logo-on-dark-plate.svg">
    <img src="brand/logo.svg" alt="Payload Live Preview" width="468">
  </picture>
</h1>

[![CI](https://github.com/relative23/payload-live-preview/actions/workflows/ci.yml/badge.svg)](https://github.com/relative23/payload-live-preview/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node >= 24](https://img.shields.io/badge/node-%3E%3D24-brightgreen)](package.json)
[![Payload 3.90+ / 4.x pre-release](https://img.shields.io/badge/Payload-3.90%2B%20%2F%204.x%20pre--release-black)](#compatibility)
[![npm](https://img.shields.io/npm/v/payload-live-preview?color=cb3837&logo=npm)](https://www.npmjs.com/package/payload-live-preview)

![Type in Payload. Your site follows. On the left, the Heading field of the Payload admin, with "Your site follows." being typed into it. On the right, the page, whose h1 carries data-payload-field="heading", shows the same words. For Astro, Next.js, SvelteKit, Nuxt and plain HTML](.github/social-preview.png)

> **Live preview for Payload CMS on server-rendered and static sites** — Astro, Next.js, SvelteKit, Nuxt and plain HTML.

Payload publishes the framework-independent `@payloadcms/live-preview` client and the official `@payloadcms/live-preview-react` and `@payloadcms/live-preview-vue` wrappers. Those hooks feed a hydrated component tree; they do not own server markup outside that tree. This package covers that markup. On a page your server renders it needs no attribute in your templates: after every save in the admin, the autosave included, the page is rendered again from the draft and the changes are applied without a full-page reload. Mark a field and it changes as the editor types; mark a region and your server renders it from the unsaved form. A static page has no server to render the draft, so there you mark its fields. Client-rendered apps can instead use this package's React or Vue entry. Its sanitizer is strict by default, and an adapter that decides per request does not start without `authorizePreview`; static delivery has no request to authorize. The package has no direct dependencies; framework entries use optional peers.

One runtime serves every framework. The Astro, Next.js, SvelteKit and Nuxt adapters authorize a preview request, merge `frame-ancestors` into your CSP and render fragment boundaries on your server, and each adapter's example app runs end to end against a real Payload admin in Chromium, Firefox and WebKit on every push to `main` and on pull requests. Where the adapters differ, the difference comes from the framework: [Frameworks](#frameworks) lists it.

**New here?** Configure Payload, add your framework's adapter under [Quick start](#quick-start), and mark fields once the preview works. The [documentation index](docs/README.md) has the reading path.

## Walkthrough

A two-minute tour of `payload-live-preview` 3.1.1 in the Payload 3.97 admin, with sound: the setup, then the three ways a page follows the form, each first as code and then in the admin (a template without markup that the server renders again after a save, a named field that changes while it is typed, a component rendered from the unsaved form), lists, images, rich text and relationships, one edit followed by eight frontends, what a visitor receives, and `pll doctor`. The pictures come from the running admin and sites, with the admin's form enlarged. What happens in them plays the music: keys, clicks, scrolling and the path of the pointer. The prints on the demo site are by Utagawa Hiroshige, from the open collection of The Metropolitan Museum of Art.

https://github.com/user-attachments/assets/55fdb698-c6d0-4239-a976-d2bf79b6a9f2

## Highlights

- **One runtime, every frontend.** One TypeScript runtime compiled to a self-contained inline script of about 45 KB gzip, 48 to 50 KB once the route or fragment prelude is appended ([docs/options.md](docs/options.md)). The adapters for Astro, Next.js, SvelteKit and Nuxt deliver it; where they decide per request they also authorize the request, merge `frame-ancestors` into your CSP and mark the changed response `private, no-store`. They provide the fragment endpoint and, outside Astro, the route that serves the runtime asset.
- **Patch, fragment, route.** A binding is patched in place; a `data-payload-fragment` boundary is rendered again by your server from the unsaved form state; a patch that fell short, or a change nothing binds, goes to the fragment render or a route refresh when the page has one ([below](#patch-fragment-route)).
- **Delivery.** Inline, or a bootstrap that fetches the content-hashed, SRI-verified runtime only inside a preview (`delivery: 'asset'`; Astro's static equivalent is `mode: 'loader'`). Where something decides per request — Astro's middleware, `await LivePreviewScript(…)` in Next.js, the SvelteKit handle, the Nuxt Nitro plugin — a public visitor receives no script at all ([docs/deployment.md](docs/deployment.md#what-a-public-visitor-pays)).
- **Payload 3.x native.** `serverURL` re-fetches the populated document, like the official client, so relationship and upload fields render as content rather than as IDs — but only when an edit needs one: in the DOM runtime, typing into a text field costs no request, and a burst on a relationship costs two requests, at its start and its end, rather than one per keystroke.
- **Lexical renderer.** 20 node types including `upload`, `relationship`, `block`, `autolink`, tabs, indent and RTL, with rich-text detection from the value shape, which also decides when Payload is asked to fill in uploads and relationships. An unknown node renders only its children; a block with no registered renderer becomes an empty placeholder, and the live write keeps the markup your server rendered in its place when the two trees line up. The prebuilt inline runtime cannot register block renderers.
- **Hooks for client-rendered apps.** `useLivePreviewDocument()` from `payload-live-preview/react` or `/vue` hands the merged document to your component tree ([docs/react.md](docs/react.md), [docs/vue.md](docs/vue.md)).
- **Tooling.** `pll doctor <url>` requests a page as a visitor and as the admin's iframe and reports the difference, and `pll doctor --updates` asks the registry whether a newer version is published; `pll migrate` rewrites the names and entries a major release renamed or moved; `pll init` writes the quick start's files for a project's framework; `pll-codegen` generates types from the Payload config, and `pll-codegen annotate` finds the bindings a template can take unambiguously.
- **Authorization before anything privileged.** Where an adapter decides per request with `authorizePreview`, draft reads, runtime injection, CSP changes and binding attributes follow one verified decision, and the client-controlled intent signals unlock nothing. The setups that decide less are named under [Security model](#security-model).
- **Strict by default.** Escape-by-default sanitizer, URL and `srcset` validation, policed attribute writes, prototype-pollution guards, per-instance clients, typed bindings with `pll-codegen`.
- **Also in the box.** `revealEditedField` scrolls the field being typed in into view ([docs/reveal.md](docs/reveal.md)); a hydrated island keeps its subtree and re-renders itself from a `payload-live-preview:update` event ([docs/hybrid.md](docs/hybrid.md#islands-on-the-same-page)); `data-payload-owner` scopes bindings on a page that previews several documents, `PreviewBoundary` keeps an anchor for a field that is still empty, and `autoBind: 'unique'` finds bindings by value ([docs/bindings.md](docs/bindings.md)); array items render from a template through a keyed morph (`morphElement()` in `payload-live-preview/client`); an `aria-live` region announces connect, update and disconnect; the runtime binds again after a back/forward-cache restore or a soft navigation, and the Next.js, SvelteKit and Nuxt adapters wait for hydration before the first write.

## Compatibility

| Payload | Status                                          | Tested                                                                                                     |
| ------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 3.90.0+ | supported                                       | the real admin on every push (3.97.0; Chromium, Firefox, WebKit), and against `payload@latest` every day   |
| 4.x     | pre-release, followed; official with 4.0        | captured beta messages on every push; the real admin against `payload@beta` every day, as an early warning |
| 2.x     | not supported: use the 2.x line of this package | —                                                                                                          |

<!-- compat-matrix:start -->

| Framework | Supported               | Tested in CI on every push (version, browsers)      |
| --------- | ----------------------- | --------------------------------------------------- |
| Astro     | >=7.2.8 <8.0.0          | 7.5.5 (chromium, firefox, webkit)                   |
| Next.js   | App Router, 15.5 and 16 | 16.5.3 (chromium, firefox, webkit); 15.x (chromium) |
| SvelteKit | 3.x                     | 3.7.0 (chromium, firefox, webkit)                   |
| Nuxt      | 4.x                     | 4.7.1 (chromium, firefox, webkit)                   |

Node >=24.0.0; the unit and integration suites run on Node 24, 26.

<!-- compat-matrix:end -->

`payload` is an optional peer, `>=3.90.0 <4.0.0 || ^4.0.0-0`, so npm never installs it. The range begins at 3.90.0 because every Payload 3 release before it carries critical advisories that are patched only there. Payload 4 pre-releases need Node 24.22.1 or later. This package needs Node 24 or newer; a site on Payload 2 or an older Node stays on the 2.x line ([Upgrading to 3.0](docs/migration.md#upgrading-to-30)). What runs against each version, and what differs between Payload 3 and 4: [docs/compatibility.md](docs/compatibility.md).

## Install

```bash
npm install payload-live-preview
```

The root `payload-live-preview` carries the client, the inline script generator, the renderers and the built-in plugins. `payload-live-preview/client` is the same without the script generator and the server helpers: everything that runs in a browser, for a page that loads the entry without a bundler. `payload-live-preview/plugin` configures Payload's root Live Preview panel and also exports the lower-level URL builder, `buildLivePreviewUrl()`. `payload-live-preview/astro`, `/nextjs`, `/sveltekit` and `/nuxt` hold one framework adapter each; `/nuxt-module` registers the Nuxt one from `nuxt.config.ts` and takes `authorizePreview` by module reference, `authorizePreviewModule` ([docs/nuxt.md](docs/nuxt.md)). `payload-live-preview/server` is the privileged surface for server code: `definePreview()`, `authorizePreviewRequest()`, `issuePreviewToken()` and `createPreviewBindings()`. Every focused entry is listed in [docs/options.md](docs/options.md).

### Verifying a release

Every version since 1.0.1 is built and published by this repository's release workflow, and npm records where it came from. In a project that has the package installed, npm checks it:

```bash
npm audit signatures
```

It verifies npm's registry signature, which says the archive is the one published under this name and version, and the provenance attestation, which says that archive was built by this repository's release workflow from the commit its tag points at. What the two cover, and what neither does: [SECURITY.md](SECURITY.md#verifying-a-release).

## Configure Payload

The config plugin enables mapped collections and globals, installs their shared
URL callback and can set the toolbar breakpoints. It is structural across
Payload 3 and 4 and imports neither version:

```ts
import { livePreview } from 'payload-live-preview/plugin';

export default buildConfig({
  plugins: [
    livePreview({
      // Your site's origin. In development: Astro 4321, Next.js and Nuxt 3000, SvelteKit 5173.
      baseUrl: process.env.FRONTEND_URL ?? 'http://localhost:3000',
      collections: {
        posts: ({ data }) => `/blog/${String(data['slug'] ?? '')}`,
        services: ({ data, locale }) => `/${locale ?? 'en'}/services/${String(data['slug'] ?? '')}`,
      },
      globals: {
        homepage: '/',
      },
      breakpoints: [
        { label: 'Mobile', name: 'mobile', width: 375, height: 667 },
        { label: 'Desktop', name: 'desktop', width: 1440, height: 900 },
      ],
    }),
  ],
});
```

Existing root collection/global lists are kept in order and deduplicated with
the mappings. Existing breakpoints stay when the option is omitted; supplying
it replaces the list. A competing root URL or a URL on a selected entity that
already exists when this transform runs is a configuration error. Make this
transform run after any plugin that may write a Live Preview URL in Payload's
effective execution order (Payload 3 and 4 sort by the `order` option), or
compose both routing policies explicitly. A resolver or the `fallback` may be
`null` for a document without a preview on Payload 3 and 4. The complete merge
and conflict rules are in [docs/payload.md](docs/payload.md).

In the Payload 3.94.2 admin, a collection document gets its native Live
Preview after its first save. The create screen has no preview toggle and no
frame, for a function-valued URL and for a fixed string alike. The frame that
appears after the save loads the URL the plugin's function builds from the saved
document. `tests/real-payload/surface-create.spec.ts` checks this in Chromium,
Firefox and WebKit.

Payload 4 is still a pre-release. The plugin was measured against its betas
outside CI ([docs/compatibility.md](docs/compatibility.md#what-runs-against-each-version),
[ADR 0017](docs/architecture/0017-structural-payload-config-plugin.md)).

Use the lower-level callback when another plugin owns the surrounding config:

```ts
import { buildLivePreviewUrl } from 'payload-live-preview/plugin';

export default buildConfig({
  admin: {
    livePreview: {
      url: buildLivePreviewUrl({
        baseUrl: process.env.FRONTEND_URL ?? 'http://localhost:3000',
        collections: {
          posts: ({ data }) => `/blog/${String(data['slug'] ?? '')}`,
          services: ({ data, locale }) =>
            `/${locale ?? 'en'}/services/${String(data['slug'] ?? '')}`,
        },
        globals: {
          homepage: '/',
        },
        fallback: '/', // unmapped documents, and resolvers that return '', land here
      }),
      breakpoints: [
        { label: 'Mobile', name: 'mobile', width: 375, height: 667 },
        { label: 'Desktop', name: 'desktop', width: 1440, height: 900 },
      ],
      collections: ['posts', 'services'],
      globals: ['homepage'],
    },
  },
});
```

The helper appends `?preview=true`, one of the query parameters (`preview`, `draft`, `livePreview`) the adapters read as preview intent. The parameter is client-controlled: it selects delivery and never authorizes draft access. A hand-written `url: ({ data, locale, collectionConfig, globalConfig }) => string` callback works the same way; the [official docs](https://payloadcms.com/docs/live-preview/overview) have the full contract. The helper's nullable overload lets a resolver return `null` for a document without a route, and `fallback: null` declines every unmapped one; Payload 3 then shows no iframe. Payload 2.32.3's published callback result is string-only, so use the non-null overload and a string fallback there, and keep the config plugin's resolvers to strings.

The config plugin accepts no signing secret or token option. Where no session
cookie crosses origins, the manual `signed-token` URL callback is a Payload 3
server-side integration only.
[docs/authorization.md](docs/authorization.md) explains that boundary, the
open multi-request token lifecycle, the `payload-session` and `verifier`
strategies, and the initial draft read.

## Quick start

Install the package, give the Payload admin your site's URLs ([Configure Payload](#configure-payload)), then add your framework's adapter. Two things make the preview follow the admin without any markup:

- The page reads the draft for an authorized preview, and the published document for everybody else. The Astro block below shows it with `definePreview()`; the other guides have the same read for their framework.
- The collection saves drafts on its own, with `versions: { drafts: { autosave: { interval: 375 } } }` in the Payload config. Without an autosave the page follows every save the editor makes.

After a save the page is rendered again and the changes appear in place. To have a field change with every keystroke, [mark it](#mark-what-should-change-while-typing). On a static site that is the only way, because no server is there to render the draft. Each framework guide names its runnable example.

The snippets read the admin origin the browser sees from `PUBLIC_PAYLOAD_ADMIN_ORIGIN` and, where they authorize, Payload's own origin from `PAYLOAD_URL`; the Next.js layout also needs the site's own origin as `SITE_ORIGIN`. The `payload-session` strategy accepts an editor signed in to that admin ([docs/authorization.md](docs/authorization.md)).

`npx pll init`, run in the site's project, writes the files of its framework's guide below where the project has none. For a file the project already has (under that name, another module extension or as a folder's index), for a file that imports a package `package.json` does not name or depends on a file or an environment name the project does not have in place, for a file whose folder links out of the project, and for the example page it prints the block instead, and it ends with the config plugin block for Payload. It reads the framework off `package.json` (`--framework` names it, `--dry-run` writes nothing) and never changes a file that exists.

### Astro

For pages Astro renders on request, with an adapter such as `@astrojs/node`:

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
      // After a save, the autosave included, the page is rendered again and updated in place.
      routeStrategy: 'after-save',
      // process.env: import.meta.env carries no PUBLIC_ variables in this file.
      allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN],
      // For fields you mark: populate relationships and uploads, to this depth.
      serverURL: process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN,
      mergeDepth: 1,
    }),
  ],
});
```

```ts
// src/live-preview.ts
import { authorizePreviewRequest, definePreview } from 'payload-live-preview/server';

const serverURL = import.meta.env.PAYLOAD_URL;

export const preview = definePreview({ serverURL, depth: 1 });

export default (request: Request) =>
  authorizePreviewRequest(request, { type: 'payload-session', serverURL });
```

```astro
---
// src/pages/blog/[slug].astro
import { preview } from '../../live-preview';

const result = await preview.fetchDocument<{ title: string }>({
  collection: 'posts',
  where: { slug: { equals: Astro.params.slug ?? '' } },
  // The draft for an authorized preview, the published post for everybody else.
  authorization: Astro.locals.livePreviewAuthorization ?? null,
});
// The read failed, which does not mean that the post is gone.
if (!result.ok) return new Response(null, { status: 503 });
if (result.data === null) return new Response(null, { status: 404 });
const post = result.data;
---

<html lang="en">
  <head><title>{post.title}</title></head>
  <body><h1>{post.title}</h1></body>
</html>
```

A public visitor gets no preview script. The guide goes on from here to fields that change while typing and to fragments: [docs/astro.md](docs/astro.md).

### Astro, static build

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import { livePreview } from 'payload-live-preview/astro';

export default defineConfig({
  integrations: [
    livePreview({
      // process.env: import.meta.env carries no PUBLIC_ variables in this file.
      allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN],
      // Payload 3.x: populate relationship/upload fields via REST merge
      serverURL: process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN,
      // Required alongside serverURL: the population depth, 0 for none.
      mergeDepth: 1,
    }),
  ],
});
```

A static page shows the fields you [mark](#mark-what-should-change-while-typing). By default every page carries a bootstrap of a few hundred bytes, which fetches the runtime as a content-hashed asset only inside the admin's preview frame (`mode: 'loader'`). `mode: 'inline'` writes the whole runtime into every page instead: [docs/astro.md](docs/astro.md#static-sites).

### Next.js (App Router)

```tsx
// app/layout.tsx
import type { ReactNode } from 'react';
import { headers } from 'next/headers';
import { LivePreviewScript } from 'payload-live-preview/nextjs';
import { LivePreviewNavigation } from 'payload-live-preview/nextjs/client';
import { authorizePreviewRequest } from 'payload-live-preview/server';

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Awaited, not rendered as <LivePreviewScript />: docs/nextjs.md says why.
  const livePreview = await LivePreviewScript({
    request: new Request(process.env.SITE_ORIGIN!, { headers: await headers() }),
    // A layout cannot see the query string, so the verdict is the gate.
    inject: 'always',
    allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!],
    serverURL: process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!,
    mergeDepth: 1,
    authorizePreview: (request) =>
      authorizePreviewRequest(request, {
        type: 'payload-session',
        serverURL: process.env.PAYLOAD_URL!,
      }),
  });
  return (
    <html lang="en">
      <head>{livePreview}</head>
      <body>
        {/* Refreshes the route through the App Router after a save. */}
        <LivePreviewNavigation />
        {children}
      </body>
    </html>
  );
}
```

Awaited in the layout, the server component returns nothing for a request that is not an authorized preview. After a save, `LivePreviewNavigation` has the router refresh the route. The adapter middleware merges `frame-ancestors` and marks the preview response `private, no-store`: [docs/nextjs.md](docs/nextjs.md).

### SvelteKit

```ts
// src/env.ts
import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  // A missing variable arrives as the empty string.
  PUBLIC_PAYLOAD_ADMIN_ORIGIN: { schema: (input) => input ?? '' },
  PAYLOAD_URL: { schema: (input) => input ?? '' },
});
```

```ts
// src/hooks.server.ts
import { PAYLOAD_URL, PUBLIC_PAYLOAD_ADMIN_ORIGIN } from '$app/env/private';
import { livePreviewHandle } from 'payload-live-preview/sveltekit';
import { authorizePreviewRequest } from 'payload-live-preview/server';

export const handle = livePreviewHandle({
  allowedOrigins: [PUBLIC_PAYLOAD_ADMIN_ORIGIN],
  // Payload 3.x: re-fetch the populated document; mergeDepth is required with serverURL.
  serverURL: PUBLIC_PAYLOAD_ADMIN_ORIGIN,
  mergeDepth: 1,
  // Required: without the hook the handle refuses to
  // start, and every route fails, not only the preview.
  authorizePreview: (request) =>
    authorizePreviewRequest(request, { type: 'payload-session', serverURL: PAYLOAD_URL }),
});
```

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
  import { afterNavigate, invalidateAll } from '$app/navigation';
  import { livePreviewNavigation } from 'payload-live-preview/sveltekit/client';

  let { children } = $props();

  // Runs the load functions again after a save.
  livePreviewNavigation({ afterNavigate, invalidateAll });
</script>

{@render children()}
```

SvelteKit 3 hands server code the variables `src/env.ts` declares. The handle authorizes the request, injects the runtime into the `<head>` of an authorized preview response and merges the CSP: [docs/sveltekit.md](docs/sveltekit.md).

### Nuxt

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['payload-live-preview/nuxt-module'],
  livePreview: {
    authorizePreviewModule: './server/utils/live-preview-auth',
    allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!],
    serverURL: process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!,
    mergeDepth: 1,
  },
});
```

```ts
// server/utils/live-preview-auth.ts
import { authorizePreviewRequest, type PreviewRequestLike } from 'payload-live-preview/server';

export default (request: PreviewRequestLike) =>
  authorizePreviewRequest(request, {
    type: 'payload-session',
    serverURL: process.env.PAYLOAD_URL!,
  });
```

The module registers a Nitro plugin and a server handler, and takes the authorization hook by module reference. After a save it calls `refreshNuxtData()`; that needs no line of yours: [docs/nuxt.md](docs/nuxt.md).

### Plain HTML

```ts
// build.ts — runs at build time, never in the browser
import { generateInlineScript, wrapWithScriptTag } from 'payload-live-preview';

const script = generateInlineScript({
  allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!],
  // Payload 3.x: re-fetch the populated document; mergeDepth is required with serverURL.
  serverURL: process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!,
  mergeDepth: 1,
});

const tag = wrapWithScriptTag(script); // `<script>…</script>`; pass { nonce } for a CSP nonce
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">${tag}</head><body>…</body></html>`;
```

The tag goes into `<head>`; the script stays inert outside the admin's preview frame. The page shows the fields you mark: [docs/html.md](docs/html.md).

### Mark what should change while typing

The attributes are plain HTML, written the same way in `.astro`, JSX, Svelte and Vue templates. A field attribute names the Payload field an element shows, and the runtime writes each keystroke into that element:

```html
<h1 data-payload-field="title">…</h1>
<div data-payload-field="body">…server-rendered rich text…</div>
<img data-payload-field="hero" alt="…" src="…" />
```

Start with the fields an editor watches while typing. On a server-rendered page the rest keeps following the save; on a static page only marked fields update.

A region whose output depends on several fields, such as a conditional section or a derived value, takes one attribute instead. Your server renders it again from the unsaved form state:

```html
<section data-payload-fragment="hero" data-payload-depends="title,subtitle,body">
  <!-- the hero component, rendered by your server -->
</section>
```

That attribute needs a renderer behind it: a route exporting `createFragmentEndpoint()` from your adapter's entry, with `authorizePreview` or `authorize`, served at request time, and its path in the adapter options as `fragments: { endpoint: '/payload/fragment' }` ([docs/hybrid.md](docs/hybrid.md)). Without `fragments` the bindings inside the boundary are patched instead (`LP0806`), and a boundary with none inside does not update before the save. Set `routeStrategy: 'after-save'` beside `fragments`: the adapters' default applies only without an endpoint, and the page is then also refreshed before a save.

A direct patch retains the target element. A fragment render, and the page refresh on Astro, retain it as well when its tag and key stay compatible and its siblings keep their order, and may replace it when they do not; a replaced element loses its focus and what was typed into it.

Which to reach for, and what each costs: [docs/bindings.md](docs/bindings.md#how-much-markup-this-actually-needs). `pll-codegen annotate` adds the unambiguous bindings and names each one it refuses, with the reason; without `--write` it only reports, and exits with `3` when it found work and with `2` when the config yields no collection or global.

Rich text is written from the value shape, and a value that holds an upload or a relationship has the runtime ask Payload to fill it in ([docs/renderers.md](docs/renderers.md#media-urls)). The admin posts raw form values, so relationship and upload fields arrive as IDs until `serverURL` with `mergeDepth` re-fetches the populated document ([docs/options.md](docs/options.md)). Authorization and the initial draft read: your framework's guide and [docs/authorization.md](docs/authorization.md).

## Frameworks

|                                                          | Astro                                           | Next.js                                                          | SvelteKit                                               | Nuxt                                                    |
| -------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------- |
| Decides per request: authorizes, injects, merges the CSP | `mode: 'middleware'`                            | `await LivePreviewScript(…)` and `createLivePreviewMiddleware()` | `livePreviewHandle()`                                   | `payload-live-preview/nuxt-module`                      |
| The runtime as a hashed, cached asset                    | `mode: 'loader'`                                | `delivery: 'asset'` and `createRuntimeAssetRoute()`              | `delivery: 'asset'` and `createRuntimeAssetRoute()`     | `delivery: 'asset'` and `createRuntimeAssetRoute()`     |
| Renders a fragment boundary with                         | Astro's container API                           | `react-dom/server`                                               | `svelte/server`                                         | `vue/server-renderer`                                   |
| First write waits for hydration                          | islands keep their own subtree                  | yes                                                              | yes                                                     | yes                                                     |
| Rich text and empty fields on the server                 | the `RichText` and `PreviewBoundary` components | `lexicalToHtml()` and a `data-payload-boundary` element          | `lexicalToHtml()` and a `data-payload-boundary` element | `lexicalToHtml()` and a `data-payload-boundary` element |
| `pll-codegen annotate` reads                             | `.astro`, also as a Vite plugin                 | `.jsx`, `.tsx`                                                   | `.svelte`                                               | `.vue` (`<template>`)                                   |

Astro also writes the runtime into a static build (`inline`, `loader`). Its `RichText` and `PreviewBoundary` components write the same markup the other frameworks write by hand with `lexicalToHtml()` and a `data-payload-boundary` element ([docs/bindings.md](docs/bindings.md)). A client-rendered app takes a hook instead: `useLivePreviewDocument()` from `payload-live-preview/react` or `payload-live-preview/vue` returns the merged document and re-renders your tree ([docs/react.md](docs/react.md), [docs/vue.md](docs/vue.md)). The official [`@payloadcms/live-preview-react`](https://payloadcms.com/docs/live-preview/client) and `-vue` hooks ship in lockstep with Payload and remain the safe default if that matters more to you; [docs/interop.md](docs/interop.md) covers running either beside the DOM runtime on one page.

## Patch, fragment, route

Who renders what, and from which data:

| What updates            | Who renders it                                                        | From                                                                             | What it cannot do                                                                                                                              |
| ----------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| A bound element (patch) | the runtime, in the preview frame                                     | the unsaved values; with `serverURL`, Payload fills in relationships and uploads | create a section the template leaves out, or run a component's logic                                                                           |
| A boundary, Astro       | your server, through Astro's container API                            | the unsaved values                                                               | —                                                                                                                                              |
| A boundary, Next.js     | your server, `renderToString()` from `react-dom/server`               | the unsaved values                                                               | await its own data: one synchronous component, with no App Router context around it (no layout, no provider)                                   |
| A boundary, SvelteKit   | your server, `render()` from `svelte/server`                          | the unsaved values                                                               | write the head: only its `body` is delivered                                                                                                   |
| A boundary, Nuxt        | your server, a Vue SSR app of its own per render                      | the unsaved values                                                               | call Nuxt's app composables (`useHead()`, `useNuxtApp()`)                                                                                      |
| The route               | your server, an ordinary GET of the page, or the router's own refresh | the saved document                                                               | show unsaved values outside the bindings: the result is `partial`, and the runtime writes the unsaved values back into the bindings it reaches |
| A hook's tree           | React or Vue, in the browser                                          | the merged document from `useLivePreviewDocument()`                              | —                                                                                                                                              |

A binding is patched in place by default. A `data-payload-fragment` boundary is rendered by your server from the unsaved form state instead — conditional sections, derived values, custom blocks, the component's own logic — and morphed into the page. Compatible retained nodes keep their focus and live properties; a node that changes kind, loses its pairing or crosses an ownership boundary is replaced and loses that state. The runtime posts the fields to the same-origin endpoint named in `fragments: { endpoint }`, built with `createFragmentEndpoint()`, which every adapter entry exports, and patches the boundary's own bindings when the server cannot render. With `routeStrategy: true` or `fragments` set, a binding in `<head>`, or one marked `data-payload-strategy="route"`, refreshes the whole route once per revision. The route morph follows the same retention rule and restores focus after a retained keyed move; it does not promise state for replaced nodes. Without either strategy the binding is patched like any other. The route is matched by top-level field name, so a dotted binding such as `meta.title` refreshes it only with `data-payload-depends="meta"`. Markup, endpoint, deployment requirements and the abuse model: [docs/hybrid.md](docs/hybrid.md).

Custom elements are protected from fragment, route and structural morphs by
default. Add the opt-in attribute `data-payload-morph` to a custom element in
your template when you want live preview to update its attributes and
server-rendered light DOM (the children inside the element).

```html
<my-component data-payload-morph>
  <!-- Server-rendered content that live preview can update -->
</my-component>
```

The attribute must appear on the element already on the preview page and in
the updated HTML returned by your template. Adding it to the template normally
covers both. The attribute opts in when present; its value is ignored.
Compatible hosts with the same tag and namespace retain their identity,
instance properties and listeners while attributes and light DOM update.
If only one version has the attribute, or the elements are incompatible, the
existing replacement behavior applies.
Shadow roots are never touched; islands, `data-payload-owned`, editable content
and nested protected descendants remain protected. Ordinary elements are unchanged.

The morph makes the host's attributes and light DOM match the server's markup,
so what a component added to its own host or built inside it is removed or
replaced on the next update (the state attributes `open`, `value`, `checked` and
`selected` are left alone unless the template names them). That includes
`popover`, `popovertarget` or `hidden` set by an enhancement script; render
them on the server in the preview instead. Keep markup a component owns in its
shadow root, or mark it `data-payload-owned`. Components
must react to child changes, refresh cached references, preserve UI state, and
clean up listeners or observers. `connectedCallback` does not rerun for child
updates; DOM moves can still reconnect a retained host. Consumers may emit the
marker only in preview mode on initial and subsequent renders; preview
detection stays in the application. See
[ADR 0008](docs/architecture/0008-keyed-morph-ownership.md#10-custom-element-light-dom-opt-in-2026-10-10).

## Events and plugins

```ts
const client = new LivePreviewClient({ allowedOrigins: [ADMIN] });

client.events.on('connect', (e) => console.log('connected to', e.origin));
client.events.on('beforeUpdate', (e) => {
  if (frozen) e.cancel();
});
client.events.on('documentSave', () => location.reload());
```

Every event, transforms, custom field renderers, the built-in plugins and the plugin ownership contract: [docs/renderers.md](docs/renderers.md).

## Security model

- **Preview intent is not authorization.** The query parameter, the iframe destination and the referer are client-controlled; the adapters count the query alone by default. `allowedOrigins` governs browser `postMessage` senders and `shouldInject` filters routes; neither authenticates the request. `authorizePreviewRequest()` does, and where an adapter decides per request with `authorizePreview` — `createLivePreviewMiddleware()`, `livePreviewHandle()`, `livePreviewNitroPlugin()`, `defineLivePreviewServerHandler()` — that one result controls draft reads, `private, no-store` caching, CSP changes and runtime injection, and `await LivePreviewScript(…)` gates the Next.js script on the same verdict. Other setups decide less. Astro's build-time `inline` and `loader` modes and the synchronous `livePreviewScriptProps()` and `renderLivePreviewScript()` put the runtime or its bootstrap into every page that renders them, where it does not start outside a preview frame. Astro's `mode: 'middleware'` and the Nuxt module serialize their options, so they take the hook by module reference (`authorizePreviewModule`); with neither hook nor reference they refuse to start, and nothing injects on intent alone: 3.0 removed `strict: false` and `defaults: 'v1'`.
- **Origin validation.** Every incoming message is checked against `allowedOrigins`; `document.referrer` is ignored by default, and after the first accepted update the inline runtime, `LivePreviewClient`, and the React and Vue hooks lock to that origin (ADR 0007, row 39). The adapters merge a `frame-ancestors` policy for the admin origins without clobbering the rest of your CSP.
- **Sanitization and URL validation.** Lexical and HTML writes in the browser pass a DOM sanitizer with a curated allow-list — `<script>`, `<form>`, `<iframe>`, `<svg>`, event handlers and `style` are rejected — and every `href`, `src`, `srcset` and `poster` must be `http(s)`, `mailto:`, `tel:` or relative; external links ensure `noopener` and `noreferrer` in `rel` (preserving benign tokens such as `nofollow` while dropping `opener`). A server render sanitizes with the `document` it is given; without one, `lexicalToHtml()` returns custom renderers' markup as written and warns, and `requireDocument: true` makes it throw instead, the 3.0 default ([docs/security.md](docs/security.md#html-sanitization)).
- **Binding attributes are disclosure.** `data-payload-field` names a CMS field and `data-payload-owner` a document. `createPreviewBindings({ authorization })` suppresses them, companions included, on public responses. Never key CSS off `data-payload-*`.
- **Policed writes, no prototype pollution.** `data-payload-attribute` refuses event handlers, `style`, `srcdoc`, `formaction`, `form`, `id`, `name`, `is`, `srcset` and `imagesrcset`; nested lookups refuse `__proto__`, `prototype` and `constructor`, and incoming data is never merged into existing objects.

Full details in [docs/security.md](docs/security.md). Report vulnerabilities per [SECURITY.md](SECURITY.md), which also says how long each line receives security fixes. Each archive carries a software bill of materials, `dist/sbom.cdx.json`.

## Troubleshooting

- **Nothing updates.** Run `__livePreview.inspect()` in the preview iframe's console first — the handle exists once the injected runtime has started inside a preview frame; a page that starts `LivePreviewClient` itself calls `client.inspect()`. It names the cause in most cases. The common ones: the admin origin is missing from `allowedOrigins`, the page is not inside an iframe, the bound element does not exist (an empty field needs an anchor).
- **Relationship fields show IDs.** Set `serverURL` with `mergeDepth`; Payload 3.x posts unpopulated form values.
- **The preview iframe refuses to load.** The host sets `X-Frame-Options` or a restrictive `frame-ancestors`. The adapters merge `frame-ancestors` on authorized preview responses, and browsers frame by that directive alone; an `X-Frame-Options: DENY` from a proxy still blocks a preview response that has none, so it must go there.
- **The adapter refuses the configuration.** An adapter that decides per request needs `authorizePreview`, a non-empty `allowedOrigins` (`https:`, unless `NODE_ENV` is `development` or `test`) and no referer trust. 3.0 removed the two ways around that, `strict: false` and `defaults: 'v1'`; `pll migrate` writes out the rows the profile stood for.

`inspect()` readings, `pll doctor` and every diagnostic code: [docs/troubleshooting.md](docs/troubleshooting.md). `pll doctor` sends its preview request with `?preview=true`; a preview behind `authorizePreview` is audited with an editor's credential. A signed token goes in the URL as `?previewToken=$PREVIEW_TOKEN`, which the visitor request drops; `--header "x-preview-token: $PREVIEW_TOKEN"` works only where the token strategy sets `transport: { kind: 'header' }`; a Payload session is `--header "Cookie: payload-token=$PAYLOAD_TOKEN"`. Keep the credential in an environment variable and run `node_modules/.bin/pll`, not `npx pll`, which prints the whole command line.

## Documentation

The reading path, with a glossary: [docs/README.md](docs/README.md).

The setup in short: [llms.txt](llms.txt), which ships in the package beside this file.

- Framework guides: [Astro](docs/astro.md) · [Next.js](docs/nextjs.md) · [SvelteKit](docs/sveltekit.md) · [Nuxt](docs/nuxt.md) · [Plain HTML](docs/html.md) · [React hook](docs/react.md) · [Vue composable](docs/vue.md)
- [docs/bindings.md](docs/bindings.md) — data attributes, field types, owners, typed bindings and codegen
- [docs/payload.md](docs/payload.md) — Payload config plugin, merge rules and URL conflicts
- [docs/compatibility.md](docs/compatibility.md) — support per Payload major, what differs between them, what runs against each version
- [docs/options.md](docs/options.md) — package entries, every option and its default, Payload 3.x population
- [docs/authorization.md](docs/authorization.md) — strategies, signed tokens, the initial draft read
- [docs/hybrid.md](docs/hybrid.md) — patch, fragment and route
- [docs/renderers.md](docs/renderers.md) — events, transforms, renderers and plugins
- [docs/deployment.md](docs/deployment.md) — CSP, caches, proxies
- [docs/troubleshooting.md](docs/troubleshooting.md) — `inspect()`, `pll doctor`, diagnostic codes
- [docs/security.md](docs/security.md) · [docs/regulation.md](docs/regulation.md) · [docs/migration.md](docs/migration.md) · [docs/interop.md](docs/interop.md) · [docs/reveal.md](docs/reveal.md)
- Maintainers: [docs/testing.md](docs/testing.md), [docs/benchmarks.md](docs/benchmarks.md), [docs/audit.md](docs/audit.md), [architecture decisions](docs/architecture/README.md), [CONTRIBUTING.md](CONTRIBUTING.md)

## License

MIT © relative23
