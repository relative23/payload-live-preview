# ADR 0006 — Authorized preview context: threat model and authorization strategies

**Status:** Accepted • **Date:** 2026-08-27

## Context

Every framework adapter, the draft-fetch helpers and the binding DSL make a
privileged decision on each request: whether to inject the runtime, relax the
Content-Security-Policy, expose a nonce, read a draft instead of the published
document, bypass a page cache, or emit `data-payload-*` attributes that reveal
the content model. Through 1.0.x those decisions were keyed on _intent_ —
`?preview=true`, `Sec-Fetch-Dest: iframe`, or an admin referer. All three are
chosen by the client. A public visitor can produce every one of them.

`docs/security.md` §0 has said since 1.0 that intent is not authorization and
that integrations must verify a session or a signed token before acting. The
package offered no way to express that verification, so each integration built
its own (sala's `authorizePreviewRequest` is the proven one), and the adapters
could not tell an application-verified request from a merely intended one.
Finding F-09 records the consequence: `shouldInject` was the only hook, and it
is a route filter, not an authorization boundary.

1.1.0 introduces one first-class decision — `AuthorizedPreviewContext` — and
gates every privileged response change on it. This record fixes the threat
model that decision has to hold against **before** the token strategy is coded,
because a token format is cheap to write and expensive to change.

## Assets

1. **Draft content.** Unpublished documents, including ones that will never be
   published. Reading a draft is the primary privilege.
2. **Content model disclosure.** `data-payload-field`, `data-payload-owner` and
   companion attributes name collections, globals, field paths and document
   ids. On a public response they map the schema for free.
3. **Script execution context.** Injecting the runtime and adding a nonce to
   `script-src` widens what may execute on the page. Relaxing `frame-ancestors`
   lets the page be framed by the admin origin; on an unauthorized response it
   lets the page be framed by whoever can make the request look like a preview.
4. **Cache integrity.** A preview response must never be stored as the public
   response, and a public response must never be served to an editor as a
   preview. Package-owned cache decisions (`fetchPreview*` bypass) share the
   gate; application caches (sala's page cache) consume the same verdict.
5. **The editor's session.** Whatever proves authorization — a Payload session
   cookie or a signed token — is itself an asset once it leaves the admin.

## Adversaries

- **A1 — anonymous visitor.** Controls the URL, every request header including
  `Referer` and `Sec-Fetch-Dest`, and can embed the site in an iframe on a page
  they own. Cannot read the editor's cookies.
- **A2 — passive observer of URLs.** Sees query strings through the `Referer`
  header on outbound links, server and CDN access logs, browser history and
  sync, error reporters that capture the page URL, and shared screenshots.
- **A3 — replaying party.** Obtains a previously valid credential (via A2 or a
  leaked preview link) and presents it later or elsewhere.
- **A4 — hostile embedding page.** A page that frames the site or opens it as a
  popup and posts `payload-live-preview` messages into it. Out of scope here —
  the runtime's origin allow-list and `eventSourcePolicy` (this release) handle
  message ingress; this record covers the HTTP response decision.

Out of scope: a compromised admin origin, a compromised editor browser, and a
compromised application server. Each of those already holds the assets.

## Decision

### 1. One branded verdict, produced only by verification

`AuthorizedPreviewContext` is a frozen object carrying a symbol brand —
a registry symbol (`Symbol.for`), because the root entry and each adapter
entry are separate bundles and a per-bundle `Symbol()` would make the
adapter refuse what the root produced.
`authorizePreviewRequest()` is the only producer inside the package.
`isAuthorizedPreviewContext()` checks the brand at runtime, so a plain object
literal, a `true`, or a cast survives type-checking only by deliberate effort
and fails at the gate. The context records the strategy that produced it, the
subject if known, the scope it is bound to (audience, path, locale), when it
was produced, when it expires, and the **minimal** forwardable material a
draft read needs (`payloadHeaders`: the one verified cookie and any origin
accepted with it for the session strategy, nothing for the others unless the verifier
supplies it).

### 2. Three strategies, one result shape

`authorizePreviewRequest(request, strategy)` resolves to
`{ authorized: true, outcome: 'authorized', context }` or
`{ authorized: false, outcome, context: null }`. The outcome names why a
request was refused (`missing-credential`, `invalid`, `expired`,
`wrong-audience`, `wrong-path`, `wrong-locale`, `replayed`, `unavailable`) so an
application can count refusals without inspecting credentials — the shape sala
already records. It is a result, not an exception: absence of authorization is
the normal case for every public request.

- **`payload-session`.** Extracts exactly one cookie by name (default
  `payload-token`), rejects an absent, duplicated or oversized value, and asks
  the Payload server `GET /api/<users>/me` with that cookie, optionally with a
  configured origin, without forwarding any other request headers.
  A user in the response authorizes; anything else — including a network
  error or timeout — refuses (`unavailable` is a refusal). The request carries
  a bounded timeout so a slow admin cannot hold every public request.
- **`signed-token`.** A short-lived HMAC-SHA256 token issued by the Payload
  side (`issuePreviewToken`) and verified by the site. See §3.
- **`verifier`.** A consumer-supplied async function that returns claims or
  `null`. This is how an integration with its own session model (SSO, a custom
  cookie, mutual TLS at the edge) obtains the same branded verdict without the
  package re-implementing its authentication.

2026-09-17 (2.0.2): the outcome list in this section is one short. The token
strategy also refuses with `wrong-purpose` when `pur` is not the configured
purpose (`src/runtime/security/preview-token.ts`); §3 lists that check, and
`PreviewAuthorizationOutcome` (`src/runtime/security/preview-verdict.ts`) carries the
name.

### 3. Token format and bindings

`v1.<base64url(claims)>.<base64url(HMAC-SHA256(secret, "v1." + claims))>`

Claims are a JSON object with short keys: `aud` (audience: the site's origin,
required), `pth` (request pathname the token is valid for), `loc` (locale, when
the site is localized), `sub` (subject, optional), `pur` (purpose string,
default `live-preview`), `iat`, `exp` (Unix milliseconds), `jti` (128-bit
random id). Verification checks, in order: structural shape, signature (via
`SubtleCrypto.verify`, constant time), `exp` against the clock with no skew
allowance beyond what the issuer set, `aud` equal to the configured audience,
`pur` equal to the configured purpose, `pth` equal to the request pathname when
present, `loc` equal to the resolved request locale when present, and finally
the optional replay store. Every failure is a distinct outcome. Nothing in the
token is encrypted: it carries no draft content and no secret, only bindings.

2026-09-17 (2.0.2): the claims also carry `v: 1`. The issuer writes it, and
claims without it, or with another value, are refused as `invalid`
(`src/runtime/security/preview-token.ts`).

Why these bindings:

- **Audience** stops a token issued for staging from opening production, and a
  token for one site from opening another that shares the secret by mistake.
- **Path** stops a token leaked from one preview page (A2) from reading drafts
  of every other page. It is the request's pathname, not the full URL, so
  query parameters the runtime adds do not break it.
- **Locale** stops a token for `/de/` from opening `/th/` where the site has
  per-locale drafts.
- **Purpose** stops a token minted for another feature under the same secret
  from being accepted here.
- **Issue time and expiry** bound A2 and A3 to a window. The default TTL is
  ten minutes: long enough for the admin to open the iframe and for the page
  to load through a slow connection, short enough that a leaked link in a
  shared screenshot is dead by the time it is read.
- **`jti`** enables replay detection where an application chooses to store
  seen ids (`replay` option). The package does not ship a store — a store is a
  deployment decision (memory per process is useless behind a load balancer) —
  and says so instead of pretending. The store's contract is one atomic
  `consume(id, expiresAt)`: a check-and-record in one step, `true` on first
  use. The 1.x contract was `isUsed` then `markUsed`, and a review of 1.8.1
  pointed out what two steps mean — two requests with the same token that
  arrive together both pass the check before either records. That shape is
  accepted until 3.0 and deprecated for that reason.

Not bound: client IP (breaks behind mobile carriers and proxies), user agent
(free to forge, breaks on browser updates). Long-lived bearer tokens are not
offered: `ttlMs` is capped at one hour and the docs say why.

### 4. Leakage channels and the controls the token must survive

| Channel                                           | Control                                                                                                                                                                                                                                  |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Referer` on outbound links from the preview page | Short TTL and path binding limit what a leaked token opens. Docs recommend `Referrer-Policy: no-referrer` or `strict-origin` on preview responses, and the header transport (`x-preview-token`) for integrations that control the fetch. |
| Server and CDN access logs                        | Same TTL and bindings. Docs instruct to exclude the token parameter from log formats; the token carries no content, so a logged one is a bounded, not a permanent, exposure.                                                             |
| Browser history and sync                          | TTL. The admin iframe URL is the leak; the docs say not to hand preview links around.                                                                                                                                                    |
| Error reporters capturing the URL                 | Same. Docs list the parameter as one to scrub.                                                                                                                                                                                           |
| Shared screenshot of the admin                    | TTL.                                                                                                                                                                                                                                     |
| Replay after expiry                               | `exp` — refused.                                                                                                                                                                                                                         |
| Replay within TTL from another path or site       | `pth`, `aud` — refused.                                                                                                                                                                                                                  |
| Replay within TTL on the same path                | Accepted unless the application supplies a replay store. Documented as the residual risk of query-string transport; the session strategy has no such residual because it forwards a cookie the browser scopes.                           |

### 5. What the gate covers

The adapters' shared policy (`createPreviewPolicy`) takes the verdict as an
input. When an `authorizePreview` hook is configured and refuses, the decision
is `{ inject: false, cspMode: false }` and the nonce is not exposed to
`locals`/`context`, regardless of intent, `autoInject` or `shouldInject`. The
draft helpers accept the context as their `authorization` and derive `draft`
and forwarded headers from it. `createPreviewBindings` accepts the context and
emits nothing without one. A boolean `authorized` remains accepted through 1.x
for integrations that verified elsewhere; `strict` mode requires the context.

When no hook is configured the 1.0 behaviour — intent only — remains, because
removing it is a 2.0 change. Outside production a development warning names
the gap once per process. `strict: true` turns the warning into a
configuration error.

### 5a. 2.0 addendum

- `strict` is the default; the intent-only path exists only under
  `defaults: 'v1'`. The referrer check reads the _resolved_ signals, so
  `{ strict: true, defaults: 'v1' }` is refused unless `previewSignals`
  drops `'referer'`.
- `previewIntentFor` treats `inject: 'always'` as intent on every request,
  which means the hook runs on every request; it never bypasses the gate.
- A hook that throws is the `'unavailable'` refusal — except a
  `PreviewConfigurationError` from `authorizePreviewRequest()` (short secret,
  malformed cookie name, relative `serverURL`), which the policy re-throws so
  a broken deployment fails on its first preview request rather than serving
  public pages quietly. A policy created with `authorizePreview` refuses to
  decide without the bound hook; that is a programming error, not a refusal.
- A response the adapter changed — runtime injected or CSP merged — carries
  `Cache-Control: private, no-store` (unless `no-store` is already there) and
  `Vary: Cookie`, closing asset 4 on the package side. Responses with no body
  (204/304/HEAD) and bodies without a `<head>` are passed through untouched;
  a rewritten body drops `content-length`, `content-encoding` and `etag`.
- The nonce is generated once per request inside the adapter and handed to
  the script tag and the header from the same closure; it never travels
  through a response header an upstream could set.
- A CSP header value with several comma-separated policies has the preview
  directives merged into each one: a browser enforces every policy, so a
  consumer's `frame-ancestors 'none'` in the first would keep blocking while
  only the last was widened.
- Astro, SvelteKit and Nuxt publish the hook's outcome as
  `livePreviewAuthorizationOutcome` next to the context; Nuxt's server
  handler decides before the Vue app renders so pages can read both.

### 5b. Local navigation replay does not create a new authorization grant

2026-09-24 (2.1 addendum): the browser may retain one data-bearing live-preview
message for local navigation replay, but only after that message passed the
current bus's origin, source, and shape checks plus any configured token
validator. Before retaining it, the bus removes `previewToken` and takes a
structured clone. A synthetic message that cannot be cloned is still eligible
for its original accepted update but is not retained. Consumer hooks receive
another clone on every replay, so they cannot mutate the reserved copy.

Replay is a continuation inside the same runtime instance, not another remote
message. It therefore does not re-run the source or token validator and does
not mint an `AuthorizedPreviewContext`. It does re-check the current origin
policy before dispatch. Any package HTTP merge or fragment request caused by
the replay still crosses that endpoint's existing request-authorization
boundary. The replay carries no `previewToken`, and package requests do not
treat retained field data as a credential.

The continuation is bounded by its owner. A navigation advances the bus
generation and gives the clone a new revision, but keeps the one accepted
message. Heartbeat expiry and `destroy()` forget it. A back/forward-cache
restore may replay only after the configured heartbeat's original deadline is
checked; the replay itself does not refresh that deadline. The default
`heartbeatMs: 0` disables this clock, so in that configuration the package
claims page/runtime lifetime, not a TTL. A later best-effort `ready` handshake
neither authorizes nor extends the retained state.

The store is bounded to one entry, not to a byte size. A newer accepted,
cloneable message replaces the prior one, but this addendum adds no independent
size limit to `postMessage`; retaining duplicates the last accepted message
graph in this page's memory. It creates no server-side or process-global store
and makes no multi-instance persistence claim.

`tests/unit/core/message-bus-shapes.test.ts` pins token removal, deep cloning,
one replay per generation, origin re-entry, explicit forgetting, and the
non-cloneable fallback. `tests/unit/core/lifecycle-cache-refresh.test.ts` pins
that local replay is not heartbeat traffic and is unavailable after timeout.
`tests/unit/core/lifecycle-heartbeat.test.ts` covers expiry during suspension
before replay, and `tests/integration/runtime-preview-context.test.ts` covers
the one-response admin case without treating `ready` as an authorization or
data guarantee.

### 5c. Opt-in Payload document capability (2026-09-25)

`scope.payload` is an additive verifier capability: a Payload `serverURL`,
REST `apiRoute` (default `/api`), one collection/ID or global, and `maxDepth`.
The verifier must supply a finite expiry. Invalid capabilities are refused,
not silently converted into unscoped authorization. The context copies and
freezes both the capability and its document. The site's `scope.audience`
remains distinct from the Payload origin; neither comes from posted fields.

The shared fragment endpoint checks document kind, slug and collection ID
before props or rendering. Explicit global identity must also agree. It
rechecks expiry and any site audience/path, as well as the existing exact
locale requirement. Numeric IDs compare with their string representation;
missing or non-scalar collection identity refuses. This does not limit the
shape or relationship depth of unsaved form fields.

`definePreview` checks the same document and locale plus the actual Payload
API base and configured depth before forwarding headers. A scoped collection
read requires explicit `id` and no `where`; it uses the direct document REST
endpoint. Arbitrary query trees are not rewritten into authorization filters.
The new direct-ID form is also available without a scope; `id` and `where`
together, or an invalid ID, refuse. Existing unscoped query reads are unchanged.
Safe path segments exclude empty/dot segments, separators, URL delimiters,
percent escapes and control/space characters. This avoids route normalization
turning a document binding into a different endpoint.

A refusal returns `reason: 'scope'`, no HTTP status and no data, or throws the
existing `PreviewFetchError` under `errorMode: 'throw'`. It emits one normal
failure diagnostic, with no credential or capability contents. No public-read
fallback runs. A capability that expires while the response is pending cannot
return that response as a success. Read configuration is captured once so the
advertised runtime depth and the checked request depth cannot diverge.

This is not a replacement for Payload ACLs, nor a universal in-process sandbox.
Custom renderers, fetch implementations, binding emitters and application
Local API calls remain trusted code. Related-document field access is Payload's
responsibility; `maxDepth` only limits the population-depth request. Existing
contexts without `scope.payload` retain their 2.x behavior. Token claims,
session strategy defaults and browser delivery do not acquire this capability
implicitly. ADR 0019 still describes a reference continuation, not a public
session API or native-framework/real-ACL evidence.

The capability checks, context construction and server read join the critical
coverage and nightly mutation scope. The first full measurement gives
`preview-scope.ts` 100/100/98.30 line/function/branch coverage, `preview.ts`
100/100/96.33 and `authorized-preview.ts` 100/100/100. After mutation-directed
tests on the same date, the full 3,974-test run measures all three at
100/100/100 (59/59, 109/109 and 6/6 branches respectively); their ratchets now
retain that result. Existing ratchets are not lowered.
Focused mutation evidence does not replace the final whole-nightly baseline.
The three new shard hints use measured covering-test counts from the
2026-09-25 focused run (14,875 / 7,194 / 4,321 respectively), pending the
duration-weighted refresh with the final whole scope. They affect scheduling,
not which files, mutants or tests run, or their verdict.

## Consequences

- One verification per request, at the adapter, feeds every privileged
  decision; sala's application glue (cookie extraction, `/me` call, outcome
  metrics) becomes package code with the same behaviour.
- The token strategy makes a secure `buildLivePreviewUrl` possible without a
  session: the Payload side mints, the site verifies, no cookie crosses origins.
- Query-string transport is a documented trade-off with a residual replay
  window; integrations that want none use the session strategy or a replay
  store.
- The brand is a type-level promise plus a runtime check, not a cryptographic
  one. Inside the application's own process that is the correct strength: the
  process already holds the secret.
- Local navigation replay stores one accepted, tokenless message in the page's
  runtime only. It is not a server snapshot store, a cross-page session, or a
  replacement for request authorization.

## Addendum (2026-10-02): the session strategy sends an origin

Run against a real Payload 3.89 admin, the `payload-session` strategy never
authorized when Payload had a `csrf` list: its `/me` request carried the cookie
and `accept` only. Payload takes a cookie without an `Origin` from a request
whose `Sec-Fetch-Site` says same-origin, same-site or none, and a server-to-server
request has no such header; a `serverURL` puts itself in the list, so the
failure did not need an explicit setting. The probe: cookie alone no user, a
listed `Origin` the user, an unlisted one none.

The released Payload 2.32.3 cookie extractor has a different rule: no origin is
accepted even with a CSRF list. Adding the Payload origin unconditionally can
therefore break a valid Payload 2 configuration whose CSRF list holds only the
frontend origin. The additional regression test reproduces that rejection.

The strategy preserves the cookie-only request. A successful `/me` response
with `user: null` permits one retry with the origin of `serverURL`; both
attempts share the original timeout and abort signal. An explicit `origin`
sends that origin on the first request and disables the retry. HTTP failures,
malformed bodies and a user from another collection do not trigger a retry.
The headers of the accepted request become `payloadHeaders`, so draft reads
keep the verified cookie and any origin accepted with it. Incoming browser
origin and other request headers are not forwarded. The header does not
replace session verification.

The compatibility probe executes both released cookie extractors, including
the list that holds only the frontend origin. This proves header compatibility
for Payload 2.32.3 and 3.89.0; it is not a Payload 2 real-admin run.

## Addendum (2026-10-30): the strategy remembers that `/me` needs the origin

The retry made every token `/me` refuses cost two requests: an invalid or
expired cookie, and on Payload 3 every signed-in user of another auth
collection on every page that checks the session. The strategy now keeps, per
`fetch` and per `/me` endpoint, that the origin found a user, and sends it from
the first request after that. It is keyed by endpoint, not by strategy object,
because the framework recipes build the strategy per request. Such a refusal is
then one request. To notice a CMS that stopped needing the origin, for example
a rollback to Payload 2 whose CSRF list holds only the frontend, the strategy
asks once more with the cookie alone at most once a minute and goes back to it
when that finds the user. Until then, sessions on that CMS are refused for up
to a minute. A CMS that accepts the cookie alone is not remembered: a later
upgrade to Payload 3 needs no restart, and a token such a CMS refuses still
costs two requests. An explicit `origin` makes it one.

## Addendum (2026-11-05): `/me` is read where `serverURL` points

The strategy fetched `/me` with the platform default, `redirect: 'follow'`. On
a redirect to another origin, fetch drops the cookie but still reads the answer
there, and a user in that answer authorized the request: on Node 24.22.1 a `/me`
that answered 302 to a second local server authorized that server's user, and a
301 within the same origin did the same. The verdict has to come from the
endpoint `serverURL` names, so the strategy now refuses a redirect as
`unavailable`, as it refuses every answer outside 2xx, and a deployment points
`serverURL` at the origin Payload answers on.

It asks for `redirect: 'manual'`, which hands the 3xx answer back, rather than
`'error'`: Cloudflare's workerd rejects `'error'` with a TypeError
(`src/workerd/api/http.c++`), so a session check asking for it would fail
there on every request. The draft reads moved to `'manual'` the same day
(ADR 0019). `FetchLike` carries the mode in its `init`, so a
custom `fetch` sees it; one that follows redirects anyway undoes the check.

## Addendum (2026-11-27): a context is the object the package made

Section 1 marks a context with a registry symbol, because each entry was a
bundle with its own copy of the module and a mark one copy kept to itself would
have refused the other's contexts. A registry symbol is one anybody can write:
a frozen object with that symbol passed `isAuthorizedPreviewContext()`, and so
did a frozen copy of a real context. That was the stated strength, a filter
against look-alikes inside a process that holds the secret anyway.

Since 3.0 the entries are one module graph (ADR 0007, row 43), so the module
exists once and keeps the contexts it made in a `WeakSet`. The check asks
whether the object is in it (row 44).

- A copy is refused, frozen or not, and so is a JSON round trip, as before, and
  an object built by hand, which was not.
- The context carries no mark: no symbol, and not the string key the type used
  to name. In the type the mark is a `unique symbol` that nothing exports, which
  works now that the entries share one declaration of it.
- The exported name of that string key is gone from the root, `/core` and
  `/server`. Nothing could be done with it.
- What this does not survive is two copies of the package in one process, one
  making a context and the other reading it: two installed versions, or a
  bundler that inlines the package into one bundle and leaves it external in
  another. The registry symbol crossed that; the list does not, and the context
  is then refused, which is the closed side to fail on.

## Addendum (2026-11-28): the cookie-only request serves Payload 3 up to 3.79.0

The addendum of 2026-10-02 names Payload 2.32.3 as the release whose extractor
takes a cookie without an origin even with a CSRF list. 3.0 does not support
Payload 2, and the request stays, because the rule is not Payload 2's alone.
Read off the released `dist/auth/extractJWT.js`: Payload 3.0.0, 3.40.0, 3.70.0,
3.75.0, 3.77.0, 3.78.0 and 3.79.0 take the cookie when the request has no
origin, whatever the list holds, and refuse an origin the list does not hold;
3.79.1, 3.80.0, 3.85.0, 3.88.0, 3.89.0, 3.94.2 and 4.0.0-beta.12 carry the
fetch-metadata rule that addendum measured on 3.89. The releases between those
were not read. The `payload` peer range starts at 3.0.0, so
sending the origin of `serverURL` from the first request would refuse a valid
session of such a Payload whose list holds only the frontend's origin. The
cookie-only request can go once the range starts at 3.79.1 or later. This is a
reading of the published files, not a run against those releases.

## Addendum (2026-11-28): one request, with the origin

The `payload` peer range begins at 3.90.0 since the same day
([ADR 0007](0007-v2-defaults-and-renames-ledger.md), row 48), which is later
than 3.79.1. The cookie-only request is removed (row 49). The strategy sends
the cookie with an `Origin` in its one request: `origin` where the project
names one, the origin of `serverURL` otherwise. For a supported Payload that is
the request that was accepted before, without the one in front of it: with no
CSRF list every origin is taken, and with a list only a listed one, among them
the `serverURL` Payload is configured with. The addendum of 2026-10-30 no
longer applies: nothing is remembered between requests, and no request with
the cookie alone is sent once a minute. `payloadHeaders` always holds the
cookie and the origin.

## Addendum (2026-12-05): the refusal of another copy's context is named

The addendum of 2026-11-27 lists two copies of the package in one process as
what the list does not survive. Nuxt's dev server is such a process (measured
on Nuxt 4.7.1 with 3.0.0-rc.7): it bundles the package and loads a workspace
package beside the bundle, and a hook module that reaches
`authorizePreviewRequest()` through that package hands the adapter a context
of the second copy. The adapter refused it as `'invalid'`, the outcome of a
credential that failed, and nothing told the two apart.

The refusal stays. Where the object that is refused has the hidden
`payloadHeaders` that only `createAuthorizedPreviewContext()` writes, the
adapter warns once per process in development that the context is another
copy's, and what to do (`src/adapters/shared/authorize-hook.ts`). That
property is not a mark: it is read after the list has refused the object, it
changes no outcome, and a copy, a spread and a JSON round trip do not keep it.
An object built by hand with it gets the warning and the same refusal. An
object that cannot be read, a proxy whose trap throws, gets the refusal and no
warning: the look is the one read the refusal did not need, so a look that
fails is no look.
