# Next.js

For App Router projects on Next.js 15.5 and 16 whose pages are rendered on the server or at build time. The runtime patches server-rendered markup; its first write waits for React to hydrate, and a client component that re-renders a bound element can still revert a patch (see the caveat below).

Next.js 15.5 and 16 are tested. The `next-matrix` job installs `next@^15` into [`examples/nextjs-payload`](../examples/nextjs-payload) on every push and runs the Next.js cases of the default suite (`next dev`), the webpack production suite and the base-path suite in Chromium; local runs on 15.5.28 (2026-10-17, with the awaited layout below) passed the same suites in Chromium, Firefox and WebKit (72, 54 and 63 cases), and the quickstarts below build and serve. Earlier 15 minors are not claimed, and no suite runs Next.js 15's `next build --turbopack`. On 2.0.x, 30 of the 42 end-to-end cases failed on Next.js 15.5.25 with `Cannot find module 'react'` (measured 2026-09-17), because `<LivePreviewScript />` loaded `react`, and the fragment endpoint `react` and `react-dom/server`, through imports whose specifiers were computed at runtime, which Next.js 15's server bundle did not resolve; 2.1 imports them by literal specifier. Next.js 16 is tested in CI with its default bundler, Turbopack; a webpack production build passes the same preview and fragment suites in a local check (54 browser cases on 16.4.2, 2026-10-23, on the archive published as 2.1.0). [ADR 0031](architecture/0031-nextjs-15-is-supported-because-a-job-installs-it.md) records why.

> A client-rendered React app is better served by the official [`@payloadcms/live-preview-react`](https://payloadcms.com/docs/live-preview/client) hook: it re-renders your real component tree, so conditional sections and custom components update with full fidelity. For React Server Components, Payload's `RefreshRouteOnSave` is the save-triggered equivalent.

Environment names used below: `PUBLIC_PAYLOAD_ADMIN_ORIGIN` is the admin origin the browser sees, `PAYLOAD_URL` the Payload origin server code talks to, `SITE_ORIGIN` this site's own origin, and `PREVIEW_TOKEN_SECRET` the secret the Payload side shares for signed tokens. A production run needs `PUBLIC_PAYLOAD_ADMIN_ORIGIN` to be an `https:` origin: with `http://localhost:3000`, `next start` answers every route with a 500 that names the rule, while `next dev` accepts it.

## Install

```bash
npm install payload-live-preview
```

### In a pnpm workspace

2.4.0 declared `next` as an optional peer, for `payload-live-preview/nextjs/client`, and pnpm links an optional peer into every project of a workspace once any project there installs it. A project that does not use Next.js got `next` as well, for instance an Astro site beside the Payload project, whose admin is a Next.js app. `pnpm deploy --prod` of a project with React and payload-live-preview but no Next.js came to 339 MB with 2.4.0 and 23 MB with 2.3.2. If the project's `react` and `react-dom` versions differed from those of the Next.js project, pnpm also kept a second copy of `next` for it: 192 MB for next 16.4.3. The settings `dedupePeerDependents`, `autoInstallPeers`, `resolvePeersFromWorkspaceRoot` and `peerDependencyRules.ignoreMissing` did not change it (pnpm 12.6.0 and 12.15.0, 2026-11-04).

2.4.1 declares no `next` peer, so such a project no longer gets `next` through this package; upgrading removes the copy.

## Which of the three ways to deliver it

Next.js middleware cannot inject into the HTML body — `NextResponse.next()`
carries no body — so the script is part of the rendered HTML, and the layout or
page that owns `<head>` decides who receives it. It can reach the page three
ways, and they charge a visitor who is not an editor three different amounts.
The first two are measured per request — no cookie, no preview intent — by an
E2E case against `tests/fixtures/delivery-budgets.ts`, and the first is
measured a second time _with_ a credential, because a component that rendered
nothing for everybody would score zero on the first measurement too. The third
is what that same credential is charged: the helper builds the same bytes
either way, and the only question the component answers is who receives them.

| Way                                                     | A public visitor receives | Pick it when                                                                  |
| ------------------------------------------------------- | ------------------------- | ----------------------------------------------------------------------------- |
| `await LivePreviewScript(…)`, an async server component | nothing                   | the default: the render can await an authorization verdict                    |
| `livePreviewScriptProps()` with `delivery: 'asset'`     | a bootstrap               | the script is built once at module scope and the page has no verdict to await |
| `renderLivePreviewScript()`                             | the whole runtime         | HTML a server assembles as a string                                           |

## Nothing for a public visitor

`LivePreviewScript` is an async server component. Awaited in the layout, it runs
the same policy the middleware runs — intent, then `authorizePreview` — and
returns nothing at all for a request that is not an authorized preview. Not a
bootstrap: nothing.

```tsx
// app/layout.tsx
import type { ReactNode } from 'react';
import { headers } from 'next/headers';
import { LivePreviewScript } from 'payload-live-preview/nextjs';
import { authorizePreviewRequest } from 'payload-live-preview/server';

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Awaited, not rendered as <LivePreviewScript />: see "Await it in the layout" below.
  const livePreview = await LivePreviewScript({
    request: new Request(process.env.SITE_ORIGIN!, { headers: await headers() }),
    // A layout cannot see the query string (below), so the verdict is the gate.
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
      <body>{children}</body>
    </html>
  );
}
```

It takes the request as a prop rather than calling `next/headers` itself, so
this package still does not depend on Next — the same reason
`<LivePreviewRouteRefresh />` takes the router's refresh as one. A `Request` is
what `authorizePreview` and `shouldInject` already receive from the middleware,
so one options object serves both. Reading `headers()` makes the layout
dynamic, and that is what lets it decide per request: a page prerendered at
build time has no request to decide for, and takes the asset route below.

**Next gives a server component the request headers and cookies, but not its
URL.** A layout therefore cannot see `?preview=true`, and the default intent
signal — `previewSignals: ['query']` — cannot fire there. Two ways round it:

- `inject: 'always'`, as above. Intent is skipped and `authorizePreview` is the
  only gate, which is the stricter reading anyway: intent is client-controlled
  and never authorization ([authorization.md](authorization.md)).
- Call the component in a **page** instead, which does get `searchParams`, and
  pass the real URL: `new Request(url, { headers: await headers() })`. Intent
  then works as the cheap pre-filter it is, and the `signed-token` strategy —
  which binds a token to a path — has the path it needs.

The component takes a `nonce` prop for a CSP you manage yourself, and the
element it returns carries it only when the script is rendered. Everything else
on it is the adapter options below.

### Await it in the layout

Call the component, as above, rather than rendering `<LivePreviewScript />`. An
element of an async server component reaches the browser as a part of React's
stream of its own, after the page. The React that Next.js 15.5 ships begins to
hydrate `<head>` before that part has arrived and reports `Minified React error
#418`, a hydration mismatch. The runtime is not involved: an inert 159 KB script
rendered by an async component in `<head>` does the same. Measured on 2026-10-17
with Next.js 15.5.28 (webpack production build, two CPU cores, Chromium, the
first-write case of `nextjs-live-preview.spec.ts`), with a throw-away harness
that is not part of the repository:

| Layout renders                                      | Next.js 15.5.28 | Next.js 16.3.8 |
| --------------------------------------------------- | --------------- | -------------- |
| `<LivePreviewScript />`, loads as served            | 10 of 118       | 0 of 40        |
| `<LivePreviewScript />`, last 700 bytes held 300 ms | 8 of 20         | 0 of 20        |
| an inert script in an async component, same delay   | 10 of 20        | 0 of 20        |
| `await LivePreviewScript(…)`, loads as served       | 0 of 60         | not measured   |
| `await LivePreviewScript(…)`, last 700 bytes held   | 0 of 20         | 0 of 20        |

Two further loads of the first row ended in `net::ERR_NETWORK_CHANGED`, a change
of the host's network, and are not counted. The call is an ordinary function
call: the component uses no hook and no client state. Prefer the awaited form on
every Next.js version; on 15.5 it is the one that was measured to hydrate
without the error.

## The runtime as a cached asset

When the script is built once at module scope and there is no verdict to
await, `delivery: 'asset'` puts a bootstrap in the page instead of the runtime —
a `<script>` element of about 2.6 KB that carries the options (2 602 bytes on the
example, 2 603 with the options below and `http://localhost:3000` as the admin
origin), rendered twice like
anything else in a layout's head — which arms the wait for React's first
commit ([hydration caveat](#hydration-caveat)) and fetches the runtime only
once the page finds itself in a preview context:

```ts
// app/live-preview.ts — the one thing the layout and the route must agree on
export const livePreviewOptions = {
  allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!],
  serverURL: process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!,
  mergeDepth: 1,
  delivery: 'asset',
} as const;
```

```ts
// app/payload-live-preview/[file]/route.ts
import { createRuntimeAssetRoute } from 'payload-live-preview/nextjs';
import { livePreviewOptions } from '../../live-preview';

export const { GET } = createRuntimeAssetRoute(livePreviewOptions);
```

The layout spreads the same object into `livePreviewScriptProps()` — the
synchronous helper the next section shows — so both sides name the same file:

```tsx
// app/layout.tsx
import type { ReactNode } from 'react';
import { livePreviewScriptProps } from 'payload-live-preview/nextjs';
import { livePreviewOptions } from './live-preview';

const previewScript = livePreviewScriptProps({ ...livePreviewOptions });

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <script {...previewScript} />
      </head>
      <body>{children}</body>
    </html>
  );
}
```

The dynamic segment carries the content hash, and the handler answers that one name — a request for any other 404s rather than returning current bytes under an old name, which is what lets the response say `Cache-Control: public, max-age=31536000, immutable`. The bootstrap loads it with `integrity` and `crossorigin="anonymous"`. Your own `script-src` must allow `'self'` for the asset and a hash or nonce for the bootstrap. The middleware's `manageCsp: 'full'` cannot cover it: Next.js middleware has no `locals`, so a nonce it chose would never reach the layout's script. On a response it does not inject into, such as `NextResponse.next()`, it therefore writes `frame-ancestors` only and warns once in development.

Move the route file and set `assetPath` together if the app is not served from the site root — the bootstrap requests exactly what `assetPath` says. What a proxy must not do to the file, and why: [deployment.md](deployment.md#the-runtime-as-a-cached-asset).

## The script in the root layout

Until 3.0 `livePreviewScriptProps()` could also build the whole script, for
whoever was asking. A root layout that spread it shipped the runtime to every
visitor, twice with React's flight payload, because a synchronous helper cannot
wait for a verdict. 3.0 removed that form (ADR 0007, row 32): the helper builds
the bootstrap of `delivery: 'asset'` and refuses a call without it. A layout
that wants the script inline awaits `LivePreviewScript`, which renders nothing
for a request it does not authorize (`tests/fixtures/delivery-budgets.ts` holds
a public request at 0). What each choice costs a visitor, measured per
framework: [deployment.md](deployment.md#what-a-public-visitor-pays).

Compute the props once at module scope, as in the asset example above: the
configuration does not change per request, and the bootstrap is the same bytes
every time.

`livePreviewScriptProps()` takes a `nonce` for a CSP you manage yourself, and puts it where the framework expects it — a prop, not markup inside the body. `renderLivePreviewScript()` returns the complete `<script>` tag instead, for HTML a server assembles as a string; JSX cannot render that.

## Headers on preview requests

The adapter middleware runs `authorizePreview` on requests carrying preview intent (the query parameter `preview`, `draft` or `livePreview` set to `true` or `1`). When the hook authorizes, it merges `frame-ancestors` for the admin origin into the CSP and marks the response `private, no-store`; a refusal leaves the response untouched.

One of those headers, the cache header, is pure configuration, and `withLivePreview` writes it:

```ts
// next.config.ts
import type { NextConfig } from 'next';
import { withLivePreview } from 'payload-live-preview/nextjs';

const nextConfig: NextConfig = {};

export default withLivePreview(nextConfig, {
  allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!],
});
```

The config may carry Next's own `NextConfig` annotation or be written in place; what comes back has the type that went in.

It marks requests carrying preview intent (the same parameters, set to `true` or `1`) `private, no-store`, appending its rules to a `headers()` you already have rather than replacing it, and adds the admin's host to `allowedDevOrigins` — behind a reverse proxy the dev server sees a different origin than the browser does, and Next then rejects the admin panel's own server functions as cross-site.

It writes no `Content-Security-Policy`, and it is not a substitute for the middleware. A config rule cannot run `authorizePreview`, so it can never be where a privileged response change is decided; and Next collects every matching rule into one object keyed by header name, so a policy written there would replace the one your site already sends instead of adding to it. Measured on Next.js 16.3.4: a site whose own rule sends `frame-ancestors 'none'` answered an unauthenticated `/?preview=true` with `frame-ancestors 'self' <admin>` alone, its `script-src` gone. `frame-ancestors` for the admin origin therefore comes from `createLivePreviewMiddleware` below, which merges into an existing policy and only for a request it authorized.

```ts
// proxy.ts — Next.js 16's name for middleware.ts, which it still runs with a deprecation warning
import { NextResponse, type NextRequest } from 'next/server';
import { createLivePreviewMiddleware } from 'payload-live-preview/nextjs';
import { authorizePreviewRequest } from 'payload-live-preview/server';

const livePreview = createLivePreviewMiddleware({
  allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!],
  autoInject: false, // the layout already carries the script
  // Required: without the hook the adapter throws when this module loads.
  authorizePreview: (request) =>
    authorizePreviewRequest(request, {
      type: 'payload-session',
      serverURL: process.env.PAYLOAD_URL!,
    }),
});

export async function proxy(request: NextRequest) {
  return livePreview(request, NextResponse.next());
}
```

On Next.js 15.5 name the file `middleware.ts` and export the function as
`middleware`: only Next.js 16 knows the `proxy` name (15.5.28 defines the file
name `middleware` alone, 16.3.8 both).

The adapter also requires `https:` admin origins, except where `NODE_ENV` is `development` or `test`, and no referer trust. The three strategies — `payload-session`, `signed-token`, `verifier` — and what each one binds: [authorization.md](authorization.md).

## The decision in a page

Next.js middleware has no `locals`, so the adapter cannot publish its decision. A page that reads a draft authorizes the request itself with the same strategy and hands the context to `definePreview()`:

```tsx
// app/[slug]/page.tsx — a server component
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import {
  authorizePreviewRequest,
  createPreviewBindings,
  definePreview,
} from 'payload-live-preview/server';

// depth is written once for the initial read and the runtime merge.
const preview = definePreview({ serverURL: process.env.PAYLOAD_URL!, depth: 1 });

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const decision = await authorizePreviewRequest(
    { url: `${process.env.SITE_ORIGIN}/${slug}`, headers: await headers() },
    { type: 'payload-session', serverURL: process.env.PAYLOAD_URL! },
  );
  const result = await preview.fetchDocument<PageDocument>({
    collection: 'pages',
    where: { slug: { equals: slug } },
    authorization: decision.context, // a verified context reads the draft, null the published document
  });
  // The read failed, which does not mean that the page is gone.
  if (!result.ok) throw new Error(`Payload could not be read: ${result.reason}`);
  if (result.data === null) notFound();
  // The same decision gates the binding attributes: a public response carries none.
  const bindings = createPreviewBindings({ authorization: decision.context });
  return <h1 {...bindings.bind<PageDocument>('title')}>{result.data.title}</h1>;
}
```

`PageDocument` is your document type. The `signed-token` strategy reads its token from the query string, so build the `url` from `searchParams` as well. A page rendered at build time has no request: it reads the published document, and the runtime patches it from there.

### Rich text on the server

`lexicalToHtml()` sanitizes with a DOM, and a server component has none. Hand it a document for each render, from jsdom (your own dependency). A render without one throws instead of returning a custom node's markup unsanitized; `requireDocument: true` in the call below says what 3.0 does by default:

```tsx
// app/[slug]/rich-text.tsx — a server component
import { JSDOM } from 'jsdom';
import { lexicalToHtml, type LexicalRoot } from 'payload-live-preview/lexical';
import type { PreviewBindings } from 'payload-live-preview/server';

export function RichText(props: {
  value: LexicalRoot | null | undefined;
  field: string;
  bindings: PreviewBindings;
}) {
  // A document for this render alone: two requests in flight never share one.
  const { document } = new JSDOM('<!doctype html><html><body></body></html>').window;
  const html = props.value ? lexicalToHtml(props.value, { document, requireDocument: true }) : '';
  return (
    <div
      {...props.bindings.bind(props.field, { richtext: true })}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
```

The page above renders it as `<RichText value={result.data.body} field="body" bindings={bindings} />`. The element is there while the field is empty too, so the first edit has somewhere to land. `richtext: true` writes `data-payload-richtext`, which forces Lexical rendering and has every edit ask Payload to fill in the value's nodes ([bindings.md](bindings.md)); on a public response `bind()` writes nothing.

## Server-rendered boundaries

A patch reaches what the markup annotates. It cannot create a section the
template renders only when a field is set, and it cannot run a component's own
logic. For those, mark the region as a fragment boundary and let the server
render it from the unsaved form state:

```tsx
// app/payload/fragment/route.ts
import { createFragmentEndpoint, defineFragment } from 'payload-live-preview/nextjs';
import { Hero } from '@/components/Hero';

export const POST = createFragmentEndpoint({
  authorize: {
    type: 'signed-token',
    secret: process.env.PREVIEW_TOKEN_SECRET!,
    audience: process.env.SITE_ORIGIN!,
  },
  registry: {
    hero: defineFragment(Hero, ({ fields }) => ({ title: String(fields['title'] ?? '') })),
  },
});
```

Point the script at it — `fragments: { endpoint: '/payload/fragment' }` in the
options of `LivePreviewScript(…)` (or `livePreviewScriptProps(…)`) in the layout
above — and mark the region with
`data-payload-fragment="hero"`. `defineFragment()` ties the component to the
props it is given, so a renamed prop fails the build rather than the preview.
React is rendered with `renderToString()`, one synchronous component: a server
component that awaits its own data is not one of these, so read what it needs
in the (possibly async) props function. `react` and `react-dom` are optional
peers loaded at the first render.

Registry, limits, the fallback and the abuse model: [hybrid.md](hybrid.md).

## Under a base path

With `basePath` in `next.config`, Next prefixes its own links and routes,
but the runtime requests exactly the paths it is given. Put the base path into
`assetPath` and `fragments.endpoint` (`'/docs/payload/fragment'`), and bind
the preview token to the path the browser shows, base path included, which
is what Payload's `livePreview.url` builds. A redirect a route handler writes
itself is not prefixed either. A rewrite keeps the browser's URL, and the
preview works on it unchanged. `npm run test:e2e:next-base-path` runs the
Next.js specs against a production build served under `/docs`; CI runs it on
Next.js 15, in Chromium.

## Hydration caveat

The runtime writes into the DOM; React does not know. Two things follow.

**The first write waits for React.** A Next page is a React tree, and React
hydrates it after the HTML has been parsed, comparing the server markup with
what it would have rendered. A value written before that is a mismatch: React
throws `Hydration failed because the server rendered text didn't match the
client`, regenerates the tree on the client, and the write is gone. So every
script this adapter emits declares `hydration: 'react'`, and under it the
runtime does not start — no `ready`, no listener — until React has committed
the tree that holds the bindings with no streamed Suspense boundary still
waiting to hydrate; the admin's first document then lands on markup React
keeps. ADR 0015 measured 105–115 ms after `DOMContentLoaded` on the example's
warm dev server. If React commits nothing within five seconds the runtime
starts anyway and reports `LP0607`; `inspect().hydration` reads
`{ mode: 'react', state }`, with `state` `waiting`, `committed` or `timed-out`
(`idle` belongs to a page that declared no hydration). How the runtime sees the commit, and what can go
wrong: [ADR 0015](architecture/0015-first-write-after-hydration.md).

**A client component that re-renders a bound element** after hydration
overwrites the patch with its own props. Bind fields in server components and
static markup, keep interactive components free of bindings, or mark a hydrated
root with `data-payload-island` so the runtime never patches or morphs into it
([renderers.md](renderers.md)).

## Client navigation and route refreshes

A field nothing binds — and a section the template renders only under a
condition — can only be shown by the server's own render of the route. The
route strategy fetches that render and morphs it into the living page, which on
a Next page means writing into DOM React's reconciler owns. Give it the
router's own refresh instead and there is no morph and no second HTML request.

Since 3.0 the adapter carries the route strategy without being asked, as
`routeStrategy: 'router'`, where neither `routeStrategy` nor `fragments` is set:
after Payload reports a save, a change no patch can show refreshes the route
through the router, and only through it. The component below is what lends the
router to the runtime. A page that renders neither it nor `LivePreviewRouteRefresh`
is left as it is, and LP0808 says so once.

Since 2.4 the package ships the component for both jobs. Render it once in a
layout that stays mounted across the preview routes:

```tsx
// app/layout.tsx
import type { ReactNode } from 'react';
import { LivePreviewNavigation } from 'payload-live-preview/nextjs/client';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LivePreviewNavigation />
        {children}
      </body>
    </html>
  );
}
```

It does two things. It lends the route strategy `router.refresh` through
`LivePreviewRouteRefresh`, so a route update is a React transition and the
runtime reapplies the unsaved document after it has committed. And when the
committed pathname or query changes, it tells the runtime, which then rebuilds
its binding cache and reapplies the last accepted editor document locally; the
editor does not have to answer another `ready` for the unsaved state to survive
the navigation. The page the runtime started on, React StrictMode's repeated
mount and a cancelled transition dispatch nothing.

The component brings its own Suspense boundary, because `useSearchParams()`
suspends a prerendered route. `payload-live-preview/nextjs/client` is the one
entry that imports `next`, and the package does not declare it as a peer:
Next.js resolves `next` for every module it bundles to the app's own
installation, with Turbopack and with webpack. The import therefore reaches the
app's Next.js also in a pnpm workspace where Node would find another copy from
the package; the `next-pnpm-workspace` job builds that on every push on
Next.js 15.5 and 16 ([testing](testing.md#nextjs-without-a-next-peer)). A
project that only wants the refresh can still render `LivePreviewRouteRefresh`
from `payload-live-preview/react` with `refresh={useRouter().refresh}`.

Before 2.4 this guide had the project copy a 20-line client component for the
same job. It keeps working; replace it with the import above.

When neither is there, no route is refreshed, whichever option asked for a
route strategy: `routeStrategy: true`, `'after-save'` and a fragment endpoint
go through the lent refresh as well, and LP0808 names what to render (ADR 0007,
row 47). Until 3.0 they fetched the route and morphed it into the page. That
morph takes away every element under `<body>` the fetched HTML does not have:
measured on Next.js 16 against a real admin, `<next-route-announcer>`, the
router's own element, was one of them.

### Rich text React renders itself

The runtime writes rich text by replacing the bound element's children. When
React rendered those children as elements of its own (Payload's `RichText`
from `@payloadcms/richtext-lexical/react`, for one), it still holds the nodes
the runtime took out. A route refresh that brings a saved value of another
shape then has React remove nodes that are no longer in the element: the frame
throws `Failed to execute 'removeChild' on 'Node'`, and the refresh does not
appear. Key the bound element by the saved value, so React replaces the element
instead of reconciling its children:

```tsx
/** FNV-1a over the serialized value: it changes exactly when the saved value does. */
function fingerprint(value: unknown): string {
  const text = JSON.stringify(value) ?? '';
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

// in the server component that renders the field
<div key={fingerprint(page.body)} {...bindings.bind('body', { richtext: true })}>
  <RichText data={page.body} disableContainer />
</div>;
```

The example renders such a field at `/route-commit`, and
`tests/e2e/specs/nextjs-live-preview.spec.ts` changes its saved value between
App Router refreshes. Without the key, Chromium, Firefox and WebKit each logged
the `removeChild` error and the first refresh never landed; with it, both
refreshes land in all three.

### A list React renders itself

A bound array whose items React renders is the same case. When the editor
adds, removes or moves an item, the runtime rebuilds the list's children from
its `arrayTemplate`, and React still holds the items it rendered. A route
refresh that brings a saved list of another length then has React remove an
item that is no longer there: the frame throws the same `removeChild` error and
Next.js shows its error page in place of the preview. Key the list by the saved
value as well, and name the array type: an `arrayTemplate` alone does not pick
the array renderer for a `<ul>`.

```tsx
<ul
  key={fingerprint(page.highlights)}
  {...bindings.bind('highlights', { type: 'array', arrayTemplate: '<li><h3>{{title}}</h3></li>' })}
>
  {page.highlights?.map((row) => (
    <li key={row.id}>
      <h3>{row.title}</h3>
    </li>
  ))}
</ul>
```

Such a refresh comes without an edit to an unbound field too: a page with a
field it shows nowhere is rendered once more by the first save after it loaded,
because the runtime cannot tell which save the page was rendered from. The
example's `/route-commit` page renders its tags this way, and
`tests/e2e/specs/nextjs-live-preview.spec.ts` takes a tag out before a refresh
that changes the saved list. Without the key, Chromium logged the `removeChild`
error and the page was gone after the refresh; with it, the list showed the
saved tags and took the next edit.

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

### Payload in the same Next.js app

When the Payload admin runs inside this Next.js app, the admin and the site
share one origin, which changes two things.

The URLs can be paths. `baseUrl: ''` makes the plugin's callback return
`/blog/…?preview=true` with no origin, and the Payload 3.92.0 admin resolves a
relative Live Preview URL against its own origin (`formatAbsoluteURL()` in
`@payloadcms/ui`). That is read from Payload's code; no test in this repository
runs it. `allowedOrigins` and `serverURL` are then the app's own origin.

The session can be checked in the process. The `payload-session` strategy asks
Payload's `/me` route over HTTP, which a server in a container may not reach
under the public origin. A `verifier` can ask the Local API instead:

```ts
// lib/authorize-preview.ts — server code
import config from '@payload-config';
import { getPayload } from 'payload';
import {
  authorizePreviewRequest,
  type PreviewAuthorizationRequest,
} from 'payload-live-preview/server';

export const authorizePreview = (request: PreviewAuthorizationRequest) =>
  authorizePreviewRequest(request, {
    type: 'verifier',
    verify: async ({ headers }) => {
      const cookie = headers.get('cookie');
      if (cookie === null) return null;
      const payload = await getPayload({ config });
      const { user } = await payload.auth({ headers: new Headers({ cookie }) });
      // `auth()` answers for every auth collection: a signed-in customer is not an editor.
      if (user === null || user.collection !== 'users') return null;
      return { subject: String(user.id) };
    },
  });
```

`payload.auth()` returns a user of any auth collection, with its slug in
`user.collection` (Payload 3.94.2, `auth/strategies/jwt.js`), so the check
keeps the preview to the admin's collection; add a role check when not every
user there may see drafts. The verifier returns no `payloadHeaders`, so a
draft read through `definePreview()` carries no credential. A page in the same
app that reads the draft through the Local API passes the user and
`overrideAccess: false`, as in
`payload.find({ collection, draft: true, user, overrideAccess: false })`:
the Local API's default is `overrideAccess: true`, which skips the
collection's access control and shows the draft to whoever the verifier
admitted.

## Example

[`examples/nextjs-payload`](../examples/nextjs-payload) on Next.js 16 — the
`(inline)` root layout awaiting `LivePreviewScript` with `inject: 'always'` and a
signed-token `authorizePreview`, so an anonymous request to any of its pages
carries no runtime at all; the `(asset)` root layout with
`livePreviewScriptProps()` and `delivery: 'asset'`, for the comparison; and
`/hybrid` with its route handler at `app/(inline)/payload/fragment/route.ts`: a section
the server renders only when the field is set, a value derived from another, and
the same bindings as the fallback when the render fails. Run in Chromium,
Firefox and WebKit.

## When something does not update

`__livePreview.inspect()` in the preview iframe's console names the cause in most cases; the readings, `pll doctor` and every diagnostic code are in [troubleshooting.md](troubleshooting.md). The doctor's preview request carries `?preview=true`; behind `authorizePreview` it needs an editor's credentials: a Payload session as `--header "Cookie: payload-token=$PAYLOAD_TOKEN"`, a signed token in the URL as `?previewToken=$PREVIEW_TOKEN` (the visitor request drops it), or `--header "x-preview-token: $PREVIEW_TOKEN"` only where the strategy sets `transport: { kind: 'header' }`. Headers go with the preview request only and their values are never printed; a token in the URL is printed as `previewToken=…`. Keep the credential in an environment variable and run the doctor as `node_modules/.bin/pll`, not through `npx`, which prints the whole command line ([troubleshooting.md](troubleshooting.md#auditing-a-deployment-pll-doctor)).
