---
'payload-live-preview': patch
---

`withLivePreview()` takes a config annotated with Next's own `NextConfig`, and what it hands back has the type of the config that went in. Under `tsc` the call failed for `const nextConfig: NextConfig = {…}`, the shape `create-next-app` writes: the wrapper's parameter had an index signature, which an interface never satisfies, and its header rule asked every `has` condition for a `key`, which Next's `host` condition does not have. The result was a `NextConfigLike` with read-only lists, so it could not be assigned to a `NextConfig` either. A config written in place, or one with `satisfies NextConfig`, passed before and passes now.

- `withLivePreview<Config>(nextConfig: Config, options): Config`. `NextConfigLike` stays exported and is still accepted.
- A condition of `NextHeaderRule['has']` may leave out `key`.
- The `headers()` of the result returns a list where the config's own `headers()` returns a list, and a promise where that returns one. It was always `async`; Next awaits either.
- The result's type is the type that went in and does not name what the wrapper writes. A config written in place without `headers` has none in its type, where the result was a `NextConfigLike` before: a caller that reads `headers` off the result annotates the config as `NextConfig`. A config typed more narrowly than Next types it, with a tuple in `allowedDevOrigins` or rules with a required field of their own, holds the admin's hosts and the added rules beyond what its type says.
