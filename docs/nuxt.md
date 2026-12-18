# Nuxt

Nuxt with server-side rendering. A Nitro plugin injects the runtime into authorized preview responses and merges the CSP; a server handler decides before the Vue app renders, so pages can read the decision from `event.context`.

Nuxt 4 is supported. Nuxt 3 reached its [end of life](https://nuxt.com/docs/4.x/community/roadmap) on 31 July 2026; since 3.0 nothing here runs against it, and it is not supported. CI runs the example ([`examples/nuxt-payload`](../examples/nuxt-payload), in Nuxt 4's `app/` layout) on every push: on its development server against the mock admin and from the real admin, and its production build from the real admin, each in Chromium, Firefox and WebKit. The `production-lifecycle` job builds a Nuxt 4 host from the stored package archive. The version CI installs is in the [README's table](../README.md#compatibility).

Nuxt 5 is a pre-release and not supported yet; a scheduled job runs the example against it every day as an early warning. What changes for a project: [`nuxt/server` and Nuxt 5](#nuxtserver-and-nuxt-5).

Environment names used below: `PUBLIC_PAYLOAD_ADMIN_ORIGIN` is the admin origin the browser sees, `PAYLOAD_URL` the Payload origin server code talks to, `SITE_ORIGIN` this site's own origin, and `TOKEN_SECRET` the secret the Payload side shares for signed tokens.

## Install

```bash
npm install payload-live-preview
```

## The short setup

One entry in `nuxt.config.ts` and one server module for the authorization hook:

```ts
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

The hook receives a `{ url, headers }` object (`PreviewRequestLike`) that the module builds from the H3 event, not a `Request`; `authorizePreviewRequest()` accepts it as it is.

The module writes a Nitro plugin into Nuxt's build directory (`.nuxt/`, or `node_modules/.cache/nuxt/.nuxt/` while Nuxt 4 builds) and registers it — the same plugin the next sections write by hand, and readable there if you want to see what it became. Options may also be passed inline (`modules: [['payload-live-preview/nuxt-module', { … }]]`); inline options win over the `livePreview` key.

Nuxt accepts `livePreview` as a config key, but types its value loosely. To have
the options checked, write `livePreview: { … } satisfies LivePreviewModuleOptions`,
with the type imported from `payload-live-preview/nuxt-module`.

The options are serialized into the generated plugin, so a function cannot travel in them: `authorizePreview` travels by reference instead ([ADR 0024](architecture/0024-authorization-by-module-reference.md)). The plugin imports the module `authorizePreviewModule` names and passes its default export on, so the module starts with the hook 3.0 requires. With the reference the module also registers the server handler below, so the decision is made before the app renders and a page reads it on `event.context`, as [Read `event.context`](#read-eventcontext) shows. A path beginning with `./` is relative to the project root and an alias such as `~/` is Nuxt's own: the module writes the file either one names, with its extension, because `nuxt dev` loads the generated plugin as it stands and cannot find a TypeScript file by its bare path (the production build can). A package specifier is passed to Nitro unchanged, and a reference beginning `../` is refused. `shouldInject` has no such reference; a preview that needs it writes the plugin below by hand. The hook module calls `authorizePreviewRequest()` itself: taken through a workspace package, it runs in a second copy of the package under `nuxt dev`, and the module refuses that copy's context ([authorization.md](authorization.md#a-context-from-a-second-copy-of-the-package)).

Without either, the server refuses to start. It does the same for an `http:` admin origin wherever `NODE_ENV` is not `development` or `test`, a server started without one included: the server stops at startup and the error names the origin, while `nuxt dev` accepts it. Through 2.x `strict: false` or `defaults: 'v1'` injected on client-controlled intent alone, which is not authorization: anyone who added the query parameter received the runtime. 3.0 removed both, and a module given either refuses to start ([ADR 0026](architecture/0026-deprecations-warn-before-3-0.md)).

## One options object

The plugin and the handler share their options, so write them once:

```ts
// server/utils/live-preview.ts
import { authorizePreviewRequest } from 'payload-live-preview/server';
import type { LivePreviewNuxtOptions } from 'payload-live-preview/nuxt';

export const livePreviewOptions: LivePreviewNuxtOptions = {
  allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!],
  // Payload 3.x: re-fetch the populated document; mergeDepth is required with serverURL.
  serverURL: process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!,
  mergeDepth: 1,
  // Required: without the hook the plugin refuses to start.
  authorizePreview: (request) =>
    authorizePreviewRequest(request, {
      type: 'payload-session',
      serverURL: process.env.PAYLOAD_URL!,
    }),
};
```

The module also requires `https:` admin origins, except where `NODE_ENV` is `development` or `test`, and no referer trust. The three strategies — `payload-session`, `signed-token`, `verifier` — and what each one binds: [authorization.md](authorization.md).

## The Nitro plugin

```ts
// server/plugins/live-preview.ts
import { livePreviewNitroPlugin } from 'payload-live-preview/nuxt';
import { livePreviewOptions } from '../utils/live-preview';

export default defineNitroPlugin(livePreviewNitroPlugin(livePreviewOptions));
```

It hooks `render:html`. On a request carrying preview intent (the query parameter `preview`, `draft` or `livePreview` set to `true` or `1`) it runs `authorizePreview`, and only an authorized decision injects the script, merges the CSP header and marks the response `private, no-store`. With `autoInject: false` it injects nothing; `renderLivePreviewScript()` and `buildLivePreviewCsp()` from `payload-live-preview/nuxt` then produce the tag and the header value for a `render:html` hook of your own, gated on the same decision.

## The server handler

`render:html` runs after the Vue app rendered. A page that needs the decision for its own draft read registers the handler as server middleware with the same options: it decides before the app renders and publishes on `event.context`, and the plugin reuses that decision instead of authorizing twice.

```ts
// server/middleware/live-preview.ts
import { defineLivePreviewServerHandler } from 'payload-live-preview/nuxt';
import { livePreviewOptions } from '../utils/live-preview';

export default defineEventHandler(defineLivePreviewServerHandler(livePreviewOptions));
```

## The runtime as a cached asset

`delivery: 'asset'` replaces the inlined runtime with a bootstrap of a few hundred bytes that fetches it once the page is in a preview context. It is data, so the short setup can carry it:

```ts
// lib/live-preview.ts — one object for both halves
export const livePreviewOptions = {
  allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!],
  delivery: 'asset',
  authorizePreviewModule: './server/utils/live-preview-auth', // for the module, as in the short setup
} as const;
```

```ts
// server/routes/payload-live-preview/[file].get.ts
import { createRuntimeAssetRoute } from 'payload-live-preview/nuxt';
import { livePreviewOptions } from '../../../lib/live-preview';

const asset = createRuntimeAssetRoute(livePreviewOptions);

export default defineEventHandler((event) => asset(toWebRequest(event)));
```

`nuxt.config.ts` then reads `livePreview: livePreviewOptions`; the server starts because `authorizePreviewModule` names the hook. A hand-written plugin takes `delivery: 'asset'` in its own options object [above](#one-options-object), and the route is handed that object. The dynamic segment carries the content hash, and the handler answers that one name — a request for any other 404s rather than returning current bytes under an old name, which is what lets the response say `Cache-Control: public, max-age=31536000, immutable`.

Move the route folder and set `assetPath` together if the app is not served from the site root. What a proxy must not do to the file, and why: [deployment.md](deployment.md#the-runtime-as-a-cached-asset).

## Read `event.context`

The keys are the ones the Astro and SvelteKit adapters publish, typed once through `LivePreviewLocals`: `livePreviewAuthorization` (the verified context, only when the hook authorized), `livePreviewAuthorizationOutcome` (`'authorized'` or the refusal reason, whenever the hook ran) and `livePreviewNonce` (the CSP nonce for scripts of your own; withheld after a refusal).

```ts
// types/live-preview.d.ts
import type { LivePreviewLocals } from 'payload-live-preview/nuxt';

declare module 'h3' {
  interface H3EventContext extends LivePreviewLocals {}
}
```

In a page the event exists on the server only. `useState` runs the read there and hands the result to the client, so hydration sees the attributes the server rendered. The binding helpers come from the root entry, because a page also runs in the browser and they only emit attributes:

```vue
<script setup lang="ts">
import { createPreviewBindings } from 'payload-live-preview';

const bindings = useState('preview-bindings', () => {
  const event = useRequestEvent(); // undefined in the browser
  const preview = createPreviewBindings({
    authorization: event?.context.livePreviewAuthorization ?? null,
    owner: 'collection:pages',
  });
  return { owner: preview.owner(), title: preview.bind('title') };
});
</script>

<template>
  <h1 v-bind="{ ...bindings.owner, ...bindings.title }">{{ page.title }}</h1>
</template>
```

On a public response the helpers return empty objects, and the markup carries no `data-payload-*` attribute at all. The initial draft read is server code — `definePreview()` from `payload-live-preview/server` — and a Nitro route that serves the page's data is its own request, so it authorizes that request with the same strategy; [authorization.md](authorization.md) has the read.

### Rich text on the server

`lexicalToHtml()` sanitizes with a DOM, and Nitro has none. Render the HTML in server code, with a document for each render from jsdom (your own dependency), so the DOM library stays out of the browser bundle. A render without one throws instead of returning a custom node's markup unsanitized; `requireDocument: true` in the call below says what 3.0 does by default:

```ts
// server/utils/rich-text.ts
import { JSDOM } from 'jsdom';
import { lexicalToHtml, type LexicalRoot } from 'payload-live-preview/lexical';

export function richText(value: LexicalRoot | null | undefined): string {
  if (!value) return '';
  // A document for this render alone: two requests in flight never share one.
  const { document } = new JSDOM('<!doctype html><html><body></body></html>').window;
  return lexicalToHtml(value, { document, requireDocument: true });
}
```

The Nitro route that serves the page's data returns `bodyHtml: richText(page.body)` beside the document. The page adds `body: preview.bind('body', { richtext: true })` to the bindings in its `useState` call and writes the HTML into the bound element:

```vue
<template>
  <div v-bind="bindings.body" v-html="page.bodyHtml"></div>
</template>
```

The element is there while the field is empty too, so the first edit has somewhere to land. `richtext: true` writes `data-payload-richtext`, which forces Lexical rendering and has every edit ask Payload to fill in the value's nodes ([bindings.md](bindings.md)).

## Client navigation and route refreshes

Since 2.4 the module registers a client plugin of its own; a project that loads
`payload-live-preview/nuxt-module` writes nothing for this. Since 3.0 the
adapter also carries the route strategy without being asked, as
`routeStrategy: 'router'`, where neither `routeStrategy` nor `fragments` is set:
after Payload reports a save, a change no patch can show refreshes the route
through the plugin, and only through it. An explicit `routeStrategy: true` or
`'after-save'` goes the same way since 3.0 (ADR 0007, row 47): on a page Vue
hydrates no route is fetched and morphed. The plugin does two things:

- It lends the route strategy `refreshNuxtData()`, so an unbound or conditional
  field is shown by Nuxt re-running the page's `useAsyncData` and `useFetch`
  calls rather than by fetched HTML morphed over Vue's nodes. The runtime
  reapplies the unsaved document after the refresh and the next Vue tick.
- After a client navigation has committed, it tells the runtime, which then
  rebuilds its bindings and locally reapplies the last accepted editor document;
  it does not require the editor to answer another `ready`.

It listens for `page:loading:end`, which runs after a destination's Suspense has
resolved and also after a same-page query update, where Nuxt does not emit
`page:finish`. Comparing `fullPath` skips the initial hook and duplicate
finishes, while a cancelled navigation never becomes the committed route. The
hook reads the route immediately so a redirect cannot make an earlier
completion claim the later route. A back/forward-cache page keeps the plugin;
an ordinary unload or a hot replacement releases it.

The plugin is generated into `.nuxt/` as `payload-live-preview-navigation.client.mjs`
and imports `bindNuxtNavigation` from `payload-live-preview/nuxt/client`. Before
2.4 this guide had the project copy a 29-line plugin to
`plugins/payload-live-preview-navigation.client.ts`. When that file is still
there, the module leaves it in charge, registers nothing beside it, and says so
once in development; delete it to use the packaged one. To keep your own plugin
under another name, set `livePreview: { navigation: false }`.

Keep query-carried preview intent and credentials when building Nuxt links or
calling `navigateTo`. A token scoped to one pathname cannot authorize another:
for a cross-path navigation, have Payload mint the destination URL or use a
session or deliberately site-scoped credential instead of reusing that token.

## Server-rendered boundaries

A patch reaches what the markup annotates. It cannot create a section the
template renders only when a field is set, and it cannot run a component's own
logic. For those, mark the region as a fragment boundary and let the server
render it from the unsaved form state:

```ts
// server/routes/payload/fragment.post.ts
import { createFragmentEndpoint } from 'payload-live-preview/nuxt';
import Hero from '../../../components/Hero.vue';
import { heroProps } from '../../../lib/hero';

const endpoint = createFragmentEndpoint({
  authorize: { type: 'signed-token', secret: TOKEN_SECRET, audience: SITE_ORIGIN },
  registry: { hero: { component: Hero, props: ({ fields }) => heroProps(fields) } },
});

export default defineEventHandler((event) => endpoint(toWebRequest(event), event));
```

The binding takes a `Request`, which is what `toWebRequest()` makes of the H3
event. Pass that event as the second argument so Node HTTP/1 client disconnects
reach authorization, props and rendering even after the upload has finished.
The one-argument form still works with the Web request's signal, but H3 1.x's
`toWebRequest()` does not link that signal to the socket. No `h3` dependency is
needed in this package's signature. Point the script at the route — `fragments: { endpoint:
'/payload/fragment' }` in the plugin's options — and mark the region with
`data-payload-fragment="hero"`.

Vue renders through `renderToString()` from `vue/server-renderer`, one SSR app
per render. `vue` is an optional peer imported at the first render.

The component is rendered inside the Nitro bundle, and Nitro's rollup does not
know single-file components. Add the plugins once:

```ts
// nuxt.config.ts
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { fragmentComponentPlugins } from 'payload-live-preview/nuxt-module';

export default defineNuxtConfig({
  nitro: {
    rollupConfig: {
      // Nuxt 4 keeps components under app/; name the project's own `srcDir` where it differs.
      plugins: fragmentComponentPlugins(vue, {
        srcDir: fileURLToPath(new URL('./app/', import.meta.url)),
      }),
    },
  },
});
```

`fragmentComponentPlugins` returns Vue's plugin and one more. Vue's plugin
hashes each component's scope id from its path under `srcDir`, as Nuxt's own
build does; with another directory the ids differ and no scoped rule reaches
what a fragment renders. The other plugin turns every `<style>` block into an
empty module in the server bundle, where rollup would otherwise fail on the
CSS. The page's build delivers that CSS, so the page imports every component
its fragments render, even one it shows empty until the first unsaved value
([ADR 0029](architecture/0029-fragment-components-and-locals-belong-to-the-page.md)).
`@vitejs/plugin-vue` is your own dependency, and a component whose `defineProps`
names an imported type needs `typescript` installed.

A fragment is a standalone Vue app, as Nuxt's own islands are
([ADR 0030](architecture/0030-nuxt-fragments-are-standalone-vue-apps.md)). It
renders from its props, so read what it needs from Nuxt in the route and pass
it in: `locals` is the request's `event.context`, and Nitro's
`useRuntimeConfig()` works in the route.

```ts
registry: {
  notice: {
    component: Notice,
    props: ({ fields, locals }) => ({
      text: String(fields['notice'] ?? ''),
      edition: (locals as { edition?: string } | undefined)?.edition ?? '',
      site: useRuntimeConfig().public.siteName,
    }),
  },
},
```

Nuxt's app composables are not there: a component that calls `useHead()` or
`useNuxtApp()` fails with `useHead is not defined`. The endpoint answers 500 in
production as in development, and says why in development only, as it does for
any render that throws; the runtime patches the boundary instead. The page owns `<head>`; a binding there uses the route strategy.

The alternative to the plugins is a `defineComponent` in a `.ts` file, which
Nitro reads as it is.
Registry, limits, the fallback and the abuse model: [hybrid.md](hybrid.md).

## `nuxt/server` and Nuxt 5

Nuxt 4.6 added `nuxt/server`, one set of server helpers for Nitro 2 and
Nitro 3. Its handlers find the web request on `event.req`, so a route written
with it runs unchanged on Nuxt 4 and on the Nuxt 5 pre-release:

```ts
// server/routes/payload/fragment.post.ts
import { defineEventHandler } from 'nuxt/server';
import { createFragmentEndpoint } from 'payload-live-preview/nuxt';
import Hero from '../../../components/Hero.vue';
import { heroProps } from '../../../lib/hero';

const endpoint = createFragmentEndpoint({
  authorize: { type: 'signed-token', secret: TOKEN_SECRET, audience: SITE_ORIGIN },
  registry: { hero: { component: Hero, props: ({ fields }) => heroProps(fields) } },
});

export default defineEventHandler((event) => endpoint(event.req, event));
```

The asset route takes the same form, `asset(event.req)`. The fragment endpoint
accepts `event.req` from payload-live-preview 3.1.1 on; 3.1.0 and older answer 500.

`event.req.url` is the URL the server was asked on. It does not follow
`X-Forwarded-Proto`, as the URL from `toWebRequest()` does, so behind a proxy
that terminates TLS it begins with `http:`. The endpoint reads the page's
origin from that URL. It then refuses the runtime's request with 403 and
`{"error":"origin"}`, because the browser sends an `https:` origin, and it
refuses a context whose `scope.payload` carries an `audience` with
`{"error":"unauthorized"}`, because the audience is compared with the same
origin. Behind such a proxy, hand the endpoint a request made on the URL the
proxy forwards:

```ts
import { defineEventHandler, getRequestURL } from 'nuxt/server';

export default defineEventHandler((event) =>
  endpoint(new Request(getRequestURL(event, { xForwardedProto: true }), event.req), event),
);
```

`allowedOrigins` on the endpoint settles the first refusal alone.

For Nuxt 5 a project changes three things:

- **Packages.** Nuxt 5 leaves the server and the router to the project:
  `npm install nitro vue-router`. Without `nitro` the server stops at startup with
  `NUXT_B1036`.
- **Imports.** Nitro 3 has no server auto-imports by default and no
  `toWebRequest()`. Import `defineEventHandler`, `useRuntimeConfig`, `setCookie` and
  the like from `nuxt/server`.
- **The setup.** Register the runtime through the [module](#the-short-setup). The
  hand-written [Nitro plugin](#the-nitro-plugin) was not tried on Nuxt 5.

`fragmentComponentPlugins` stays in `nuxt.config.ts`. Where Vite builds the
server, as Nuxt 5 does with Nitro 3, Nuxt's own Vue plugin compiles the
components and the one from the helper stands aside; on Nitro 2 it compiles them
as before. The example ran on 5.0.0-alpha.0 on 18 December 2026 in Chromium,
Firefox and WebKit, on its development server and as a production build behind
a TLS proxy, with Nitro 3 and with Nitro 2, and from the real admin with
Nitro 3.

## Caveats

- **Hydration and the first write.** Vue's hydration repairs what differs from its own render, quietly — a value the runtime wrote before it is put back. So every script the plugin emits declares `hydration: 'vue'`, and under it the runtime does not start — no `ready`, no listener — until Vue has mounted the app around the bindings, and until a Suspense still hydrating at that moment has resolved; the admin's first document then lands on markup Vue is done with. A page whose Vue never mounts starts after five seconds and reports `LP0607`; `inspect().hydration` reads `{ mode: 'vue', state }`, with `state` `waiting`, `committed` or `timed-out` (`idle` belongs to a page that declared no hydration). How the runtime sees the mount, and what can go wrong: [ADR 0015, addendum](architecture/0015-first-write-after-hydration.md#addendum-2026-09-11--vue-and-the-nuxt-adapter).
- **Hydrated components.** The runtime patches the server-rendered markup. A Vue component that re-renders a bound node overwrites the patch: bind fields in server-rendered regions, mark a client-owned root with `data-payload-island` ([renderers.md](renderers.md)), or use the official `@payloadcms/live-preview-vue` composable inside client components.
- **Hydration and boundaries.** The same applies to a fragment boundary, with one extra wrinkle: hydration resets what Vue owns, so a boundary the server re-rendered _before_ the page finished hydrating is thrown away — the runtime rendered it, `inspect().fragments.rendered` counts it, and the markup is gone. Once hydrated, Vue is idle and a morph survives. Put boundaries in markup Vue does not own (a server component, or a region marked `data-payload-island` for the runtime to own alone) if an update can arrive that early.
- **`nuxt dev` and refused requests.** Under `nuxt dev` the answer to a request refused before its body was read (a fragment request over the 64 KiB cap gets its 413 that way) sometimes never arrives. With 16 concurrent requests, Nuxt's development server lost 1 to 17 of 400 such answers from the fragment endpoint, and 16 to 32 of 400 from a plain Nitro route that returns 413 the same way; the production server answered all 400. The runtime then reports `LP0801` with a timeout after five seconds instead of `endpoint answered 413`.
- **Array templates.** Vue leaves an attribute value alone, so an inline `data-payload-array-template="<li>{{title}}</li>"` reaches the page as written. A bound string keeps a long template out of the markup:

```vue
<script setup lang="ts">
const template = '<li><a href="{{url}}">{{title}}</a></li>';
</script>

<template>
  <ul data-payload-field="posts" data-payload-array :data-payload-array-template="template"></ul>
</template>
```

## Point the Payload admin at this site

The admin has to know which URL to show for each document. In the Payload project's `payload.config.ts`, the config plugin from `payload-live-preview/plugin` maps collections and globals to paths on this site and enables Live Preview for them. If Payload is a separate project, install `payload-live-preview` there too.

```ts
// payload.config.ts
import { livePreview } from 'payload-live-preview/plugin';

export default buildConfig({
  // collections, db, editor …
  plugins: [
    livePreview({
      baseUrl: process.env.FRONTEND_URL ?? 'http://localhost:3000',
      collections: { posts: ({ data }) => `/blog/${String(data['slug'] ?? '')}` },
      globals: { homepage: '/' },
    }),
  ],
});
```

The callback appends `?preview=true`, a preview intent that authorizes nothing. Breakpoints, merge rules and conflicts are in [payload.md](payload.md). A document without a route that should show no preview, another plugin that already sets the Live Preview URL, or a signed token in the URL need the lower-level `buildLivePreviewUrl()` from `payload-live-preview/plugin` instead ([payload.md](payload.md), [authorization.md](authorization.md#signed-token)).

## Example

[`examples/nuxt-payload`](../examples/nuxt-payload) — the module `payload-live-preview/nuxt-module` on Nuxt 4, with `delivery: 'asset'` and `authorizePreviewModule`: the hook verifies the mock admin's session cookie or the route token of the framed URL, and against a real Payload admin the editor's own session, and `/hybrid` with its endpoint at `server/routes/payload/fragment.post.ts`. Run in Chromium, Firefox and WebKit.

## When something does not update

`__livePreview.inspect()` in the preview iframe's console names the cause in most cases; the readings, `pll doctor` and every diagnostic code are in [troubleshooting.md](troubleshooting.md). The doctor's preview request carries `?preview=true`; behind `authorizePreview` it needs an editor's credentials: a Payload session as `--header "Cookie: payload-token=$PAYLOAD_TOKEN"`, a signed token in the URL as `?previewToken=$PREVIEW_TOKEN` (the visitor request drops it), or `--header "x-preview-token: $PREVIEW_TOKEN"` only where the strategy sets `transport: { kind: 'header' }`. Headers go with the preview request only and their values are never printed; a token in the URL is printed as `previewToken=…`. Keep the credential in an environment variable and run the doctor as `node_modules/.bin/pll`, not through `npx`, which prints the whole command line ([troubleshooting.md](troubleshooting.md#auditing-a-deployment-pll-doctor)).
