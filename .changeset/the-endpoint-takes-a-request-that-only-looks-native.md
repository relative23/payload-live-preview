---
'payload-live-preview': patch
---

The Nuxt fragment endpoint accepts the request a `nuxt/server` route hands it. A route written with `nuxt/server` (Nuxt 4.6 and newer) finds its web request on `event.req`. Passed to the endpoint of `createFragmentEndpoint()` on Node 24, that request failed with `Cannot read private member #state from an object whose class did not declare it`. The endpoint now builds its own request from the URL, the method and the headers of the one it is given. A route that passes `toWebRequest(event)` was not affected and needs no change. Behind a proxy that terminates TLS, keep `toWebRequest(event)`: `event.req.url` does not follow `X-Forwarded-Proto`, and the endpoint would refuse the runtime's request with 403 and `{"error":"origin"}`.
