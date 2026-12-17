---
'payload-live-preview': patch
---

The Nuxt fragment endpoint accepts the request a `nuxt/server` route hands it, and the package runs on the Nuxt 5 alpha. A route written with `nuxt/server` (Nuxt 4.6 and newer) finds its web request on `event.req`. Passed to the endpoint of `createFragmentEndpoint()`, that request failed with `Cannot read private member #state from an object whose class did not declare it`: the endpoint answered 500, and the runtime patched the boundary instead of showing the server's render. The endpoint now builds its own request from the URL, the method and the headers of the one it is given. On Nuxt 5.0.0-alpha.0, where Vite builds the server, every fragment failed too: the Vue plugin from `fragmentComponentPlugins()` compiled components that Nuxt's own plugin had already compiled. It now stands aside there. Nuxt 5 is a pre-release and not supported yet; `docs/nuxt.md` lists what a project changes for it.
