# ADR 0030 — A Nuxt fragment is a standalone Vue app

**Status:** Accepted • **Date:** 2026-10-02 (measured on `examples/nuxt-payload`
with Nuxt 3.21.11, Nitro 2.13.4 and Vue 3.5.41, and on a copy in Nuxt 4.5.2's
`app/` layout)

Shipped in 2.1.0 (2026-10-23), after the full release chain ran on it.

## Context

The Nuxt binding of the fragment endpoint renders `createSSRApp(component, props)`
with `renderToString()`, inside the Nitro bundle of a server route. The
component is compiled there by Nitro's rollup with `@vitejs/plugin-vue`, not by
Nuxt's Vite build. Five things follow, each measured:

1. **What a component can reach.** Nitro's own auto-imports reach the compiled
   component: `useRuntimeConfig()` inside it returned the configured value, in
   development and production. Nuxt's app composables do not:
   `useHead()` and `useNuxtApp()` failed with `… is not defined`. Nuxt's own
   islands are isolated the same way: "rendering the component in a new,
   isolated Vue app on the server", with state, provide/inject and `useState`
   not shared with the page
   ([Nuxt 4 documentation, server components](https://nuxt.com/docs/4.x/guide/concepts/server-components)).
2. **A component that throws.** In development Vue rethrows a setup or render
   error and the endpoint answers `500 {"error":"render"}`, so the runtime
   patches the boundary. Vue's production build only logs it and renders the
   component as an empty comment: the endpoint answered `200` with `<!---->`,
   and the boundary was emptied. A browser case in production was red 3 of 3
   (PHD-17) and passed in development.
3. **A `<style>` block.** With the guide's recipe (`nitro.rollupConfig.plugins:
[vue()]`) the server build failed on the first component with a style
   block: rollup read the CSS as a JavaScript module.
4. **Scope ids.** `@vitejs/plugin-vue` hashes a component's scope id from its
   path relative to its root. Nuxt's build uses `srcDir`; outside Vite the
   plugin uses the working directory. On Nuxt 3 the two are the same directory.
   On Nuxt 4's `app/` layout the page carried `data-v-30b0ac3d` and the
   fragment `data-v-523b74a5`, and no scoped rule reached what the fragment
   rendered (red 3 of 3).
5. **The module's config key.** `@nuxt/kit` reads a module's meta through
   `getMeta()` only. The module exposed `.meta` alone, so Nuxt wrote no schema
   entry for it and `vue-tsc` refused `livePreview` in `nuxt.config.ts`.

## Decision

1. **A fragment is a standalone Vue app.** It renders from its props. What it
   would read from Nuxt is read in the route and handed in as props: the
   request's own server context as `locals` (`event.context`, ADR 0029), the
   runtime config, data the page loads. Nuxt's app composables (`useHead`,
   `useNuxtApp`, `useState`, `useRoute`) are not available, as measured for the
   first two; the page owns the head, and a binding in `<head>` uses the route
   strategy. The existing custom `render` stays the seam for an app-level
   provide or plugin a project sets up per request.
2. **A component error fails the render in both builds.** The binding sets the
   app's `errorHandler`, keeps the first error and throws it after the render.
   Development and production then both answer `500` and the runtime patches
   the boundary.
3. **The build recipe is a helper.** `fragmentComponentPlugins(vue, { srcDir })`
   from `payload-live-preview/nuxt-module` returns the rollup plugins for
   `nitro.rollupConfig.plugins`: Vue's plugin with a scope-id hook that hashes
   the path under `srcDir`, as Nuxt does, and a plugin that answers every style
   request with an empty module. The page's build delivers the CSS, because the
   page imports the component (ADR 0029). `@vitejs/plugin-vue` stays the app's
   own dependency and is passed in.
4. **The module exposes `getMeta()`**, so Nuxt writes the `livePreview` key into
   `.nuxt/types/schema.d.ts`.

### Alternatives

- **Render through Nuxt's island endpoint** (`/__nuxt_island`). It would bring
  plugins and an island head. It needs Nuxt's experimental component islands,
  island components declared as such, and a second public renderer beside the
  authorized endpoint. Not measured here; left for a later decision.
- **Keep the recipe as documentation.** Three steps that fail silently (scope
  ids) or at build time (styles) in a pasted snippet; the helper is tested once.

## What counts as failure

**F1 — a component calls a Nuxt app composable.** The render fails and the
boundary is patched from the same revision. In development the endpoint logs
`fragment "…" did not render: useHead is not defined`; in production the 500 is
all there is, as for any adapter's render error, and Vue's own production log
line no longer appears, because the error handler takes the error instead.

**F2 — the page does not import a fragment's component.** Its scoped rules are
not on the page (ADR 0029); measured red 3 of 3 on Nuxt 3.

**F3 — a project passes the wrong `srcDir`.** Scope ids differ again and scoped
rules miss fragment content, as measured on the Nuxt 4 copy before the hook
(red 3 of 3).

**F4 — the module's options are not type-checked under the key.** Nuxt infers
them from `NuxtModule<O>`, and the module's structural `NuxtLike` does not match
Nuxt's own type (`NuxtTemplate.filename` is optional there), so the key types as
`Record<string, any>`. `satisfies LivePreviewModuleOptions` checks them.

## Consequences

- The Nuxt example renders a fragment-only component with scoped CSS, request
  context and runtime config: development 54/54 and production 54/54 on Nuxt 3;
  production 54/54 and `vue-tsc` without errors on the Nuxt 4 copy.
- The Nuxt adapter grows by the error handler; the module entry by the helper
  and `getMeta()`. The budgets move by the measured bytes.

## Addendum (2026-12-18): a server that Vite builds

Read on Nuxt 5.0.0-alpha.0 with Nitro 3.0.261211-rc (h3 2.1.1, srvx 1.0.10) and
on Nuxt 4.7.0 with Nitro 2.14.0.

**The Vue plugin stands aside under Vite.** Nitro 2 bundles the server with
Rollup, which knows no single-file components, so decision 3 adds Vue's plugin.
Nuxt 5 builds the Nitro 3 server as an environment of its own Vite build, and
passes `nitro.rollupConfig.plugins` into it. There Nuxt's Vue plugin has already
compiled the component, with the page's scope ids. The added one failed: in
development its compiler was never resolved (`Cannot read properties of null
(reading 'parse')`), and with a compiler handed in it was given compiled code
(`At least one <template> or <script> is required`). Vite sets
`this.environment` on a plugin's context and Rollup does not, so `load` and
`transform` now return nothing where it is set. The choice is made per call, not
from Nuxt's version, because Nuxt 5 also runs on Nitro 2, where Rollup still
bundles and the plugin still compiles. The helper drops `config`,
`configResolved` and `configureServer` from the plugin: Rollup never calls them,
and Vite warns about them on a plugin that belongs to one environment. The
plugin for styles is unchanged.

**The endpoint's request is built from parts.** A `nuxt/server` handler's
`event.req` passes `instanceof Request` and has none of the platform's state: a
proxy for a request with a body on Nuxt 4.6 and newer, srvx's own class on
Nitro 3. `new Request(request, init)` reads that state and threw, on both. The
Node binding now passes the URL, the method and the headers, which are all the
endpoint reads beside the body and the signal it replaces (ADR 0011 §4a).

**F5 — the endpoint behind a TLS proxy.** `event.req.url` does not follow
`X-Forwarded-Proto`, and the endpoint reads the page's origin from the request's
URL. The same-origin check then compares `http:` with the browser's `https:`
and answers 403 `origin` (measured on both versions), and the audience of a
Payload scope is compared with the same `http:` origin and answers 403
`unauthorized`, also where `allowedOrigins` names the public origin (a unit case
holds this). The endpoint trusts no forwarded header on its own. The route
states the trust: it asks `getRequestURL(event, { xForwardedProto: true })` of
`nuxt/server` for the URL and makes the request again on it, which is what
`toWebRequest()` of h3 1 did by default. Measured behind the TLS front without
`allowedOrigins`: 403 with `event.req`, 200 with the request made on that URL,
on Nuxt 4.7.0 with Nitro 2 and on Nuxt 5.0.0-alpha.0 with Nitro 2 and Nitro 3.
