# payload-live-preview

## 3.1.2

### Patch Changes

- e9dc17c: The README that npm shows is the current one: a new two-minute film of the package in the Payload 3.97 admin, a new picture, the logo, and the versions of Payload and of the frameworks the package is tested with now. The code is that of 3.1.1.

## 3.1.1

### Patch Changes

- 9f49d9b: The Nuxt fragment endpoint accepts the request a `nuxt/server` route hands it, and the package runs on the Nuxt 5 alpha. A route written with `nuxt/server` (Nuxt 4.6 and newer) finds its web request on `event.req`. Passed to the endpoint of `createFragmentEndpoint()`, that request failed with `Cannot read private member #state from an object whose class did not declare it`: the endpoint answered 500, and the runtime patched the boundary instead of showing the server's render. The endpoint now builds its own request from the URL, the method and the headers of the one it is given. On Nuxt 5.0.0-alpha.0, where Vite builds the server, every fragment failed too: the Vue plugin from `fragmentComponentPlugins()` compiled components that Nuxt's own plugin had already compiled. It now stands aside there. Nuxt 5 is a pre-release and not supported yet; `docs/nuxt.md` lists what a project changes for it.

## 3.1.0

### Minor Changes

- 2474919: `pll init` writes the README's quick start into a site's project. It reads the framework off `package.json` (`--framework` names it), writes each file of that framework's guide the project lacks, and prints the block of every file the project already has (also under another module extension or as a folder's index, such as `astro.config.ts` for `astro.config.mjs`), of a file that imports a package `package.json` does not name or depends on a file or an environment name the project does not have in place, of a file whose folder links out of the project, and of the example page instead of writing them. It ends with the config plugin block for Payload, its site origin set to the framework's development server, and the environment variables the files read. `--dry-run` writes nothing. The files come from the README the package ships, the same blocks the quick start replay builds and runs.

### Patch Changes

- 9b85627: Between an Astro view transition's swap and its page load, a save in the admin no longer starts route work the page that was left had asked for. With `routeStrategy: 'after-save'` or `true`, the render a save owed to an edit made on that page, including the one more render 3.0.2 arms for an edit made while Payload saved, ran against the next page before the runtime had read it, and so did a render the route strategy's one-second window held back, while a render already in flight went on. A first message still waiting for its related documents when the swap came could, once they arrived, start the render a save before it had asked for. The swap now drops that work, aborts that render and stops that message; the page load reads the new page and replays the current state as before.
- 7fd2b8f: A nested array stays in view when a custom element around its slot changes its classes. Since 3.0.1 the siblings of an array item pair by what they have in common, and two custom elements of an item whose classes changed from `a b` to `c a` paired the first live one with the second rendered one: a custom element is kept whole, so the one that held the nested slot was removed and the slot's items went into markup that was dropped. In an item, each nested slot is now named by its key and its place among the slots of that key, and each element around slots by its own key and the slots it holds; such an element pairs only with the rendered one of the same name, so the slot an update keeps is the one it fills, and copies of one list side by side, as a page that writes a list for a wide and a narrow screen has, are no longer reported as a duplicate key. A copy that carries a key of its own, or lies inside an element with one, is named with those keys and its place among the copies under them, so it keeps its rows where the template reverses those copies or elements, and an empty `data-payload-key` counts as none in these names, as the morph reads it, and a custom element without a key around such a copy pairs with the one around the same copy, where the template drops or adds a copy beside it.

  Where the page's markup had a slot in another element than the template does, or an element of the page held a slot the template no longer has, a custom element around it was kept whole and the items an update added went into markup that was dropped, before 3.0.1 as well; the rendered element now replaces it. The same holds for an item that is itself a custom element and whose template now puts another list in it, and a slot is never taken for an element of its tag that the template puts around it. An Astro island in an array item that an update removes or replaces now receives `astro:unmount`, as one a fragment morph removes does, so its framework releases its root; an island of a list the page holds out of the document receives none. A nested array whose template attribute is empty shows the static content the item renders for it, and a nested array inside a custom element that an update keeps, or one that is itself a custom element, takes the template its rows now come from, so the next update does not render them again, while what else it carries stays as the page has it, where the custom element around it is replaced as well; both before 3.0.1 as well. A nested array on a custom element whose own key changed goes with its rows into the rendered element, before 3.0.1 as well, as the morph replaces an element whose key changed.

## 3.0.2

### Patch Changes

- 125f61c: With `routeStrategy: 'after-save'` or `true`, an edit that reached the admin's form while Payload was saving now reaches the preview. Payload saves what the form holds when the save starts, and saves again for what came in meanwhile, which happens most often at the end of a sentence typed into a rich-text field. The route rendered the first save, and the second save rendered nothing, so the preview kept the older text until the next edit. The save after a save with an unbound edit before it now renders the route once more. A render that a save asks for and that the route strategy's one-second window holds back now also runs when the window closes, even where a newer revision came in the meantime, and runs for that revision unless a later render of the route replaced it. Before, it waited for a save that had already been reported.
- 125f61c: An array item that is removed no longer moves the items after it. The applier that commits an array update placed the items in their new order first and removed what was left over afterwards, so every item after a removed one was taken out of the page and put back: a frame inside it loaded again, an animation started over and a custom element ran its callbacks. An item without a value in the new array is now removed first, and the items after it stay where they are. Items that change their order are still moved.

## 3.0.1

### Patch Changes

- 9619906: An element that comes or goes costs the elements after it nothing. A fragment render and the page refresh after a save edit the open page toward the one the server rendered, and they paired siblings without a key by position. When a conditional element went away, the next one met the wrong partner: of another tag it was replaced, with every sibling after it; of the same tag it was rewritten into its neighbour. A text typed into a search field was lost, and so was what a script had put into a `data-payload-owned` container, unless each sibling had a `data-payload-key`. Siblings without a key now pair in order: first those that still have the rendered one's tag, `id`, classes and attribute names, then those of the same tag, and where that leaves a choice, as in a list, the one whose attribute values and text are the same. A key is still what tells items apart that look the same, or that are reordered or replaced in one save ([ADR 0008 §11](https://github.com/relative23/payload-live-preview/blob/main/docs/architecture/0008-keyed-morph-ownership.md#11-siblings-without-a-key-pair-in-order-2026-12-14)).

  A retained element also keeps its place in the tree when one before it is removed, keyed items included. Until now the ones after it were moved, which reloads a frame, restarts an animation and runs a custom element's callbacks.

  An array item keeps the items of a nested array where the element around its slot is replaced, and hands them to the new slot where the slot itself is replaced, because its tag changed in the template or only one side opts in with `data-payload-morph`. There the list stayed empty.

## 3.0.0

### Major Changes

- 49b157b: An authorized preview context is the object `authorizePreviewRequest()` made, and nothing else passes for one (ADR 0007, row 44). Its mark was a registry symbol, because every entry carried its own copy of the module: a frozen copy of a context kept the symbol and passed, and so did an object built by hand with it. With one module graph the module keeps the contexts it made.

  - `isAuthorizedPreviewContext()` refuses a copy, frozen or not, a JSON round trip and a hand-built object.
  - `AUTHORIZED_PREVIEW_BRAND_KEY` is gone from the root, `/core` and `/server`. The context has no key of that name.
  - Two copies of the package in one process do not accept each other's contexts: install one version, and bundle the package the same way wherever a context travels.

- 9a464a0: A hook session listens to the admin that spoke first (ADR 0007, row 39). `useLivePreviewDocument()` in React and Vue and `createDocumentSession()` lock onto the origin of the first update they accept for their document, and refuse an update from any other origin on `allowedOrigins` until the last subscriber leaves. The inline runtime and `LivePreviewClient` have always done this; a hook took updates from every allowed origin for as long as it listened, so with two admins on the list the second could write into a preview the first had opened.

  - With one allowed origin nothing changes.
  - An update the session leaves alone, for another document or locale, decides nothing.
  - There is no option. A page that two admins drive in turn is opened from the one that edits.

- c840fd2: A hook names the document it previews (ADR 0007, rows 26 and 31).

  - `document` is required on `useLivePreviewDocument()` (`/react`, `/vue`) and `createDocumentSession()` (`/client`): `{ collection, id }` or `{ global }`, with an optional `locale`. A hook merges only the updates for that document. One without `document` does not start and says what to name.
  - `document: 'any'` follows whichever document an allowed admin sends, which every hook did in 2.x. It is for a page that renders whatever the admin edits, a create screen for one.
  - A hook with a `locale` leaves alone an update that names no locale, as `requireLocale: true` did since 2.4. `requireLocale: true` is still taken and `requireLocale: false` is refused; where the admin sends updates without a locale, leave `locale` out of `document`.
  - The development notices for a hook without `document` and for a merged update without a locale are gone.

- c05766e: A merge request has a deadline of 10 000 ms by default: `mergeTimeoutMs` in the adapters, `generateInlineScript()` and the client, `timeoutMs` on `useLivePreviewDocument()` and `createDocumentSession()` (ADR 0007, row 27). When it passes, the request is aborted and a later answer is not read; the runtime renders the raw values and reports the shortfall, a hook reports `unavailable` and keeps the last good document. In 2.x a merge had no deadline unless one was set, so a Payload API that stalled showed up as an update that never arrived. `0` keeps that. A CMS that answers more slowly than ten seconds needs a higher value; the default is about seven times the slowest request of the measurement in ADR 0026. The two development notices that announced the default are gone.
- 0513c6f: `RouteRefresh`, the function given to `registerRouteRefresh()`, returns a promise that settles once the host has committed the fresh render (ADR 0007, row 23; ADR 0028). A host that renders synchronously returns `Promise.resolve()`. A function that returns no promise is no longer taken as already committed: its refresh counts as failed, the revision is written onto the markup that stands, `inspect().revisions.display` names the route as a shortfall, and `LP0810` says so once under `debug`. `<LivePreviewNavigation />` (Next.js), `livePreviewNavigation()` (SvelteKit), the Nuxt module's client plugin and `<LivePreviewRouteRefresh />` return the promise already.
- 8348b27: An adapter takes an `http:` admin origin only where `NODE_ENV` is `development` or `test` (ADR 0007, row 50). Through 2.x and the 3.0 candidates the rule was "not `production`", and an unset `NODE_ENV` is not `production`: a server started without it, such as `node build` from SvelteKit's Node adapter or Astro's standalone entry, accepted `allowedOrigins: ['http://…']` and warned once. Such a server is a production server more often than not, so it now refuses to start, and the error names the origin and the value it read:

  ```
  payload-live-preview: `allowedOrigins` takes https origins; got "http://admin.local". Name the https origin of the admin. An http origin passes only where `NODE_ENV` is `development` or `test`, and it is not set here.
  ```

  `astro dev`, `next dev` and `vite dev` set `NODE_ENV` to `development` themselves, so a development server is not affected. A built server that is run locally against an `http:` admin needs `NODE_ENV=development` or `NODE_ENV=test`; every other server names the admin's `https:` origin. Any other value, `staging` for one, counts like `production`. The warning `strict-http-without-node-env` is gone with the case it reported.

- 6796be3: The Astro peer range is `>=7.2.8 <8.0.0` (ADR 0007, row 35; it was `>=4.0.0 <8.0.0`). Astro releases only its current major, and Astro 4 to 6 carry a critical advisory that is patched only in 7.2.8 (GHSA-26w7-cxv4-gfx2), which is also why the range begins at 7.2.8 and not at 7.0.0. The adapter's code is unchanged. A project on Astro 4 to 6 updates Astro or stays on 2.x; the next Astro major enters the range in a minor.
- 2aab8eb: `subfieldCoverage` defaults to `'declared'` (ADR 0007, row 17; ADR 0022). Inside a group the page binds only in part, each changed path needs a binding of its own, a binding above it or a `data-payload-covers` declaration. An uncovered one is an unbound change: `LP0203` and `inspect().fidelity.fields` name it, and `onUnfaithfulPatch` decides whether a server draws it. In 2.x one bound path covered the whole group, so an edit beside it changed nothing on the page and nothing said so.

  - Declare what a page leaves out on purpose: `data-payload-covers="hero.description"`. The `id` of an array row or of a related document counts as a path as well, so a page that binds `author.name` hears about `author.id` when the relationship switches; `data-payload-covers="author"` on the element that shows the author accounts for it.
  - `subfieldCoverage: 'descendant'` keeps the 2.x rule.
  - A path a route marker names (`data-payload-depends="layout.1.note"`) now changes only when the value at that path does, not with every edit of its field.
  - `LP0204`, the development notice that announced this, is gone.

- 27789e9: `payload-live-preview/doctor` and `payload-live-preview/migrate` are no longer importable (ADR 0007, row 42). They exposed the `pll` binary's own modules as libraries (`runDoctor()`, `analyzeProbe()`, `migrateSource()`). The binary stays as it is: `pll doctor <url> --json` prints the findings for a script to read, and `pll migrate <path>` runs the codemods. `pll doctor --v3` names a call from either entry.
- 914e775: No response changes on preview intent alone any more (ADR 0007, rows 21 and 36). `strict: false` and `defaults: 'v1'`, the two ways 2.x left open for a staged migration, are removed.

  - An adapter that decides per request (`createLivePreviewMiddleware()`, `livePreviewHandle()`, `defineLivePreviewServerHandler()`, `livePreviewNitroPlugin()`, `LivePreviewScript`) needs `authorizePreview`, a non-empty `allowedOrigins` (`https:` in production) and no `'referer'` among the `previewSignals`. Without them it refuses to start, in development too.
  - `strict: false` is refused at startup by the adapters and by the Astro integration in every mode. `strict: true` is still taken.
  - `defaults: 'v1'` is refused at startup by the adapters, `generateInlineScript()`, `generateLoaderScript()` and `LivePreviewClient`. `defaults: 'v2'` is still taken. `npx pll migrate ./src --only expand-defaults-v1 --write` writes the rows the profile stood for into the options: the four runtime rows and the preview signals without `'referer'`. It does not write `strict: false`; a site that ran on the profile adds a hook (`docs/authorization.md`).
  - `serverURL` needs an explicit `mergeDepth` everywhere; the profile's exemption went with it.
  - Astro's `mode: 'middleware'` refuses to start without `authorizePreviewModule`.
  - Types: `DefaultsProfile` is `'v2'`, `strict` is `true`.

- cbd0164: Node 24 or newer is required: `engines.node` is `>=24.0.0` (ADR 0007, row 28). Node 20 reached its end of life on 2026-04-30, Node 22 follows on 2027-04-30, and Payload 4 asks for Node 24 itself. Nothing else changes with this row: move the build and the server to Node 24 or newer, which 2.x already runs on. A project that stays on Node 20 or 22 stays on 2.x.
- 52b2d3f: Nuxt 3 is no longer tested (ADR 0007, row 45). It reached its end of life on 31 July 2026, and 2.x kept it working with an example of its own. That example is gone: the one Nuxt example runs Nuxt 4 in the `app/` layout, on its development server against the mock admin and from the real admin, and as a production build.

  The module's code did not change with that. A Nuxt 3 project keeps the code it has, without a job that proves it; Nuxt's own upgrade guide moves it to 4.

- e4973bd: `payload-live-preview/client` is the one browser entry (ADR 0007, row 46). `payload-live-preview/core`, `payload-live-preview/plugins` and `payload-live-preview/structural` are gone, and `/client` exports what they exported for a browser: the client, `createDocumentSession()`, `PluginManager` and the built-in plugins, the protocol and origin helpers, the sanitizer, and the keyed morph (`morphElement()`, `isMorphBoundary()`, `retainIslandBoundary()`).

  - The root exports every name of `/client` and, beside it, the script generator and the server helpers. It gains the six names only the focused entries had: `createDocumentSession`, `PluginManager`, `createUnboundFieldsOverlayPlugin`, `morphElement`, `isMorphBoundary` and `retainIslandBoundary`.
  - `npx pll migrate ./src --write` rewrites the imports (`move-core-entry`, `move-plugins-entry`, `move-structural-entry`). `/core` also exported `bind()`, `bindByPath()`, `createPreviewBindings()`, `buildFrameAncestors()`, `generateCspNonce()` and `isAuthorizedPreviewContext()`; a place that takes only those goes to the root, and one that mixes them with browser names, or takes the module in a way that names none (`export *`, a module handed on as a value), is reported and left for you.
  - Four types of `/structural` described functions that 3.0 no longer exports and are gone: `ArrayPatch`, `DependencyMap`, `StructuralApplyOptions` and `StructuralStore`.
  - A bundler gives the same bytes for a name from the root or from `/client`. A page that loads an entry without a bundler loads it whole: `/client` is 196 kB in 38 files and the root 401 kB in 49, since the root holds the script generator with the runtime as text.
  - Every module that defines a public name is a file of its own in the build. A bundler that takes a file whole, as webpack and Turbopack do, ships the feature a project imports and not its neighbours: a Next.js 16 app pays 2.8 kB gzip for `PluginManager` and 0.9 kB for one built-in plugin.

- 34b3b76: The package is one module graph, ESM alone (ADR 0007, row 43). Until 3.0 every entry was a bundle of its own, ten of them built as ESM and as CommonJS, so each class and each registry existed once per entry. A module two entries share is built once now, as a chunk both import.

  - A Lexical node or block renderer registered through one entry is the one every other entry renders with.
  - There is no CommonJS build and no `.cjs` file. The entries that had a CommonJS build, and `/nextjs`, answer `require()` with the same ES module `import` gets, which Node 24 loads through `require` too, so a CommonJS `next.config.js` keeps working.
  - The JavaScript in the archive goes from 2 751 547 bytes to 541 124. What a bundler keeps for one imported name is level with 2.x. An entry loaded unbundled reads more than its single file was: 3 to 5 % for the adapters, 6 % for the root, about 22 % for the hooks.
  - Import an entry by its name. The files under `dist/` that the entries share change their names with every release.
  - A page that loads an entry in the browser without a bundler serves the package's `dist/` folder, not one copied file: an entry imports the chunks beside it.

- 2d7c2b6: The lean runtime is removed: `LEAN_RUNTIME`, the entry `payload-live-preview/lean`, the `runtime` option of the adapters, the Astro integration and `generateInlineScript()`, the type `RuntimeArtifact` and the diagnostic `LP0104` (ADR 0007, row 37). Delete the import and the option; the build fails on the import until then, and `pll doctor --v3` names the option.

  The package has one runtime. To keep it off a visitor's page, deliver it as an asset: `delivery: 'asset'` in the Next.js, SvelteKit and Nuxt adapters, and `mode: 'loader'` in Astro, which is the default. The page then carries a bootstrap of a few hundred bytes, and only a preview fetches the runtime.

- aa28f77: Payload 2 is no longer supported (ADR 0007, rows 25 and 30): the `payload` peer range holds no Payload 2 (it begins at 3.90.0, row 48), and a site on Payload 2 stays on the 2.x line of this package. An admin that sends `fieldSchemaJSON`, which only Payload 2 does, is refused: from the first such message on nothing of it is applied, the runtime reports `LP0504` once in every build, and a hook reports `unavailable` with the reason. A merge goes through the server's method-override `POST` alone: no schema decides a field type and no collection read is started. Removed with the schema: the types `PayloadFieldSchema`, `PayloadBlockSchema` and `PayloadFieldCondition`, `fieldSchemaJSON` on `PayloadLivePreviewMessage`, `schema` on `RenderContext` and on `PayloadLivePreviewData`, the option labels of the `select` renderer, and `fieldTyping` and `populatesRelationships` on `ProtocolProfile`. `buildLivePreviewUrl()` and the config plugin read `collectionConfig` and `globalConfig`, no longer `documentInfo`. On Payload 3 or 4 nothing changes unless a custom renderer read `context.schema`, or a sender of your own added the schema: leave the field out and set `data-payload-type` on those bindings.
- 7a77831: The `payload` peer range begins at 3.90.0: `>=3.90.0 <4.0.0 || ^4.0.0-0` (ADR 0007, row 48). Every Payload 3 release before 3.90.0 carries critical advisories that are patched only there (GHSA-66wr-7vmr-p5jq, GHSA-f7hx-52q9-hcrf), so those releases are no longer claimed as supported, as with Astro before 7.2.8. Update Payload inside its major to 3.90.0 or newer; beside an older Payload npm answers `ERESOLVE`. A project that stays on an older Payload 3 stays on the 2.x line of this package.
- b0f8fbf: Two defaults change (ADR 0007, rows 22 and 33).

  - The Astro integration without `mode` delivers through `'loader'`: every page carries a bootstrap of a few hundred bytes, and the runtime is a content-hashed, SRI-verified asset at `/_payload-live-preview/runtime.<hash>.js` that only a preview fetches. `mode: 'inline'` keeps the 2.x delivery, the whole runtime in every page. Under a Content-Security-Policy the bootstrap's hash differs from the inline runtime's, and `script-src` has to allow the same-origin asset.
  - `new OriginDetector()` trusts the origin of `document.referrer` only with `enableReferrerDetection: true`. The runtime, `LivePreviewClient` and the hooks already passed the option, so this reaches only a detector you build yourself.
  - The two development notices that announced these defaults are gone.

- 1e2644a: `lexicalToHtml()` and Astro's `<RichText>` throw `SanitizerEnvironmentError` where they have no document to sanitise with, instead of returning the markup unsanitised with a warning (ADR 0007, row 18; ADR 0025). Pass a `document` per call on a server (`lexicalToHtml(content, { document })`, `<RichText document={…} />`, from linkedom or jsdom). `requireDocument: false` keeps the 2.x behaviour, and `sanitize: false` still says that the caller sanitises itself. In a browser nothing changes.
- f94234d: Three switches are named by what they turn on: `disableVisibilityGate` is `enableVisibilityGate` (default `true`), `disableReferrerDetection` is `enableReferrerDetection` (default `false`) and `disableLocalhostMatching` is `enableLocalhostMatching` (default `true`), each with the value turned round (ADR 0007, row 38). `npx pll migrate ./src --write` rewrites a literal `true` or `false` and lists any other value for a human, because a value that may be `undefined` meant the default under the old name. An adapter, `generateInlineScript()` or a client given an old name refuses to start and names the new one. Behaviour does not change: the defaults are the same ones under the new names, and `useLivePreviewDocument()` and `OriginDetector` already spelled the two origin switches this way. `pll doctor` reads a page that 2.x served as before.
- 60b65d1: The names 2.x kept as deprecated aliases are removed (ADR 0007, rows 1, 13, 16, 19, 20, 24 and 32). `pll migrate` rewrites the ones a codemod can reach, and `pll doctor --v3` lists the places.

  - `isPreviewRequest()` is gone from the root and from `payload-live-preview/astro`: call `hasPreviewIntent()`, which takes the same arguments.
  - `hasPreviewIntent(request, { adminOrigins })` no longer reads `adminOrigins`: name the option `allowedOrigins`.
  - `setSanitizerDocument()` is gone, and the process-wide document with it: a server call names its document, `sanitizeHtml(html, { document })`, `lexicalToHtml(content, { document })`, `<RichText document={…} />`.
  - `onUnboundChange` is gone from the adapters, the generator and the runtime: name it `onUnfaithfulPatch`, where `'route'` is `'escalate'`. An adapter or the generator that is still given it refuses to start.
  - A `signed-token` replay store needs `consume(id, expiresAt)`. The `isUsed`/`markUsed` shape and the type `PreviewTokenReplayChecks` are gone, and a store without `consume` is a `PreviewConfigurationError` at the first request.
  - `LivePreviewAstroOptions` has no `authorizePreview` and no `shouldInject`; the integration refused both at startup since 2.1. `createLivePreviewMiddleware()` takes `PreviewAdapterOptions`, which has them.
  - `livePreviewScriptProps()` builds the bootstrap of `delivery: 'asset'` only and throws without it. For an inline script a layout awaits `LivePreviewScript({ request, ...options })`, which renders nothing for a request it does not authorize.

- 75a84ea: No entry exports a name marked `@internal` at run time any more (ADR 0007, row 15, announced since 2.1). The API reports of 2.5 listed 82 of them: protocol and reconciliation constants, the fragment wire parsers, the codegen's inner steps, the adapters' keys for a request's locals.

  - `VERSION`, `generateCspNonce()` and `isLexicalContent()` were among them, each in two entries, and are public now under the same names.
  - The other 76 are gone from the entries. An import of one fails, and so does the type check.
  - An entry is smaller for it where it loaded code only those exports needed: `/structural`, which row 46 has since folded into `/client`, went from 26.5 kB to 5.8 kB with its chunks.

- 27789e9: `payload-live-preview/payload` merged into `payload-live-preview/plugin` (ADR 0007, row 41). `buildLivePreviewUrl()` and its types are exported from `/plugin` under the same names, and `/payload` is gone from the exports map: the package had `/payload`, `/plugin` and `/plugins` for three different things.

  `npx pll migrate ./src --write` rewrites the specifier (`move-payload-entry`) in `import`, `export … from`, `import()` and `require()`.

- 3c8108d: The Next.js, SvelteKit and Nuxt adapters hand the route to the router by default (ADR 0007, row 40). `onUnfaithfulPatch: 'escalate'` has been the default since 2.0 and did nothing on a page without a strategy. Where neither `routeStrategy` nor `fragments` is set, these adapters now carry the route strategy as `routeStrategy: 'router'`, a new value: after Payload reports a save, a change no patch can show refreshes the route through the route refresh the page lent, and through nothing else.

  - Render `<LivePreviewNavigation />` from `payload-live-preview/nextjs/client` in Next.js, or call `livePreviewNavigation()` from `payload-live-preview/sveltekit/client`; the Nuxt module lends the refresh itself. A page that lent none is left as it is, and `LP0808` names what to render.
  - `'router'` never fetches the route and morphs it in. Measured against a real admin, that morph removed Next.js's `<next-route-announcer>` from a page that lent no refresh. On a page a framework hydrates, `true` and `'after-save'` do not fetch and morph either (row 47): they decide when the route is refreshed.
  - `routeStrategy: false` keeps no route strategy. A fragment endpoint carries one already and keeps its timing.
  - The bootstrap `livePreviewScriptProps()` builds goes to every visitor and stays as small as it was; the Astro integration and `generateInlineScript()` keep no default.
  - The cost is the route prelude on a preview page an editor loads: about 8.6 kB raw, 2.6 kB gzip.
  - `pll doctor --v3` names a page that sets neither option.

- f20d9a9: On a page a framework hydrates, no route strategy fetches the route and morphs it in any more (ADR 0007, row 47). `routeStrategy: true`, `'after-save'` and the route a fragment endpoint brings refresh through the route refresh the page lent, as the default `'router'` does: `LivePreviewNavigation` in Next.js, `livePreviewNavigation()` in SvelteKit, the module in Nuxt. A page that lent none is left as it is, and LP0808 names what to render.

  - It applies where the page has a hydration owner: `hydration: 'react'`, `'vue'` or `'sveltekit'`, which the three adapters set. Astro, plain HTML and `hydration: 'manual'` keep the fetch and morph.
  - `true` and `'after-save'` still decide when the route is refreshed.
  - Why: the morph writes into DOM the framework's reconciler owns, and it takes away every element under `<body>` the fetched HTML does not have. On Next.js 16 that removed `<next-route-announcer>`, the router's own element.
  - `pll doctor --v3` names a script-writing call of the three adapters that sets one of the two values.

- 76c71be: The `payload-session` strategy sends an `Origin` with the cookie from the first request: `origin` where the strategy names one, the origin of `serverURL` otherwise (ADR 0007, row 49). 2.x asked `/me` with the cookie alone first, added the origin in one retry and remembered per endpoint that it was needed. Only Payload 3.79.0 and older take a server's cookie alone when a `csrf` list is set, and those releases are no longer supported (row 48), so the check is one request now and nothing is remembered between requests. `context.payloadHeaders` always holds the cookie and the origin. Where Payload's `csrf` list does not hold the origin of the `serverURL` given to the strategy, for example when the site reaches Payload on an internal address, set `origin` to an origin the list holds.

### Minor Changes

- 8348b27: The archive carries a software bill of materials, and the security policy says how long 3.x is supported.

  - `dist/sbom.cdx.json`, CycloneDX 1.6 in JSON, is built with every release. The archive holds this package alone: it installs no dependency and bundles no third-party code. The bill names what a project brings, the optional peers with the range each is taken in and the framework packages an adapter is loaded by (`next`, `nuxt`, `h3`). A source that imports a package the bill does not name fails the checks, and the package gate reads the same off the built files.
  - `SECURITY.md`: 3.x receives security fixes until at least the end of January 2032, as patch releases, free of charge. It says how a report is handled, from the acknowledgement within seven days to the advisory that is published with the fix.
  - `docs/regulation.md` answers what the European Cyber Resilience Act (Regulation (EU) 2024/2847) asks of a product with digital elements, point by point: the information for the user (Annex II), the product's properties and the handling of vulnerabilities (Annex I). It says where the package stands as free and open-source software that is not monetised, and what the product liability directive, data protection and the accessibility directive mean for a site that uses it.

- c8c417b: `pll doctor --updates` asks the npm registry which versions the package has under its dist-tags and says whether the installed one is behind, with the command that installs the newer one and a pointer to the upgrade guide for a new major. It exits `4` when the installed version is behind; a pre-release ahead of an installed release is named and does not count. `--registry <url>` names a mirror. The request names the package and nothing of the project, and only this command makes it: no build, server or page of the package looks for updates.
- 1ac6ede: The package ships `llms.txt` beside the README: the setup in short. It gives the order of a setup per framework, the entries, the commands that verify a deployment (`pll doctor`) and that upgrade from 2.x (`pll doctor --v3`, `pll migrate`) with their exit codes, and what 3.0 no longer does. The documentation contract reads it as it reads the guides, so an entry, an option or a diagnostic code it names is one the source defines.

### Patch Changes

- bed7aa7: An adapter that is handed a context of another copy of the package says so. A context counts only in the copy that verified it (ADR 0006), so where the `authorizePreview` hook reaches `authorizePreviewRequest()` through a second copy, the request is refused as `'invalid'`, the outcome of a credential that failed, and until now nothing told the two apart. In development the adapter now warns once per process that the context is another copy's and that `authorizePreviewRequest()` belongs in a module the app bundles itself. The refusal is unchanged, and so is what authorizes.

  Nuxt's dev server is where this was found: it bundles the package and loads a workspace package beside the bundle, so an `authorizePreviewModule` that takes the call through such a package got its context from a second copy. `docs/authorization.md` has the two ways out.

- a9eac96: An edit that changes a bound field together with one no element shows is patched at once where the route waits for the save. With `routeStrategy: 'after-save'`, and with `'router'`, which the Next.js, SvelteKit and Nuxt adapters set since 3.0, such an update handed itself to the route and stopped there: the held route rendered nothing, so the bound field kept its old text until the next message. A moved row is such an edit, because the `id` of its rows changes with their fields, and so is a field a hook fills beside the one being typed. Payload usually posts the document a second time once its own server has answered, which hid the gap; where that message was late or missing, the preview stayed behind until the next edit. The bound fields are now written from the first message and the route still renders once after the save. The same holds for elements that stream in after a navigation when one of them asks for the route.
- cd90911: A message does less work per binding on a page of nested content. An edit inside a group such as `layout` makes the runtime read every binding below it: the value along the binding's path, the rows on that path, and the identity that says whether the write would repeat the last one. The first two split the path into its segments again on every message, and the identity serialised the binding's format and locale each time. The segments of a path are now kept from one message to the next (for up to 20,000 paths), and the text of a format and locale is kept for the last pair, which most bindings of a message share. No answer changes.

  With it: the set of paths above the bound names, which 3.0.0-rc.9 built together with the page's coverage, is built when a message first asks what lies below a path. A page that binds every field it shows whole never asks.

  Measured in jsdom with one changed field per message, from the post to `afterUpdate` (`tests/benchmarks/one-message.bench.ts`), three runs each: a document of six blocks with 312 bindings 0.54 to 0.55 ms before and 0.40 to 0.43 ms now, one of 100 blocks with 5,012 bindings 7.6 to 8.1 ms and 5.7 to 6.3 ms; a flat document of 5,000 bound fields is unchanged. The default inline script grows by 186 bytes (97 in gzip). `docs/benchmarks.md` has the figures beside those of 2.5.1.

- e4e6f0e: A message costs less on a page of nested content. Under `subfieldCoverage: 'declared'`, the default since 3.0, the runtime looks into a group the page binds in part on every message, to tell an edit the page shows from one it does not. That look serialised every value it passed to learn that no earlier value stood there, asked for each group whether anything is bound below it by a pass over all bound names, and read what the page covers from the binding cache two or three times per message. It now answers the first without serialising and the second from a set, and it keeps what it read until the page's bindings, the owner scope or the configured strategies change. What is reported and what is rendered is the same.

  Measured in jsdom with one changed field per message, from the post to `afterUpdate` (`tests/benchmarks/one-message.bench.ts`): a document of six blocks with 312 bindings 1.3 ms before and 0.56 ms now, one of 100 blocks with 5,012 bindings 10.5 ms and 8.0 ms, a flat one of 5,000 bound fields 4.8 ms and 3.9 ms. The default inline script grows by 350 bytes (139 in gzip). `docs/benchmarks.md` has the figures beside those of 2.5.1.

- ef9db2e: A binding that a framework rebinds after a navigation is written again. Under `skipUnchanged`, the default, the runtime kept the stamp of the value it had last written to the element; when hydration then wrote over that element and gave it another strategy or field, the unsaved value was held back as unchanged and the page kept showing the published text until the field was edited again. The stamp is now dropped with the binding it was written for.
- 8e723a5: `LP0203` and the unbound-fields overlay no longer list the `id` of a row or a block's `blockType`. Under `subfieldCoverage: 'declared'`, the default since 3.0, a page that binds its rows field by field (`rows.0.label`) was told once per row that `rows.0.id` has a value and no anchor, though nobody types an `id`. The comparison of two updates is unchanged: when a row moves or a relationship switches, the changed `id` still counts, because what the page drew for the old row or document without a binding stayed behind.
- 8afde63: The compatibility list and the guides name Payload 3.94.2, the version the real-admin tests now run against, in place of 3.92.1. Documentation only; the package code is unchanged.
- 40aeec6: The look into a group compares plain content without writing it out. Under `subfieldCoverage: 'declared'`, the default since 3.0, the runtime looks into a group the page binds in part on every message, and at each step it asks whether a value is the one of the message before. It answered by writing both values out as JSON and comparing the text: the changed group once whole, then every block beside the edit. Two values that are plain JSON on both sides (strings, finite numbers, booleans, `null`, lists and object literals) are now compared member by member, which tells the blocks beside an edit alike, and the edit apart, without writing either out. A member that is `undefined` on both sides is alike as well, because JSON leaves both out: an admin posts one, `blockName`, with every block that has no name. A group or a list longer than the 64 KiB an identity holds counts as changed on every message, as it did; it is now told so once the members met are that long, with neither side written. Whatever JSON writes as something else (a member that is `undefined` on one side only, `NaN`, `-0`, a `toJSON`) is still compared by its text, and two values told alike whose text may pass 64 KiB have one of them written to learn it, so no answer changes.

  Measured in jsdom with one changed field per message, from the post to `afterUpdate` (`tests/benchmarks/one-message.bench.ts`), three runs each, every block with the `blockName` of a block without a name: a document of six blocks with 312 bindings 0.41 ms before and 0.37 to 0.39 ms now, one of 100 blocks with 5,012 bindings 5.6 to 5.7 ms and 4.9 to 5.1 ms, and the same document with the edit in a top-level field beside the blocks 5.5 to 5.7 ms and 5.0 to 5.1 ms; a flat document of 5,000 bound fields is unchanged. One case costs more than it did: a long value that is short enough for an identity and did not change, compared beside an edit, is walked and then written once, where it was written twice. The default inline script grows by 1,193 bytes (379 in gzip). `docs/benchmarks.md` has the figures beside those of 2.5.1.

- 3e7679f: `pll doctor --v3` names a `<RichText>` of `payload-live-preview/astro/RichText.astro` that passes neither `document` nor `requireDocument`. On 3.0 that element throws `SanitizerEnvironmentError` in a server render and in a static build (ledger row 18), and the check read calls in scripts only: a site whose type check and tests were green failed in its production build on the first page with rich text. An element whose attributes come from a name (`{...props}`) is listed as not read.
- a920105: `pll doctor --v3 <path>` names two more things besides the calls 3.0 changes. It lists the files `pll migrate` rewrites, with the codemods that have work there, and it lists the option names 3.0 refuses at startup (`disableVisibilityGate`, `disableReferrerDetection`, `disableLocalhostMatching`, `onUnboundChange`) wherever they are still written once the codemods have run, in a file that does not import the package too. A project that builds its options in an object of its own and spreads it into the call passed every check before: no call changed, no codemod had work, and the type check let the spread through, so the first sign was a preview that did not start. The exit code is `3` for either list. The help of `pll migrate` no longer says it rewrites 1.x names to 2.0 only, the upgrade guide says when to install 3.0 (the codemods for 3.0 are in the `pll` of 3.0), and a missing `ts-morph` is reported without Node's require stack.
- eb11d5c: `pll doctor --help` says what `--v2` reports on a page of 3.0: which of the four runtime defaults that 2.0 changed the page still runs with its 1.x value. The finding for a preview response without the runtime no longer calls a preview behind `authorizePreview` "the strict 2.0 default"; on 3.0 it is the only way an adapter that decides per request starts.
- cfadbcb: `pll migrate` reads which names a file takes from `payload-live-preview/core` wherever they can be read, not off an `import { … }` alone. `move-core-entry` sent every `require()`, every `import()` and every namespace import to `payload-live-preview/client`, the destructured ones too: `const { bind } = require('payload-live-preview/core')` became a `require()` of `/client`, which does not export `bind`, and the run listed nothing.

  - The pattern a `require()` or an `await import()` is destructured into, a member read off the call (`require('…').bind`), and the members a file reads off a namespace import or off a name that holds the module (`core.bind`, the type `core.FieldName`) decide as the names of an `import { … }` do: server names alone go to the root, browser names alone to `/client`, and a mix is listed with the name that goes where.
  - A place where the names cannot be read is listed and left as it stands, where it was sent to `/client`: `export * from 'payload-live-preview/core'`, a default import, a pattern with a rest, an `import()` that is not awaited (`import('…').then(…)`), and a module that is handed on as a value, exported, read by a computed key, or held in a name the script reads no member of. In an `.astro`, `.vue` or `.svelte` file a name that holds the module is always listed, since the template reads it too and the codemod reads the script. An import or a call that takes no name at all still goes to `/client`.
  - `pll doctor --v3 <path>` counts such a place among those left by hand.

- 88f85a1: A page that loads in the middle of an editing session is brought up to the draft by the next save. A preview frame that loads again while the editor works (a reload of the frame or of its window, a full-page navigation inside it, a router that falls back to one after a failed refresh) hears nothing from Payload's admin until the next edit, and the runtime took that edit, its first message, for what the page already showed. Where it changed a field the page does not bind, nothing asked for the route: the page kept the older value through the save, until the next such change. The runtime does not know which save its page was rendered from. So where a route strategy is set and the page has a field it does not bind, the first save Payload reports after a load now renders the route once, and so does one reported while the frame was still loading. That is one render per load, also where the page was current; a page that binds every field asks for none. After a navigation inside the preview, every later save rendered the route again until the next edit; it now renders once.
- 2db63e4: The document event Payload's admin posts when the preview becomes ready is no longer taken for a save. The admin posts `payload-document-event` after every save, and also a moment after its first message whenever its live-preview panel becomes ready. Since 3.0.0-rc.2 the first message of a load arms one render of the route for the next save, where a route strategy is set and the page has a field it does not bind, and that event fired it: the route was rendered once right after every load, for what the document had just rendered, and the first save after it rendered nothing. The admin names the last save of its session in every message (`externallyUpdatedRelationship`), so the event now counts as a save only where that name has moved. The first save after a load renders the route once, as the notes of rc.2 say, and a load alone asks the server for nothing. One exception stays: where the admin has already saved this document in its session, its first message names that save, the page may be older than it, and the route is rendered once at the load. A sender of your own that names no saves keeps its answer: each of its document events is a save. The `documentSave` event still fires for every `payload-document-event`.
- bed7aa7: The source maps in the archive carry the text of the sources they name. The 79 maps named 250 TypeScript files under `src/`, which is not packed, and held no `sourcesContent`: Vite printed "Sourcemap for … points to missing source files" for every file of the package it loaded, and a debugger that followed a map found no source. The minifier dropped the text the bundler's maps had; it now keeps it, and the package gate reads every map of the archive it checks and fails on a source that is neither carried nor a file of the archive.

  The archive grows by the text of those sources: about 2.9 MB unpacked where 3.0.0-rc.7 had 1.4 MB. No JavaScript file changes with it.

- def74c4: The adapters' startup refusals name the option at fault and no longer a "strict mode", which 3.0 does not have: `authorizePreview` is required, `allowedOrigins` is required and takes https origins in production, and `previewSignals` may not hold `'referer'`. Astro's `mode: 'middleware'` names `authorizePreviewModule` when it is handed the hook itself, and its refusal on an Astro without the middleware hooks no longer calls inline the default mode. The option comments an editor shows say the same.
- 0cd74fe: Fixes and hot-path improvements from the 3.0.0-rc.4 review:

  - **Keyed and unkeyed morph ordering:** When a reordered keyed child (or an unkeyed child) is incompatible with its live match — because its tag or boundary state changed — `morphElement` now detaches the replaced node and places the rendered node at the cursor instead of replacing in place at the old slot.
  - **Fragment route hardening and `allowedOrigins` contract:** `parseFragmentRequest` now rejects protocol-relative routes (`//`), embedded query/hash/backslash or ASCII control characters, and `.`/`..` traversal segments; `createFragmentEndpoint` forwards the normalized `pageUrl.pathname` as `route` and documents the TLS-termination contract of `allowedOrigins`.
  - **Sanitizer hardening and zero-allocation default policy:** `sanitizeHtml` caches its default attribute allow-list lazily (avoiding per-call `Map`/`Set` allocations when called without options), preserves benign `rel` tokens (such as `nofollow` or `sponsored`) on external anchors while stripping `opener` and guaranteeing `noopener noreferrer`, and walks parsed DOM trees iteratively with a fail-closed 256-level depth ceiling to prevent call-stack overflows on deeply nested SSR markup.
  - **Incremental binding scheduling and single-pass cache rebuild:** `ElementCache` maintains a lazy top-level field and sibling index so keystrokes under `skipUnchanged: true` visit only bindings affected by changed fields or unsettled elements, and `buildFromRoot` now traverses the DOM in a single top-down pass inheriting `owner`, `fragment`, and `<head>` context instead of running five separate `querySelectorAll` scans and per-binding `closest()` lookups.
  - **Session cleanup and HTML injection:** `payload-session` aborts its controller on non-OK `/me` responses so refused error bodies close promptly, `injectIntoHead` matches `</head` case-insensitively, and `definePreview` trims trailing slashes on `serverURL` in a linear loop.

- ddc57e7: Pre-GA hardening, opt-in runtime preludes, CDN-safe `srcset` validation, and Vue SFC annotator support:

  - **Opt-in runtime preludes:** Split `auto-bind` (`autoBind: 'unique'`) and all four framework hydration waiters (`hydration: 'react' | 'vue' | 'sveltekit' | 'manual'`) out of `RUNTIME_SOURCE` into opt-in preludes emitted only when configured, reducing the default inline runtime by ~5.8 KB raw (~2.0 KB gzip, under 40 KB Brotli).
  - **Incremental `MergeNeed` & `ElementCache`:** Cache populated-binding flags and fragment presence per DOM revision on `ElementCache` and inspect only changed top-level fields in `rendersRichTextByShape()` (`O(changed)`), eliminating per-keystroke full-DOM `[data-payload-fragment]` queries and full-cache scans.
  - **Root-only focus restoration in `morphElement()`:** Capture and restore DOM focus once at the root morph boundary instead of recursively on every child element.
  - **Comment-safe head injection:** Skip `<!-- ... -->` HTML comments when locating `<head>`, `</head>`, and `<meta charset>` in `injectIntoHead()`.
  - **React 19 / React Compiler compliance:** Replace render-time ref mutation in `useLivePreviewDocument()` with `useState`-backed derived state reset.
  - **WHATWG `srcset` candidate validation:** Allow commas inside CDN transform URLs (e.g. Cloudinary/Cloudflare) while keeping unsafe candidate rejection fail-closed.
  - **Vue SFC support in `pll-codegen annotate`:** Support `.vue` `<template>` files (`{{ expr }}`, `:data-payload-field`, `v-bind:data-payload-field`, `v-bind="preview.bind(...)"`, `v-for` loop refusals, opaque `v-bind` and `<template>` wrapper refusals).
  - **Maintenance & docs:** Move historical budget ledgers out of `scripts/*-budgets.ts` into `quality/budget-history.md` and update Trusted Core line counts and benchmark notes in `docs/audit.md` and `docs/benchmarks.md`.

- 2e621a3: Pre-GA surgical hardening and 3.0.0 surface freeze:

  - **Bounded Lexical traversal & cycle guards:** Cap recursion depth at `256` levels (`MAX_LEXICAL_DEPTH`) with an active-ancestor cycle guard in `lexicalToHtml()`, `lexicalToPlainText()`, and `codeRenderer` (`extractText()`), preventing stack overflows on deeply nested or cyclic Lexical trees while preserving legitimate shared DAG nodes.
  - **Skip unused replay snapshotting in `MessageBus`:** Avoid calling `structuredClone()` in `commitUpdate()` when no `onReplay` handler is registered (e.g. `LiveDocumentSession` for React and Vue hooks), while preserving defensive cloning for DOM runtime navigation replay.
  - **Bounded morph depth:** Cap recursive in-place reconciliation in `morphElement()` at `256` levels (`MAX_MORPH_DEPTH`), falling back cleanly to direct subtree replacement beyond the ceiling.
  - **Zero-allocation unchanged context in `ElementCache`:** Reuse the parent `AncestorContext` during `buildFromRoot()` when `owner`, `fragment`, and `inHead` are unchanged.
  - **Linear `srcset` candidate slicing & stale route-prelude handover guard:** Slice each `srcset` candidate to its delimiter comma in `isSafeSrcset()` with a function-local regex, and ignore stale global strategy preludes on handover when `routeStrategy: false` is configured without a `fragmentEndpoint`.
  - **Security policy & 3.0.0 freeze:** Say in `SECURITY.md` how continuity is handled (a change of maintainer is announced at least 90 days ahead, the support dates stand) and that an integrator can audit the security boundary independently, and freeze the 3.0.0 complexity budget (`quality/complexity-budget.frozen.json`, ADR 0013 §6).

- bed7aa7: `withLivePreview()` takes a config annotated with Next's own `NextConfig`, and what it hands back has the type of the config that went in. Under `tsc` the call failed for `const nextConfig: NextConfig = {…}`, the shape `create-next-app` writes: the wrapper's parameter had an index signature, which an interface never satisfies, and its header rule asked every `has` condition for a `key`, which Next's `host` condition does not have. The result was a `NextConfigLike` with read-only lists, so it could not be assigned to a `NextConfig` either. A config written in place, or one with `satisfies NextConfig`, passed before and passes now.

  - `withLivePreview<Config>(nextConfig: Config, options): Config`. `NextConfigLike` stays exported and is still accepted.
  - A condition of `NextHeaderRule['has']` may leave out `key`.
  - The `headers()` of the result returns a list where the config's own `headers()` returns a list, and a promise where that returns one. It was always `async`; Next awaits either.
  - The result's type is the type that went in and does not name what the wrapper writes. A config written in place without `headers` has none in its type, where the result was a `NextConfigLike` before: a caller that reads `headers` off the result annotates the config as `NextConfig`. A config typed more narrowly than Next types it, with a tuple in `allowedDevOrigins` or rules with a required field of their own, holds the admin's hosts and the added rules beyond what its type says.

## 3.0.0-rc.11

### Patch Changes

- 40aeec6: The look into a group compares plain content without writing it out. Under `subfieldCoverage: 'declared'`, the default since 3.0, the runtime looks into a group the page binds in part on every message, and at each step it asks whether a value is the one of the message before. It answered by writing both values out as JSON and comparing the text: the changed group once whole, then every block beside the edit. Two values that are plain JSON on both sides (strings, finite numbers, booleans, `null`, lists and object literals) are now compared member by member, which tells the blocks beside an edit alike, and the edit apart, without writing either out. A member that is `undefined` on both sides is alike as well, because JSON leaves both out: an admin posts one, `blockName`, with every block that has no name. A group or a list longer than the 64 KiB an identity holds counts as changed on every message, as it did; it is now told so once the members met are that long, with neither side written. Whatever JSON writes as something else (a member that is `undefined` on one side only, `NaN`, `-0`, a `toJSON`) is still compared by its text, and two values told alike whose text may pass 64 KiB have one of them written to learn it, so no answer changes.

  Measured in jsdom with one changed field per message, from the post to `afterUpdate` (`tests/benchmarks/one-message.bench.ts`), three runs each, every block with the `blockName` of a block without a name: a document of six blocks with 312 bindings 0.41 ms before and 0.37 to 0.39 ms now, one of 100 blocks with 5,012 bindings 5.6 to 5.7 ms and 4.9 to 5.1 ms, and the same document with the edit in a top-level field beside the blocks 5.5 to 5.7 ms and 5.0 to 5.1 ms; a flat document of 5,000 bound fields is unchanged. One case costs more than it did: a long value that is short enough for an identity and did not change, compared beside an edit, is walked and then written once, where it was written twice. The default inline script grows by 1,193 bytes (379 in gzip). `docs/benchmarks.md` has the figures beside those of 2.5.1.

## 3.0.0-rc.10

### Patch Changes

- cd90911: A message does less work per binding on a page of nested content. An edit inside a group such as `layout` makes the runtime read every binding below it: the value along the binding's path, the rows on that path, and the identity that says whether the write would repeat the last one. The first two split the path into its segments again on every message, and the identity serialised the binding's format and locale each time. The segments of a path are now kept from one message to the next (for up to 20,000 paths), and the text of a format and locale is kept for the last pair, which most bindings of a message share. No answer changes.

  With it: the set of paths above the bound names, which 3.0.0-rc.9 built together with the page's coverage, is built when a message first asks what lies below a path. A page that binds every field it shows whole never asks.

  Measured in jsdom with one changed field per message, from the post to `afterUpdate` (`tests/benchmarks/one-message.bench.ts`), three runs each: a document of six blocks with 312 bindings 0.54 to 0.55 ms before and 0.40 to 0.43 ms now, one of 100 blocks with 5,012 bindings 7.6 to 8.1 ms and 5.7 to 6.3 ms; a flat document of 5,000 bound fields is unchanged. The default inline script grows by 186 bytes (97 in gzip). `docs/benchmarks.md` has the figures beside those of 2.5.1.

## 3.0.0-rc.9

### Patch Changes

- e4e6f0e: A message costs less on a page of nested content. Under `subfieldCoverage: 'declared'`, the default since 3.0, the runtime looks into a group the page binds in part on every message, to tell an edit the page shows from one it does not. That look serialised every value it passed to learn that no earlier value stood there, asked for each group whether anything is bound below it by a pass over all bound names, and read what the page covers from the binding cache two or three times per message. It now answers the first without serialising and the second from a set, and it keeps what it read until the page's bindings, the owner scope or the configured strategies change. What is reported and what is rendered is the same.

  Measured in jsdom with one changed field per message, from the post to `afterUpdate` (`tests/benchmarks/one-message.bench.ts`): a document of six blocks with 312 bindings 1.3 ms before and 0.56 ms now, one of 100 blocks with 5,012 bindings 10.5 ms and 8.0 ms, a flat one of 5,000 bound fields 4.8 ms and 3.9 ms. The default inline script grows by 350 bytes (139 in gzip). `docs/benchmarks.md` has the figures beside those of 2.5.1.

## 3.0.0-rc.8

### Patch Changes

- bed7aa7: An adapter that is handed a context of another copy of the package says so. A context counts only in the copy that verified it (ADR 0006), so where the `authorizePreview` hook reaches `authorizePreviewRequest()` through a second copy, the request is refused as `'invalid'`, the outcome of a credential that failed, and until now nothing told the two apart. In development the adapter now warns once per process that the context is another copy's and that `authorizePreviewRequest()` belongs in a module the app bundles itself. The refusal is unchanged, and so is what authorizes.

  Nuxt's dev server is where this was found: it bundles the package and loads a workspace package beside the bundle, so an `authorizePreviewModule` that takes the call through such a package got its context from a second copy. `docs/authorization.md` has the two ways out.

- bed7aa7: The source maps in the archive carry the text of the sources they name. The 79 maps named 250 TypeScript files under `src/`, which is not packed, and held no `sourcesContent`: Vite printed "Sourcemap for … points to missing source files" for every file of the package it loaded, and a debugger that followed a map found no source. The minifier dropped the text the bundler's maps had; it now keeps it, and the package gate reads every map of the archive it checks and fails on a source that is neither carried nor a file of the archive.

  The archive grows by the text of those sources: about 2.9 MB unpacked where 3.0.0-rc.7 had 1.4 MB. No JavaScript file changes with it.

- bed7aa7: `withLivePreview()` takes a config annotated with Next's own `NextConfig`, and what it hands back has the type of the config that went in. Under `tsc` the call failed for `const nextConfig: NextConfig = {…}`, the shape `create-next-app` writes: the wrapper's parameter had an index signature, which an interface never satisfies, and its header rule asked every `has` condition for a `key`, which Next's `host` condition does not have. The result was a `NextConfigLike` with read-only lists, so it could not be assigned to a `NextConfig` either. A config written in place, or one with `satisfies NextConfig`, passed before and passes now.

  - `withLivePreview<Config>(nextConfig: Config, options): Config`. `NextConfigLike` stays exported and is still accepted.
  - A condition of `NextHeaderRule['has']` may leave out `key`.
  - The `headers()` of the result returns a list where the config's own `headers()` returns a list, and a promise where that returns one. It was always `async`; Next awaits either.
  - The result's type is the type that went in and does not name what the wrapper writes. A config written in place without `headers` has none in its type, where the result was a `NextConfigLike` before: a caller that reads `headers` off the result annotates the config as `NextConfig`. A config typed more narrowly than Next types it, with a tuple in `allowedDevOrigins` or rules with a required field of their own, holds the admin's hosts and the added rules beyond what its type says.

## 3.0.0-rc.7

### Patch Changes

- 2e621a3: Pre-GA surgical hardening and 3.0.0 surface freeze:

  - **Bounded Lexical traversal & cycle guards:** Cap recursion depth at `256` levels (`MAX_LEXICAL_DEPTH`) with an active-ancestor cycle guard in `lexicalToHtml()`, `lexicalToPlainText()`, and `codeRenderer` (`extractText()`), preventing stack overflows on deeply nested or cyclic Lexical trees while preserving legitimate shared DAG nodes.
  - **Skip unused replay snapshotting in `MessageBus`:** Avoid calling `structuredClone()` in `commitUpdate()` when no `onReplay` handler is registered (e.g. `LiveDocumentSession` for React and Vue hooks), while preserving defensive cloning for DOM runtime navigation replay.
  - **Bounded morph depth:** Cap recursive in-place reconciliation in `morphElement()` at `256` levels (`MAX_MORPH_DEPTH`), falling back cleanly to direct subtree replacement beyond the ceiling.
  - **Zero-allocation unchanged context in `ElementCache`:** Reuse the parent `AncestorContext` during `buildFromRoot()` when `owner`, `fragment`, and `inHead` are unchanged.
  - **Linear `srcset` candidate slicing & stale route-prelude handover guard:** Slice each `srcset` candidate to its delimiter comma in `isSafeSrcset()` with a function-local regex, and ignore stale global strategy preludes on handover when `routeStrategy: false` is configured without a `fragmentEndpoint`.
  - **Security policy & 3.0.0 freeze:** Clarify solo-maintainer best-effort continuity, ≥ 90-day deprecation notice, and auditability/forkability in `SECURITY.md` and `docs/regulation.md`, and freeze the 3.0.0 complexity budget (`quality/complexity-budget.frozen.json`, ADR 0013 §6).

## 3.0.0-rc.6

### Patch Changes

- ddc57e7: Pre-GA hardening, opt-in runtime preludes, CDN-safe `srcset` validation, and Vue SFC annotator support:

  - **Opt-in runtime preludes:** Split `auto-bind` (`autoBind: 'unique'`) and all four framework hydration waiters (`hydration: 'react' | 'vue' | 'sveltekit' | 'manual'`) out of `RUNTIME_SOURCE` into opt-in preludes emitted only when configured, reducing the default inline runtime by ~5.8 KB raw (~2.0 KB gzip, under 40 KB Brotli).
  - **Incremental `MergeNeed` & `ElementCache`:** Cache populated-binding flags and fragment presence per DOM revision on `ElementCache` and inspect only changed top-level fields in `rendersRichTextByShape()` (`O(changed)`), eliminating per-keystroke full-DOM `[data-payload-fragment]` queries and full-cache scans.
  - **Root-only focus restoration in `morphElement()`:** Capture and restore DOM focus once at the root morph boundary instead of recursively on every child element.
  - **Comment-safe head injection:** Skip `<!-- ... -->` HTML comments when locating `<head>`, `</head>`, and `<meta charset>` in `injectIntoHead()`.
  - **React 19 / React Compiler compliance:** Replace render-time ref mutation in `useLivePreviewDocument()` with `useState`-backed derived state reset.
  - **WHATWG `srcset` candidate validation:** Allow commas inside CDN transform URLs (e.g. Cloudinary/Cloudflare) while keeping unsafe candidate rejection fail-closed.
  - **Vue SFC support in `pll-codegen annotate`:** Support `.vue` `<template>` files (`{{ expr }}`, `:data-payload-field`, `v-bind:data-payload-field`, `v-bind="preview.bind(...)"`, `v-for` loop refusals, opaque `v-bind` and `<template>` wrapper refusals).
  - **Nuxt fragment build with `@vitejs/plugin-vue` 6.1+:** Supply a prototype-delegating Rollup `environment` context shim in `fragmentComponentPlugins()` so `@vitejs/plugin-vue@6.1.1+` compiles `.vue` fragment components inside Nitro's Rollup build without throwing on `this.environment.config`.
  - **Maintenance & docs:** Move historical budget ledgers out of `scripts/*-budgets.ts` into `quality/budget-history.md` and update Trusted Core line counts and benchmark notes in `docs/audit.md` and `docs/benchmarks.md`.

## 3.0.0-rc.5

### Patch Changes

- 0cd74fe: Fixes and hot-path improvements from the 3.0.0-rc.4 review:

  - **Keyed and unkeyed morph ordering:** When a reordered keyed child (or an unkeyed child) is incompatible with its live match — because its tag or boundary state changed — `morphElement` now detaches the replaced node and places the rendered node at the cursor instead of replacing in place at the old slot.
  - **Fragment route hardening and `allowedOrigins` contract:** `parseFragmentRequest` now rejects protocol-relative routes (`//`), embedded query/hash/backslash or ASCII control characters, and `.`/`..` traversal segments; `createFragmentEndpoint` forwards the normalized `pageUrl.pathname` as `route` and documents the TLS-termination contract of `allowedOrigins`.
  - **Sanitizer hardening and zero-allocation default policy:** `sanitizeHtml` caches its default attribute allow-list lazily (avoiding per-call `Map`/`Set` allocations when called without options), preserves benign `rel` tokens (such as `nofollow` or `sponsored`) on external anchors while stripping `opener` and guaranteeing `noopener noreferrer`, and walks parsed DOM trees iteratively with a fail-closed 256-level depth ceiling to prevent call-stack overflows on deeply nested SSR markup.
  - **Incremental binding scheduling and single-pass cache rebuild:** `ElementCache` maintains a lazy top-level field and sibling index so keystrokes under `skipUnchanged: true` visit only bindings affected by changed fields or unsettled elements, and `buildFromRoot` now traverses the DOM in a single top-down pass inheriting `owner`, `fragment`, and `<head>` context instead of running five separate `querySelectorAll` scans and per-binding `closest()` lookups.
  - **Session cleanup and HTML injection:** `payload-session` aborts its controller on non-OK `/me` responses so refused error bodies close promptly, `injectIntoHead` matches `</head` case-insensitively, and `definePreview` trims trailing slashes on `serverURL` in a linear loop.

## 3.0.0-rc.4

### Major Changes

- 8348b27: An adapter takes an `http:` admin origin only where `NODE_ENV` is `development` or `test` (ADR 0007, row 50). Through 2.x and the 3.0 candidates the rule was "not `production`", and an unset `NODE_ENV` is not `production`: a server started without it, such as `node build` from SvelteKit's Node adapter or Astro's standalone entry, accepted `allowedOrigins: ['http://…']` and warned once. Such a server is a production server more often than not, so it now refuses to start, and the error names the origin and the value it read:

  ```
  payload-live-preview: `allowedOrigins` takes https origins; got "http://admin.local". Name the https origin of the admin. An http origin passes only where `NODE_ENV` is `development` or `test`, and it is not set here.
  ```

  `astro dev`, `next dev` and `vite dev` set `NODE_ENV` to `development` themselves, so a development server is not affected. A built server that is run locally against an `http:` admin needs `NODE_ENV=development` or `NODE_ENV=test`; every other server names the admin's `https:` origin. Any other value, `staging` for one, counts like `production`. The warning `strict-http-without-node-env` is gone with the case it reported.

### Minor Changes

- 8348b27: The archive carries a software bill of materials, and the security policy says how long 3.x is supported.

  - `dist/sbom.cdx.json`, CycloneDX 1.6 in JSON, is built with every release. The archive holds this package alone: it installs no dependency and bundles no third-party code. The bill names what a project brings, the optional peers with the range each is taken in and the framework packages an adapter is loaded by (`next`, `nuxt`, `h3`). A source that imports a package the bill does not name fails the checks, and the package gate reads the same off the built files.
  - `SECURITY.md`: 3.x receives security fixes until at least the end of January 2032, as patch releases, free of charge. It says how a report is handled, from the acknowledgement within seven days to the advisory that is published with the fix.
  - `docs/regulation.md` answers what the European Cyber Resilience Act (Regulation (EU) 2024/2847) asks of a product with digital elements, point by point: the information for the user (Annex II), the product's properties and the handling of vulnerabilities (Annex I). It says where the package stands as free and open-source software that is not monetised, and what the product liability directive, data protection and the accessibility directive mean for a site that uses it.

## 3.0.0-rc.3

### Patch Changes

- 2db63e4: The document event Payload's admin posts when the preview becomes ready is no longer taken for a save. The admin posts `payload-document-event` after every save, and also a moment after its first message whenever its live-preview panel becomes ready. Since 3.0.0-rc.2 the first message of a load arms one render of the route for the next save, where a route strategy is set and the page has a field it does not bind, and that event fired it: the route was rendered once right after every load, for what the document had just rendered, and the first save after it rendered nothing. The admin names the last save of its session in every message (`externallyUpdatedRelationship`), so the event now counts as a save only where that name has moved. The first save after a load renders the route once, as the notes of rc.2 say, and a load alone asks the server for nothing. One exception stays: where the admin has already saved this document in its session, its first message names that save, the page may be older than it, and the route is rendered once at the load. A sender of your own that names no saves keeps its answer: each of its document events is a save. The `documentSave` event still fires for every `payload-document-event`.

## 3.0.0-rc.2

### Minor Changes

- c8c417b: `pll doctor --updates` asks the npm registry which versions the package has under its dist-tags and says whether the installed one is behind, with the command that installs the newer one and a pointer to the upgrade guide for a new major. It exits `4` when the installed version is behind; a pre-release ahead of an installed release is named and does not count. `--registry <url>` names a mirror. The request names the package and nothing of the project, and only this command makes it: no build, server or page of the package looks for updates.

### Patch Changes

- 3e7679f: `pll doctor --v3` names a `<RichText>` of `payload-live-preview/astro/RichText.astro` that passes neither `document` nor `requireDocument`. On 3.0 that element throws `SanitizerEnvironmentError` in a server render and in a static build (ledger row 18), and the check read calls in scripts only: a site whose type check and tests were green failed in its production build on the first page with rich text. An element whose attributes come from a name (`{...props}`) is listed as not read.
- 88f85a1: A page that loads in the middle of an editing session is brought up to the draft by the next save. A preview frame that loads again while the editor works (a reload of the frame or of its window, a full-page navigation inside it, a router that falls back to one after a failed refresh) hears nothing from Payload's admin until the next edit, and the runtime took that edit, its first message, for what the page already showed. Where it changed a field the page does not bind, nothing asked for the route: the page kept the older value through the save, until the next such change. The runtime does not know which save its page was rendered from. So where a route strategy is set and the page has a field it does not bind, the first save Payload reports after a load now renders the route once, and so does one reported while the frame was still loading. That is one render per load, also where the page was current; a page that binds every field asks for none. After a navigation inside the preview, every later save rendered the route again until the next edit; it now renders once.
- def74c4: The adapters' startup refusals name the option at fault and no longer a "strict mode", which 3.0 does not have: `authorizePreview` is required, `allowedOrigins` is required and takes https origins in production, and `previewSignals` may not hold `'referer'`. Astro's `mode: 'middleware'` names `authorizePreviewModule` when it is handed the hook itself, and its refusal on an Astro without the middleware hooks no longer calls inline the default mode. The option comments an editor shows say the same.

## 3.0.0-rc.1

### Patch Changes

- a920105: `pll doctor --v3 <path>` names two more things besides the calls 3.0 changes. It lists the files `pll migrate` rewrites, with the codemods that have work there, and it lists the option names 3.0 refuses at startup (`disableVisibilityGate`, `disableReferrerDetection`, `disableLocalhostMatching`, `onUnboundChange`) wherever they are still written once the codemods have run, in a file that does not import the package too. A project that builds its options in an object of its own and spreads it into the call passed every check before: no call changed, no codemod had work, and the type check let the spread through, so the first sign was a preview that did not start. The exit code is `3` for either list. The help of `pll migrate` no longer says it rewrites 1.x names to 2.0 only, the upgrade guide says when to install 3.0 (the codemods for 3.0 are in the `pll` of 3.0), and a missing `ts-morph` is reported without Node's require stack.
- eb11d5c: `pll doctor --help` says what `--v2` reports on a page of 3.0: which of the four runtime defaults that 2.0 changed the page still runs with its 1.x value. The finding for a preview response without the runtime no longer calls a preview behind `authorizePreview` "the strict 2.0 default"; on 3.0 it is the only way an adapter that decides per request starts.

## 3.0.0-rc.0

### Major Changes

- 49b157b: An authorized preview context is the object `authorizePreviewRequest()` made, and nothing else passes for one (ADR 0007, row 44). Its mark was a registry symbol, because every entry carried its own copy of the module: a frozen copy of a context kept the symbol and passed, and so did an object built by hand with it. With one module graph the module keeps the contexts it made.

  - `isAuthorizedPreviewContext()` refuses a copy, frozen or not, a JSON round trip and a hand-built object.
  - `AUTHORIZED_PREVIEW_BRAND_KEY` is gone from the root, `/core` and `/server`. The context has no key of that name.
  - Two copies of the package in one process do not accept each other's contexts: install one version, and bundle the package the same way wherever a context travels.

- 9a464a0: A hook session listens to the admin that spoke first (ADR 0007, row 39). `useLivePreviewDocument()` in React and Vue and `createDocumentSession()` lock onto the origin of the first update they accept for their document, and refuse an update from any other origin on `allowedOrigins` until the last subscriber leaves. The inline runtime and `LivePreviewClient` have always done this; a hook took updates from every allowed origin for as long as it listened, so with two admins on the list the second could write into a preview the first had opened.

  - With one allowed origin nothing changes.
  - An update the session leaves alone, for another document or locale, decides nothing.
  - There is no option. A page that two admins drive in turn is opened from the one that edits.

- c840fd2: A hook names the document it previews (ADR 0007, rows 26 and 31).

  - `document` is required on `useLivePreviewDocument()` (`/react`, `/vue`) and `createDocumentSession()` (`/core`): `{ collection, id }` or `{ global }`, with an optional `locale`. A hook merges only the updates for that document. One without `document` does not start and says what to name.
  - `document: 'any'` follows whichever document an allowed admin sends, which every hook did in 2.x. It is for a page that renders whatever the admin edits, a create screen for one.
  - A hook with a `locale` leaves alone an update that names no locale, as `requireLocale: true` did since 2.4. `requireLocale: true` is still taken and `requireLocale: false` is refused; where the admin sends updates without a locale, leave `locale` out of `document`.
  - The development notices for a hook without `document` and for a merged update without a locale are gone.

- c05766e: A merge request has a deadline of 10 000 ms by default: `mergeTimeoutMs` in the adapters, `generateInlineScript()` and the client, `timeoutMs` on `useLivePreviewDocument()` and `createDocumentSession()` (ADR 0007, row 27). When it passes, the request is aborted and a later answer is not read; the runtime renders the raw values and reports the shortfall, a hook reports `unavailable` and keeps the last good document. In 2.x a merge had no deadline unless one was set, so a Payload API that stalled showed up as an update that never arrived. `0` keeps that. A CMS that answers more slowly than ten seconds needs a higher value; the default is about seven times the slowest request of the measurement in ADR 0026. The two development notices that announced the default are gone.
- 0513c6f: `RouteRefresh`, the function given to `registerRouteRefresh()`, returns a promise that settles once the host has committed the fresh render (ADR 0007, row 23; ADR 0028). A host that renders synchronously returns `Promise.resolve()`. A function that returns no promise is no longer taken as already committed: its refresh counts as failed, the revision is written onto the markup that stands, `inspect().revisions.display` names the route as a shortfall, and `LP0810` says so once under `debug`. `<LivePreviewNavigation />` (Next.js), `livePreviewNavigation()` (SvelteKit), the Nuxt module's client plugin and `<LivePreviewRouteRefresh />` return the promise already.
- 6796be3: The Astro peer range is `>=7.2.8 <8.0.0` (ADR 0007, row 35; it was `>=4.0.0 <8.0.0`). Astro releases only its current major, and Astro 4 to 6 carry a critical advisory that is patched only in 7.2.8 (GHSA-26w7-cxv4-gfx2), which is also why the range begins at 7.2.8 and not at 7.0.0. The adapter's code is unchanged. A project on Astro 4 to 6 updates Astro or stays on 2.x; the next Astro major enters the range in a minor.
- 2aab8eb: `subfieldCoverage` defaults to `'declared'` (ADR 0007, row 17; ADR 0022). Inside a group the page binds only in part, each changed path needs a binding of its own, a binding above it or a `data-payload-covers` declaration. An uncovered one is an unbound change: `LP0203` and `inspect().fidelity.fields` name it, and `onUnfaithfulPatch` decides whether a server draws it. In 2.x one bound path covered the whole group, so an edit beside it changed nothing on the page and nothing said so.

  - Declare what a page leaves out on purpose: `data-payload-covers="hero.description"`. The `id` of an array row or of a related document counts as a path as well, so a page that binds `author.name` hears about `author.id` when the relationship switches; `data-payload-covers="author"` on the element that shows the author accounts for it.
  - `subfieldCoverage: 'descendant'` keeps the 2.x rule.
  - A path a route marker names (`data-payload-depends="layout.1.note"`) now changes only when the value at that path does, not with every edit of its field.
  - `LP0204`, the development notice that announced this, is gone.

- 27789e9: `payload-live-preview/doctor` and `payload-live-preview/migrate` are no longer importable (ADR 0007, row 42). They exposed the `pll` binary's own modules as libraries (`runDoctor()`, `analyzeProbe()`, `migrateSource()`). The binary stays as it is: `pll doctor <url> --json` prints the findings for a script to read, and `pll migrate <path>` runs the codemods. `pll doctor --v3` names a call from either entry.
- 914e775: No response changes on preview intent alone any more (ADR 0007, rows 21 and 36). `strict: false` and `defaults: 'v1'`, the two ways 2.x left open for a staged migration, are removed.

  - An adapter that decides per request (`createLivePreviewMiddleware()`, `livePreviewHandle()`, `defineLivePreviewServerHandler()`, `livePreviewNitroPlugin()`, `LivePreviewScript`) needs `authorizePreview`, a non-empty `allowedOrigins` (`https:` in production) and no `'referer'` among the `previewSignals`. Without them it refuses to start, in development too.
  - `strict: false` is refused at startup by the adapters and by the Astro integration in every mode. `strict: true` is still taken.
  - `defaults: 'v1'` is refused at startup by the adapters, `generateInlineScript()`, `generateLoaderScript()` and `LivePreviewClient`. `defaults: 'v2'` is still taken. `npx pll migrate ./src --only expand-defaults-v1 --write` writes the rows the profile stood for into the options: the four runtime rows and the preview signals without `'referer'`. It does not write `strict: false`; a site that ran on the profile adds a hook (`docs/authorization.md`).
  - `serverURL` needs an explicit `mergeDepth` everywhere; the profile's exemption went with it.
  - Astro's `mode: 'middleware'` refuses to start without `authorizePreviewModule`.
  - Types: `DefaultsProfile` is `'v2'`, `strict` is `true`.

- cbd0164: Node 24 or newer is required: `engines.node` is `>=24.0.0` (ADR 0007, row 28). Node 20 reached its end of life on 2026-04-30, Node 22 follows on 2027-04-30, and Payload 4 asks for Node 24 itself. Nothing else changes with this row: move the build and the server to Node 24 or newer, which 2.x already runs on. A project that stays on Node 20 or 22 stays on 2.x.
- 52b2d3f: Nuxt 3 is no longer tested (ADR 0007, row 45). It reached its end of life on 31 July 2026, and 2.x kept it working with an example of its own. That example is gone: the one Nuxt example runs Nuxt 4 in the `app/` layout, on its development server against the mock admin and from the real admin, and as a production build.

  The module's code did not change with that. A Nuxt 3 project keeps the code it has, without a job that proves it; Nuxt's own upgrade guide moves it to 4.

- e4973bd: `payload-live-preview/client` is the one browser entry (ADR 0007, row 46). `payload-live-preview/core`, `payload-live-preview/plugins` and `payload-live-preview/structural` are gone, and `/client` exports what they exported for a browser: the client, `createDocumentSession()`, `PluginManager` and the built-in plugins, the protocol and origin helpers, the sanitizer, and the keyed morph (`morphElement()`, `isMorphBoundary()`, `retainIslandBoundary()`).

  - The root exports every name of `/client` and, beside it, the script generator and the server helpers. It gains the six names only the focused entries had: `createDocumentSession`, `PluginManager`, `createUnboundFieldsOverlayPlugin`, `morphElement`, `isMorphBoundary` and `retainIslandBoundary`.
  - `npx pll migrate ./src --write` rewrites the imports (`move-core-entry`, `move-plugins-entry`, `move-structural-entry`). `/core` also exported `bind()`, `bindByPath()`, `createPreviewBindings()`, `buildFrameAncestors()`, `generateCspNonce()` and `isAuthorizedPreviewContext()`; an import of only those goes to the root, and one that mixes them with browser names is reported for you to split.
  - Four types of `/structural` described functions that 3.0 no longer exports and are gone: `ArrayPatch`, `DependencyMap`, `StructuralApplyOptions` and `StructuralStore`.
  - A bundler gives the same bytes for a name from the root or from `/client`. A page that loads an entry without a bundler loads it whole: `/client` is 187 kB in 38 files and the root 376 kB in 49, since the root holds the script generator with the runtime as text.
  - Every module that defines a public name is a file of its own in the build. A bundler that takes a file whole, as webpack and Turbopack do, ships the feature a project imports and not its neighbours: a Next.js 16 app pays 2.8 kB gzip for `PluginManager` and 0.9 kB for one built-in plugin.

- 34b3b76: The package is one module graph, ESM alone (ADR 0007, row 43). Until 3.0 every entry was a bundle of its own, ten of them built as ESM and as CommonJS, so each class and each registry existed once per entry. A module two entries share is built once now, as a chunk both import.

  - A Lexical node or block renderer registered through one entry is the one every other entry renders with.
  - There is no CommonJS build and no `.cjs` file. The entries that had a CommonJS build, and `/nextjs`, answer `require()` with the same ES module `import` gets, which Node 24 loads through `require` too, so a CommonJS `next.config.js` keeps working.
  - The JavaScript in the archive goes from 2 751 547 bytes to 541 124. What a bundler keeps for one imported name is level with 2.x. An entry loaded unbundled reads more than its single file was: 3 to 5 % for the adapters, 6 % for the root, about 22 % for the hooks.
  - Import an entry by its name. The files under `dist/` that the entries share change their names with every release.
  - A page that loads an entry in the browser without a bundler serves the package's `dist/` folder, not one copied file: an entry imports the chunks beside it. `/client` is 19 files with 168 kB together.

- 2d7c2b6: The lean runtime is removed: `LEAN_RUNTIME`, the entry `payload-live-preview/lean`, the `runtime` option of the adapters, the Astro integration and `generateInlineScript()`, the type `RuntimeArtifact` and the diagnostic `LP0104` (ADR 0007, row 37). Delete the import and the option; the build fails on the import until then, and `pll doctor --v3` names the option.

  The package has one runtime. To keep it off a visitor's page, deliver it as an asset: `delivery: 'asset'` in the Next.js, SvelteKit and Nuxt adapters, and `mode: 'loader'` in Astro, which is the default. The page then carries a bootstrap of a few hundred bytes, and only a preview fetches the runtime.

- aa28f77: Payload 2 is no longer supported (ADR 0007, rows 25 and 30): the `payload` peer range is `^3.0.0 || ^4.0.0-0`, and a site on Payload 2 stays on the 2.x line of this package. An admin that sends `fieldSchemaJSON`, which only Payload 2 does, is refused: from the first such message on nothing of it is applied, the runtime reports `LP0504` once in every build, and a hook reports `unavailable` with the reason. Every update that is applied is merged through the server's method-override `POST`; no schema decides a field type and no collection read is started. Removed with the schema: the types `PayloadFieldSchema`, `PayloadBlockSchema` and `PayloadFieldCondition`, `fieldSchemaJSON` on `PayloadLivePreviewMessage`, `schema` on `RenderContext` and on `PayloadLivePreviewData`, the option labels of the `select` renderer, and `fieldTyping` and `populatesRelationships` on `ProtocolProfile`. `buildLivePreviewUrl()` and the config plugin read `collectionConfig` and `globalConfig`, no longer `documentInfo`. On Payload 3 or 4 nothing changes unless a custom renderer read `context.schema`, or a sender of your own added the schema: leave the field out and set `data-payload-type` on those bindings.
- 7a77831: The `payload` peer range begins at 3.90.0: `>=3.90.0 <4.0.0 || ^4.0.0-0` (ADR 0007, row 48). Every Payload 3 release before 3.90.0 carries critical advisories that are patched only there (GHSA-66wr-7vmr-p5jq, GHSA-f7hx-52q9-hcrf), so those releases are no longer claimed as supported, as with Astro before 7.2.8. Update Payload inside its major to 3.90.0 or newer; beside an older Payload npm answers `ERESOLVE`. A project that stays on an older Payload 3 stays on the 2.x line of this package.
- b0f8fbf: Two defaults change (ADR 0007, rows 22 and 33).

  - The Astro integration without `mode` delivers through `'loader'`: every page carries a bootstrap of a few hundred bytes, and the runtime is a content-hashed, SRI-verified asset at `/_payload-live-preview/runtime.<hash>.js` that only a preview fetches. `mode: 'inline'` keeps the 2.x delivery, the whole runtime in every page. Under a Content-Security-Policy the bootstrap's hash differs from the inline runtime's, and `script-src` has to allow the same-origin asset.
  - `new OriginDetector()` trusts the origin of `document.referrer` only with `enableReferrerDetection: true`. The runtime, `LivePreviewClient` and the hooks already passed the option, so this reaches only a detector you build yourself.
  - The two development notices that announced these defaults are gone.

- 1e2644a: `lexicalToHtml()` and Astro's `<RichText>` throw `SanitizerEnvironmentError` where they have no document to sanitise with, instead of returning the markup unsanitised with a warning (ADR 0007, row 18; ADR 0025). Pass a `document` per call on a server (`lexicalToHtml(content, { document })`, `<RichText document={…} />`, from linkedom or jsdom). `requireDocument: false` keeps the 2.x behaviour, and `sanitize: false` still says that the caller sanitises itself. In a browser nothing changes.
- f94234d: Three switches are named by what they turn on: `disableVisibilityGate` is `enableVisibilityGate` (default `true`), `disableReferrerDetection` is `enableReferrerDetection` (default `false`) and `disableLocalhostMatching` is `enableLocalhostMatching` (default `true`), each with the value turned round (ADR 0007, row 38). `npx pll migrate ./src --write` rewrites a literal `true` or `false` and lists any other value for a human, because a value that may be `undefined` meant the default under the old name. An adapter, `generateInlineScript()` or a client given an old name refuses to start and names the new one. Behaviour does not change: the defaults are the same ones under the new names, and `useLivePreviewDocument()` and `OriginDetector` already spelled the two origin switches this way. `pll doctor` reads a page that 2.x served as before.
- 60b65d1: The names 2.x kept as deprecated aliases are removed (ADR 0007, rows 1, 13, 16, 19, 20, 24 and 32). `pll migrate` rewrites the ones a codemod can reach, and `pll doctor --v3` lists the places.

  - `isPreviewRequest()` is gone from the root and from `payload-live-preview/astro`: call `hasPreviewIntent()`, which takes the same arguments.
  - `hasPreviewIntent(request, { adminOrigins })` no longer reads `adminOrigins`: name the option `allowedOrigins`.
  - `setSanitizerDocument()` is gone, and the process-wide document with it: a server call names its document, `sanitizeHtml(html, { document })`, `lexicalToHtml(content, { document })`, `<RichText document={…} />`.
  - `onUnboundChange` is gone from the adapters, the generator and the runtime: name it `onUnfaithfulPatch`, where `'route'` is `'escalate'`. An adapter or the generator that is still given it refuses to start.
  - A `signed-token` replay store needs `consume(id, expiresAt)`. The `isUsed`/`markUsed` shape and the type `PreviewTokenReplayChecks` are gone, and a store without `consume` is a `PreviewConfigurationError` at the first request.
  - `LivePreviewAstroOptions` has no `authorizePreview` and no `shouldInject`; the integration refused both at startup since 2.1. `createLivePreviewMiddleware()` takes `PreviewAdapterOptions`, which has them.
  - `livePreviewScriptProps()` builds the bootstrap of `delivery: 'asset'` only and throws without it. For an inline script a layout awaits `LivePreviewScript({ request, ...options })`, which renders nothing for a request it does not authorize.

- 75a84ea: No entry exports a name marked `@internal` at run time any more (ADR 0007, row 15, announced since 2.1). The API reports of 2.5 listed 82 of them: protocol and reconciliation constants, the fragment wire parsers, the codegen's inner steps, the adapters' keys for a request's locals.

  - `VERSION`, `generateCspNonce()` and `isLexicalContent()` were among them, each in two entries, and are public now under the same names.
  - The other 76 are gone from the entries. An import of one fails, and so does the type check.
  - An entry is smaller for it where it loaded code only those exports needed: `/structural` is 5.8 kB with its chunks where it was 26.5 kB.

- 27789e9: `payload-live-preview/payload` merged into `payload-live-preview/plugin` (ADR 0007, row 41). `buildLivePreviewUrl()` and its types are exported from `/plugin` under the same names, and `/payload` is gone from the exports map: the package had `/payload`, `/plugin` and `/plugins` for three different things.

  `npx pll migrate ./src --write` rewrites the specifier (`move-payload-entry`) in `import`, `export … from`, `import()` and `require()`.

- 3c8108d: The Next.js, SvelteKit and Nuxt adapters hand the route to the router by default (ADR 0007, row 40). `onUnfaithfulPatch: 'escalate'` has been the default since 2.0 and did nothing on a page without a strategy. Where neither `routeStrategy` nor `fragments` is set, these adapters now carry the route strategy as `routeStrategy: 'router'`, a new value: after Payload reports a save, a change no patch can show refreshes the route through the route refresh the page lent, and through nothing else.

  - Render `<LivePreviewNavigation />` from `payload-live-preview/nextjs/client` in Next.js, or call `livePreviewNavigation()` from `payload-live-preview/sveltekit/client`; the Nuxt module lends the refresh itself. A page that lent none is left as it is, and `LP0808` names what to render.
  - `'router'` never fetches the route and morphs it in. Measured against a real admin, that morph removed Next.js's `<next-route-announcer>` from a page that lent no refresh. `true` and `'after-save'` keep it for a project that asks.
  - `routeStrategy: false` keeps no route strategy. A fragment endpoint carries one already and keeps its timing.
  - The bootstrap `livePreviewScriptProps()` builds goes to every visitor and stays as small as it was; the Astro integration and `generateInlineScript()` keep no default.
  - The cost is the route prelude on a preview page an editor loads: about 8.6 kB raw, 2.6 kB gzip.
  - `pll doctor --v3` names a page that sets neither option.

- f20d9a9: On a page a framework hydrates, no route strategy fetches the route and morphs it in any more (ADR 0007, row 47). `routeStrategy: true`, `'after-save'` and the route a fragment endpoint brings refresh through the route refresh the page lent, as the default `'router'` does: `LivePreviewNavigation` in Next.js, `livePreviewNavigation()` in SvelteKit, the module in Nuxt. A page that lent none is left as it is, and LP0808 names what to render.

  - It applies where the page has a hydration owner: `hydration: 'react'`, `'vue'` or `'sveltekit'`, which the three adapters set. Astro, plain HTML and `hydration: 'manual'` keep the fetch and morph.
  - `true` and `'after-save'` still decide when the route is refreshed.
  - Why: the morph writes into DOM the framework's reconciler owns, and it takes away every element under `<body>` the fetched HTML does not have. On Next.js 16 that removed `<next-route-announcer>`, the router's own element.
  - `pll doctor --v3` names a script-writing call of the three adapters that sets one of the two values.

- 76c71be: The `payload-session` strategy sends an `Origin` with the cookie from the first request: `origin` where the strategy names one, the origin of `serverURL` otherwise (ADR 0007, row 49). 2.x asked `/me` with the cookie alone first, added the origin in one retry and remembered per endpoint that it was needed. Only Payload 3.79.0 and older take a server's cookie alone when a `csrf` list is set, and those releases are no longer supported (row 48), so the check is one request now and nothing is remembered between requests. `context.payloadHeaders` always holds the cookie and the origin. Where Payload's `csrf` list does not hold the origin of the `serverURL` given to the strategy, for example when the site reaches Payload on an internal address, set `origin` to an origin the list holds.

### Minor Changes

- 1ac6ede: The package ships `llms.txt` beside the README: the setup in short. It gives the order of a setup per framework, the entries, the commands that verify a deployment (`pll doctor`) and that upgrade from 2.x (`pll doctor --v3`, `pll migrate`) with their exit codes, and what 3.0 no longer does. The documentation contract reads it as it reads the guides, so an entry, an option or a diagnostic code it names is one the source defines.

### Patch Changes

- a9eac96: An edit that changes a bound field together with one no element shows is patched at once where the route waits for the save. With `routeStrategy: 'after-save'`, and with `'router'`, which the Next.js, SvelteKit and Nuxt adapters set since 3.0, such an update handed itself to the route and stopped there: the held route rendered nothing, so the bound field kept its old text until the next message. A moved row is such an edit, because the `id` of its rows changes with their fields, and so is a field a hook fills beside the one being typed. Payload usually posts the document a second time once its own server has answered, which hid the gap; where that message was late or missing, the preview stayed behind until the next edit. The bound fields are now written from the first message and the route still renders once after the save. The same holds for elements that stream in after a navigation when one of them asks for the route.
- ef9db2e: A binding that a framework rebinds after a navigation is written again. Under `skipUnchanged`, the default, the runtime kept the stamp of the value it had last written to the element; when hydration then wrote over that element and gave it another strategy or field, the unsaved value was held back as unchanged and the page kept showing the published text until the field was edited again. The stamp is now dropped with the binding it was written for.
- 8e723a5: `LP0203` and the unbound-fields overlay no longer list the `id` of a row or a block's `blockType`. Under `subfieldCoverage: 'declared'`, the default since 3.0, a page that binds its rows field by field (`rows.0.label`) was told once per row that `rows.0.id` has a value and no anchor, though nobody types an `id`. The comparison of two updates is unchanged: when a row moves or a relationship switches, the changed `id` still counts, because what the page drew for the old row or document without a binding stayed behind.
- 8afde63: The compatibility list and the guides name Payload 3.94.2, the version the real-admin tests now run against, in place of 3.92.1. Documentation only; the package code is unchanged.

## 2.5.0

### Minor Changes

- 6367809: `pll doctor --v3 <path>` reads a project's source and lists, by row of the 3.0 ledger (ADR 0007), every call of the package that 3.0 changes, with file and line: a hook without `document` or `timeoutMs`, an adapter that merges without `mergeTimeoutMs`, `lexicalToHtml()` without a document, `setSanitizerDocument()`, `defaults: 'v1'`, a detector without `enableReferrerDetection`, `livePreviewScriptProps()` delivering inline, the Astro integration without `mode`, and `strict: false`. It reads options written at the call, in a `const` of the same file or in one a relative import names, and lists the calls it could not read. It changes no file, exits 3 when it lists a place, and needs `ts-morph`, as `pll migrate` does. See "Preparing for 3.0" in `docs/migration.md`.
- 21b617e: SvelteKit 2 is no longer tested, and the compatibility table names SvelteKit 3 alone. SvelteKit 2's release line carries a high-severity advisory that is patched only in SvelteKit 3.1.1 (GHSA-3r8g-jcqq-3p5j), so the example and every CI job that installed SvelteKit 2 now run SvelteKit 3. The adapter's code did not change: a SvelteKit 2 project keeps the code it has, without a job that proves it on a push. `docs/sveltekit.md` is written for SvelteKit 3 and says what a SvelteKit 2 project writes instead.

### Patch Changes

- a5c56fa: A merge request that the Payload server answers with an HTTP error is now aborted. Until now the runtime reported the status and left the response's body unread and open; the request for a Payload 2 relation already aborted in that case. The outcome is unchanged: the merge is `unavailable` and the status is logged.
- 98326bc: Each `strict` refusal at startup now says what to do about the rule it states. A missing `authorizePreview` names `authorizePreviewRequest(request, strategy)` from `payload-live-preview/server` and `docs/authorization.md`; empty `allowedOrigins` shows the option with an example origin; an `http:` admin origin in production says to name the https origin. Until now the three messages ended only with `defaults: 'v1'`, the 1.x profile that 3.0 removes, and the closing sentence now says so.

## 2.4.2

### Patch Changes

- cf39755: `manageCsp: 'full'` no longer blocks a page's own inline scripts. The merge added the preview nonce to a `script-src` that allowed inline scripts with `'unsafe-inline'` (directly or through `default-src`), and CSP 2 and later ignore `'unsafe-inline'` once a nonce is in the list: Chromium, Firefox and WebKit blocked every inline script of the page on the preview response. Where the page's directive holds `'unsafe-inline'` and no nonce, hash or `'strict-dynamic'`, `mergeCspHeader` now leaves nonces and hashes out of a union, and the injected tag runs under `'unsafe-inline'` like the page's scripts. With `strictDynamic: true` the nonce is still added.
- c89ae76: `manageCsp: 'full'` now reaches a page's own `script-src-elem`. The merge added the preview nonce to `script-src` only, and a browser asks `script-src-elem`, where a policy sets it, for every script element: on a page with `script-src-elem 'self'` Chromium, Firefox and WebKit blocked the injected script and the preview never started. A union into `script-src` through `mergeCspHeader` now also reaches an existing `script-src-elem`, by the same `'unsafe-inline'` rule as `script-src`; a `replace` stays with the directive it names.
- b537a7d: The draft read of `definePreview()` now asks for `redirect: 'manual'` instead of `redirect: 'error'`, as the `payload-session` check does since this release. Cloudflare's workerd rejects `'error'` with a TypeError before sending, so every draft read there failed as `network`. A redirect is still never followed: it comes back as its own 3xx answer and fails the read as `http` with that status, where it used to fail as `network`. `PreviewFetchFunction` passes `redirect: 'manual'` in its `init`, so a custom `fetch` sees the mode. `cache: 'no-store'` stays; workerd accepts it from compatibility date 2024-11-11.
- 8b779de: The `payload-session` strategy no longer follows a redirect from `/me`. Fetch followed it by default: on a hop to another origin it dropped the cookie but read the answer there, and a user in that answer was authorized as the editor. The check now asks for `redirect: 'manual'` and refuses a 3xx answer as `unavailable`, a redirect within the same origin included, as the draft reads already do; `serverURL` has to be the origin Payload answers on. `'manual'` rather than `'error'`, because Cloudflare's workerd rejects `'error'`. A custom `fetch` receives `redirect: 'manual'` in its init.

## 2.4.1

### Patch Changes

- df05517: `next` is no longer a peer of the package. 2.4.0 declared it as an optional peer for `payload-live-preview/nextjs/client`, and pnpm links an optional peer into every project of a workspace once one project there installs it: a project without Next.js got a copy of `next`, and `pnpm deploy --prod` of one with React and this package came to 339 MB instead of 23 MB. Next.js resolves the entry's `next/navigation` import to the app's own installation, with Turbopack and with webpack, so nothing else changes. A Next.js canary still installs beside the package.

## 2.4.0

### Minor Changes

- bc7f606: The package now ships the client navigation code that the Next.js, SvelteKit and Nuxt guides had a project copy. In Next.js, `<LivePreviewNavigation />` from `payload-live-preview/nextjs/client` goes into a layout that stays mounted. It reports committed App Router navigations to the runtime and lends the route strategy `router.refresh`. It brings its own Suspense boundary. In SvelteKit, call `livePreviewNavigation({ afterNavigate, invalidateAll })` from `payload-live-preview/sveltekit/client` in a layout. It skips SvelteKit 3's shallow `goto`. The Nuxt module registers the client plugin itself, so a Nuxt project writes nothing; `livePreview: { navigation: false }` turns it off. A project that still has the guide's `plugins/payload-live-preview-navigation.client.ts` keeps that file in charge and is told once in development that it can delete it. The copied code (20 lines for Next.js, 16 for SvelteKit, 29 for Nuxt) keeps working. `next` is a new optional peer with the range `*`. npm's peer check leaves a canary such as `16.5.0-canary.39` outside a range like `>=15.5.0`, and `npm install next@canary` beside the package would end in ERESOLVE. Supported are Next.js 15.5 and 16.
- a121563: What 3.0 changes now says so once in development, never in production, and only where a project would notice the difference. The browser notices read `process.env.NODE_ENV`, which the bundler replaces, so a production build carries neither their code nor their text. A hook or `createDocumentSession()` without `document`, or without `timeoutMs`, says so in the browser. So does a hook with a `locale` that merged an update naming none, and a `new OriginDetector()` that trusts the referrer by default. An adapter or `generateInlineScript()` without `mergeTimeoutMs` says so on the server. `livePreviewScriptProps()` without `delivery: 'asset'` names the bytes of runtime it put into the page, because 3.0 removes inline delivery from it; `await LivePreviewScript()` and `delivery: 'asset'` stay. It is marked deprecated for that use. The Astro integration without `mode` names the inline and loader sizes for the project's own options, because 3.0 makes `loader` the default. The new hook option `requireLocale: true` leaves an update without a locale alone, which is what 3.0 does for every hook with a `locale`. For the merge deadline 3.0 adds, a measurement against Payload 3.92.1 proposes 10 000 ms. Until then any value, or `0` for none, turns the notice off.

## 2.3.2

### Patch Changes

- c0ceb8f: `DocumentSession` from `payload-live-preview/core` is an interface now, so TypeScript refuses `new DocumentSession()`. Since 2.3.0 the published declarations offered the class behind `createDocumentSession()` as a value, though no entry exports it: such code compiled under strict ESM and CommonJS settings and then failed at runtime, as an import of an export that does not exist or as `DocumentSession is not a constructor`. The declaration bundler had written the class out as a value although the source exported it with `type`. `createDocumentSession()` and `DocumentSession` used as a type are unchanged; `typeof DocumentSession`, which named the missing constructor, no longer compiles.

## 2.3.1

### Patch Changes

- be4604c: `createDocumentSession()` accepts a document typed by an interface, such as the types `payload generate:types` writes. Its `Record<string, unknown>` constraint rejected those with TS2344, though `DocumentSession` itself takes them.
- 4f7d609: An image binding takes a path with a space in it again. Since 2.3.0 `/media/my photo.png` was refused as if it were alt text and the old image stayed; 2.2 wrote it and the browser encoded the space. A string now names an address when it starts with `/`, `./` or `../`, ends in an image's file extension, or holds a `/`, `.` or `:` and no whitespace. A bare word such as `hero` stays text, as it could be a name or an id: write `./hero` for a relative path.
- ac2bb76: A merge that passes `timeoutMs` or `mergeTimeoutMs` now reports the deadline when `fetch` rejects as it is aborted, which most do. The hook's `error` said only that the operation was aborted. The merge itself ended correctly before too.
- e7ef01e: An image from Payload 4's sharp transformer gets its `srcset` back. The transformer writes WebP variants of a JPEG original, and the rule that keeps one format in a `srcset` dropped them all, so the browser only had the original. When no size has the format the element shows, the sizes of its shape are offered. Measured on a real upload under 4.0.0-beta.6.
- e7ef01e: Choosing another image for an `<img>` in a `<picture>` now always removes the `<source>` elements. When the new image had a size of the name the element had kept, the sources stayed, and a browser that picked one went on showing the old image.

## 2.3.0

### Minor Changes

- d6007ba: `BindOptions` takes `format`, `text`, `strategy`, `dependsOn` and `anchor`, and `previewBindingsFromLocals()` is public. A gated binding could not carry these, so a page wrote them beside the binding, where they stayed behind when the gate closed. `anchor: true` writes `data-payload-boundary`, the gated form of an anchor for a field that may be empty.
- 9630b17: `pll doctor --header-env <var>` adds a header to the preview request from the environment variable `<var>`, which holds the whole `Name: value` line; repeat it for more. With `--header`, the shell puts the value into the doctor's command line, which every user of a Linux host can read in `/proc/<pid>/cmdline` while the doctor runs. The environment, `/proc/<pid>/environ`, is readable by the doctor's owner and root only. An unset variable, or a value that is not `Name: value`, is a usage error, and the value is never printed.
- e359388: `createDocumentSession()` is exported from `payload-live-preview/core`, as `@beta`, and the SvelteKit guide has a store recipe on it. The session behind the React and Vue hooks needs no framework, but a Svelte component that renders from a document had no way to reach it. The options guide now says that every option in its table is Stable, and the bindings guide says what to do about a conditional element, a choice between two fields, and a field with no translation.
- be0ec47: `useLivePreviewDocument()` from `payload-live-preview/react` and `payload-live-preview/vue` takes `timeoutMs`, a deadline for the merge request. Without one, a merge whose server never answers stays in flight: measured for ten simulated minutes, the hook kept `isLoading: true` and `status: 'idle'` with no `error`. With `timeoutMs`, the merge is aborted when the deadline passes, the update reports `status: 'unavailable'` with an `error` that names the deadline, `data` stays the last good document, and an answer that comes later is not read. A newer update gets its own deadline. The option is off by default, so nothing changes for a hook that does not set it.
- cc9369e: A page can say when it has hydrated. `hydration: 'manual'`, on the adapters and `generateInlineScript()`, holds the runtime's first write until the page calls `markHydrated()` from `payload-live-preview`, so the write lands on markup the framework keeps. The Next.js, Nuxt and SvelteKit adapters read a trace their framework leaves, and any other host had no wait at all; on an adapter the value replaces the wait it sets itself. The call may come before the runtime has loaded, and a later one changes nothing. After five seconds without it the runtime starts anyway and reports `LP0607`, as the other waits do. `inspect().hydration` reports `mode: 'manual'`. Nothing changes for a page that does not set it.
- 543d3fd: `internalLinkPattern` gives a Lexical internal link the site's route, such as `/{locale}/{slug}/`, on the adapters, `LivePreviewClient`, `generateInlineScript()` and `lexicalToHtml()`. The live write made every such link `/<slug>`, without a locale prefix or a trailing slash and with no way to change it from an adapter, so it pointed somewhere else than the server's own link. A document's own `url` still wins, and with no pattern, or a placeholder that has no value, the link stays `/<slug>`.
- 9e931d5: A project on Payload 2 now hears in development that 3.0 ends Payload 2 support. The runtime and `useLivePreviewDocument()` warn once when the first update with `fieldSchemaJSON` arrives, which only Payload 2 sends. Where `NODE_ENV` is readable the warning follows it; elsewhere, such as an inline script, it appears on `localhost` and `127.0.0.1`. The lean inline profile leaves it out. Behaviour on Payload 2 does not change, and every 2.x release keeps supporting it.
- 9917741: The config plugin from `payload-live-preview/plugin` takes `order`, and its path resolvers and `fallback` may be `null`. `order` sets the plugin's position in Payload 3 and 4, which sort plugins by it; without the option the plugin has no `order`, as before, and Payload 2 ignores it. `null` means a document has no preview: in Payload 3 and 4 a saved document then has no toggle and no frame. Keep to strings on Payload 2, whose callback type accepts no `null`. The returned plugin now carries `slug: 'payload-live-preview'`, which other plugins can look up in `config.plugins`.
- 0176da1: `routeStrategy: 'after-save'`, and `routeAfterSave` on `LivePreviewClient`, hold a route render until Payload reports a save. Before the save a GET shows nothing the editor typed, so a page without autosave paid one server render per unbound edit for no change. The revision reports that it waits for the save, and after the save the route renders once.
- 8b3abcd: The DOM runtime takes `mergeTimeoutMs`, a deadline for the merge request `serverURL` makes, on the adapters, `generateInlineScript()` and `LivePreviewClient`. Without one, a merge whose server never answers leaves its update unshown: measured for ten simulated minutes, the page kept what it showed, with `inspect().revisions.display` at `pending`. With `mergeTimeoutMs`, the merge is aborted when the deadline passes, the runtime renders the raw values and reports the shortfall, as it does for a merge the server refused, and an answer that comes later is not read. The option is off by default, so nothing changes for a page that does not set it.
- 8a8773a: `useLivePreviewDocument()` from `payload-live-preview/react` and `payload-live-preview/vue` takes a `document` option, `{ collection, id }` or `{ global }`, with an optional `locale`. A hook given one merges only the updates for that document. An update for another document no longer starts a request, aborts the merge in flight or replaces the data: before, a second hook started from `pages/2` showed `pages/1` after the admin's first update for `pages/1`. An update that does not say which document it is for is left alone as well, with one warning per hook in development; Payload 2 sends no collection or global slug, so leave `document` out there. A changed `document` replaces the session, like the other options. Without `document` a hook follows every update, as before.
- 2eda553: SvelteKit 3 and Nuxt 4 are supported. CI has run the SvelteKit example migrated to SvelteKit 3.1.1 and the Nuxt example in Nuxt 4.6.3's `app/` layout on every push since 2026-10-30, against the mock admin and from the real admin in Chromium, Firefox and WebKit, on their development servers; the package needed no change for either. The compatibility table lists both, and `quality/compat-matrix.json` has their rows. The production jobs still build the SvelteKit 2 and Nuxt 3 examples. Nuxt 3 keeps working and stays outside official support since its end of life on 31 July 2026.

### Patch Changes

- 1d34ae3: Astro's `PreviewBoundary` and `RichText` write no `data-payload-*` on a response `authorizePreview` did not authorize. They wrote the attributes on every response, so a page behind the middleware published its field names to every visitor although `bind()` and `createPreviewBindings()` withheld them. The element stays. A prerendered page, or a page outside the middleware, has no request to decide for and keeps the attributes.
- dd5728b: `pll-codegen` follows a field factory in the project: `slugField()`, `linkField()` or `...seoFields()` to the fields they return, and `fields.map(wrapper)` to the fields it wraps. It reported or skipped these, so a schema built with factories came out with holes, and `pll-codegen annotate` then took the missing fields for ones the schema does not have. A function whose body decides, or one from a package, is still reported rather than guessed.
- 0176da1: `LP0204` says once, in development, when a page that left `subfieldCoverage` alone has a path no binding names and a binding elsewhere in its group covers it. An edit there changes nothing on the page today, and 3.0's default `'declared'` makes it refresh the route. Setting the option either way ends the note.
- f68b25a: `pll doctor` reports `LP0711` for an element that carries `data-payload-format`, `data-payload-type` or another attribute that means something only beside `data-payload-field`, and has no field. The runtime reads them only on a bound element, so such a typo stayed silent.
- 995c334: The `image` and `upload` renderers read Payload 4's `variants` as they read `sizes`, and an `<img>` in a `<picture>` shows the image the editor picked. Payload 4 names an upload's resized copies `variants`, so the live `srcset` had none of them and a size the template chose was lost. The server's `<source>` elements kept winning over the new `src`, so a changed or cleared image stayed the old one; they are removed once the image is no longer the one they were drawn for.
- fc20931: An edit to a Lexical block with no renderer goes to the fragment or route strategy (`LP0411`). The write keeps the markup the server drew for such a block, and a changed caption stayed the old one on the page while the live region said the change was applied. Text typed around the block still leaves it alone, and a relation the merge populated does not count as an edit.
- fc20931: A binding on an index path goes to the fragment or route strategy (`LP0411`) when another row now stands at its position, going by the rows' `id`. The patch moved the title into the first element, and the image and other markup without a binding stayed with the old row. Rows without an `id` are not judged, and the lean profile, which has no strategies, leaves the check out.
- c555bad: `revealEditedField` opens a closed `<details>` around the edited field. A closed one lays nothing out, so the scroll went nowhere and the edit stayed out of sight. The reveal keeps its rule: a section the editor closes again stays closed while they type on in the same field.
- fc20931: `LP0412` also covers a `select` or `radio` binding that prints its value as text. Payload sends the option's value, so `Long label` became `long-value` without a word; the warning names both readings and the two ways to keep the label. A real `<select>` or radio button holds the value itself and is not reported.
- b478b9f: The plan for 3.0 now names five more changes, so they are known before the release. A hook has to name its `document`, a merge gets a default deadline, Node 22 becomes the floor, and the `payload` peer range becomes `^3 || ^4`, with Payload 5 arriving in a 3.x minor. No framework major leaves with 3.0. Nothing changes in 2.x. These are entries 26 to 30 of the ADR 0007 ledger; docs/migration.md says how to prepare for each.

## 2.2.2

### Patch Changes

- 53b9bf2: An authorized preview is sent with `Cache-Control: private, no-store` and `Vary: Cookie` even when the adapter injects nothing and manages no CSP. The Astro, Next.js, SvelteKit and Nuxt adapters marked a response private only when they injected the runtime or merged the CSP, so with `autoInject: false` and `manageCsp: false` an authorized response kept the application's cache headers, although its page may render drafts with the verdict's `payloadHeaders`. A refused request and a request without preview intent still keep the application's headers.
- ffb2233: The CSP merge under `manageCsp: 'full'` keeps what a page's policy allowed for scripts when that policy has no `script-src`. A browser then takes scripts from `default-src`, but the merge set `script-src` to the runtime's own sources alone: a policy of `default-src https://cdn.example.com` became `script-src 'self' 'nonce-…'`, which blocked the CDN and allowed the page's own origin. A fetch directive the merge adds now starts from the value it falls back to (`script-src-elem` and `style-src-elem` from `script-src` and `style-src`, `frame-src` from `child-src`, `worker-src` from `child-src` and then `script-src`, each finally from `default-src`) and adds to it. A policy that already has the directive, or has no `default-src`, merges as before.
- 210c420: An adapter refuses at startup an entry of `allowedOrigins`, `frameAncestorsExtra` or `scriptSrcExtra` that holds `;`, `,` or a control character, and so does `buildLivePreviewCsp()` from `payload-live-preview/nuxt` when it builds. The entries went into the CSP header as written, so `'https://embed.example.com; script-src *'` ended `frame-ancestors` and added a `script-src` of its own. The values come from configuration, not from a request; an entry with several space-separated sources still works.
- 40c9aa0: `payloadHeaders` on an authorized preview context is no longer enumerable. It can carry the editor's HttpOnly `payload-token` cookie, and the adapters publish the context on `locals` and `event.context`, so `JSON.stringify(locals)`, a log of the context or a page that returned it to the browser wrote the cookie out. `JSON.stringify`, a spread, `Object.keys` and `util.inspect` now leave it out; reading `context.payloadHeaders` by name, as a draft read does, is unchanged.
- ba0db57: `sanitizeHtml()` checks the URLs of attributes that `additionalAllowedAttributes` re-admits. It checked only `href`, `src`, `cite` and `poster`, so an option that re-admitted `formaction`, `action` or `ping` kept a `javascript:` value: `<button formaction="javascript:…">` came through unchanged when form controls were allowed as well. `action` and `formaction` are now removed when `isSafeUrl` refuses them, and a `ping` goes when one of its space-separated targets does. The built-in lists admit none of the three, so output without that option is unchanged.
- b3ca05d: The `payload-session` strategy asks `/me` once, not twice, for a token Payload refuses, once it has seen that the endpoint needs the origin. Each such refusal used to cost a cookie-only request and a retry with the origin: an invalid or expired cookie, and on Payload 3 every signed-in user of another auth collection, on every page that checks the session. After the origin has found a user, the strategy sends it from the first request to that `/me`, keyed by endpoint so the per-request strategies of the framework recipes share it. At most once a minute it tries the cookie alone again and goes back to it when that finds the user, so a CMS rolled back to accept the cookie alone is noticed. A CMS that accepts the cookie alone is not remembered and keeps two requests for a refused token; an explicit `origin` makes it one.
- 988bc66: The `strict` default warns once when it accepts an `http:` admin origin only because `NODE_ENV` is not set. It requires https admin origins outside development, and an unset `NODE_ENV` counts as development, so a production server started without it, such as `node build` from SvelteKit's Node adapter, accepted `http:` origins without a word. Nothing else changes: a server with `NODE_ENV=production` still refuses them at startup, and one with `NODE_ENV=development` still accepts them silently.
- 4663161: The `signed-token` strategy refuses a correctly signed token that claims to live longer than an hour, as `'invalid'`. `issuePreviewToken` caps `ttlMs` at one hour, but verification checked only that the token had not expired, so a token minted elsewhere with the same secret could be valid for a year. Every token this package issues, in any 2.x release, stays within the hour and verifies as before.

## 2.2.1

### Patch Changes

- 7434bd2: `pll-codegen annotate` and `livePreviewAnnotate()` bind a field only on a variable the same file already binds a field of by hand. The scan dropped the variable a field was read from and matched the rest against every collection and global at once, so a card's `{post.title}`, a footer's `{settings.tagline}` or a figure's `{media.caption}` became a binding to the previewed document, and with `--write` every keystroke in the page's title would have been written into the card. On four sites, 16 of the 17 bindings it proposed were wrong, most of them of this kind. A hand binding, `<h1 data-payload-field="title">{page.title}</h1>` or `{...preview.bind('title')}`, now says `page` holds the document, and the other fields printed from `page` are bound when one collection or global has them together with the hand-bound ones; everything else is reported with the reason. To move, bind one field of each document variable by hand and run the annotator again.

  An element already bound by a `bind()` or `bindByPath()` spread is no longer given a second, ungated `data-payload-field`, and an element that spreads attributes the scan cannot read is reported instead of bound.

- ff373ce: `pll-codegen annotate` exits with `2` when the config yields no collection and no global, as `pll-codegen` does, and prints the extractor's warnings. It used to scan anyway, report every real field as one the schema does not have and exit `0`, so a config it could not open, or one that reaches its collections through a path alias, looked like templates with nothing to bind. A path alias still reads as empty there, because the subcommand takes no tsconfig; the message says so. Exit code `2` is new for this subcommand: a script that treated every non-zero exit other than `3` as a crash now sees it for a config it cannot read.
- 3c66d6a: `pll-codegen annotate` and `livePreviewAnnotate()` report an `<a>` and a `<title>` instead of binding them. An `<a>` binding writes the value into `href` as well as the text, so the first message would have pointed a labelled link at its label and dropped the `mailto:` of an address; the head belongs to the route strategy, and a title there usually carries more than the field. `<script>`, `<style>` and HTML comments are no longer read as template, and neither is Astro frontmatter in `pll-codegen annotate`, which the plugin already skipped: their content gave report lines and could be annotated, a string of markup in a script included. The plugin's refusals now carry the line in the file rather than in the template after the frontmatter.
- 7b2c2b4: The README, the guides and the npm description now say what the package does. Two React or Vue hooks on one page keep their own state, requests and errors, and both follow the document the admin sends; the docs had promised each its own document. The server-side rich-text recipes pass a document for each render with `requireDocument: true`, and the README has a table of who renders each part of the preview and from which data. New sections cover bindings inside fragment components, Payload in the same Next.js app, `trailingSlash: 'always'`, Payload 4's per-locale status, plugin `order`, line breaks in text fields, the merge request's missing deadline, the route render's head sync and the attributes a morph removes. `pll doctor` examples that carry a credential run `node_modules/.bin/pll` with the token in an environment variable, because npm 12's `npx` prints the command line.
- 3b37b8c: `pll doctor` counts binding and owner attributes in start tags only. It matched `data-payload-field=` anywhere in the visible markup, so a page that shows `<h1 data-payload-field="title">` as a code sample was told it serves binding attributes to anonymous visitors (`LP0704`: three on a page that served none), and a sentence that names `data-payload-owner` counted as an owner marker (`LP0706`). `LP0707`, the error that a preview response gives the runtime nothing to write into, no longer fires on a page whose edits arrive through `data-payload-fragment` boundaries: pages with 8 and 14 boundaries and no field binding were told that no edit could ever be visible.
- ee5c737: A rich-text value whose nodes are all empty paragraphs, the shape an emptied Lexical editor holds, counts as empty, as `null` does. Such a value kept a `data-payload-boundary` anchor visible, and the built-in `richText` renderer wrote `<p></p>` into the element, so a `:empty` rule on it stopped matching. The anchor now gets `hidden` back and the element is emptied; a project `renderRichText` still receives the value and decides what it shows.
- 6039093: A binding follows a `data-payload-format` or `data-payload-locale` the page changes after it has loaded. The format was read once, when the binding was found, and the mutation observer did not watch it, so a template that switched `number:0` to `number:2` on the element it kept went on writing `12`. Under `skipUnchanged`, on by default, a binding was also skipped while its value stayed the same, though the new format, its own new locale or a new message locale would write it differently. The observer now watches `data-payload-format` on a bound element, and the next message writes the value again when the format or the locale changed. The same applies to what a page declares it accounts for: a changed `data-payload-covers`, a `data-payload-depends` on a boundary or route marker, or an element with `data-payload-covers` added or removed now counts on the next edit, where before an edit the page no longer covered could be dropped.
- 2639523: The `ready` handshake no longer guesses localhost ports where the browser names the frame's parent. With localhost matching on (development), it went to 24 localhost origins besides the configured ones, and each wrong one is a console error in the admin ("Unable to post message to …"). Where `location.ancestorOrigins` names the parent (Chromium, WebKit), the handshake goes to the configured origins and to that parent if it is a localhost origin; Firefox, which names none, keeps the ports. On a page above `visibilityGateThreshold`, an empty-field anchor (`data-payload-boundary`, `PreviewBoundary`) that is hidden or has no size is written at once: the gate held the write until the anchor scrolled into view, which a hidden element never does, so a field that was empty or emptied and typed again stayed away. LP0203 no longer names the page metadata of a join field (`events.hasNextPage`), which is not a field of the edited document.
- 11519e9: The `image` renderer writes the picture the element shows. Any string became `src`, so alt text, a document id or a number bound to an `<img>` broke the image; a string that names no address (whitespace in it, or no `/`, `.` or `:`) is now left alone and counts as a value the renderer cannot write (`LP0411`), as a bare relation id already did. An `<img>` whose `data-payload-alt` names its own field gets the value as its `alt` and keeps its `src`. The rebuilt `srcset` mixed every size, crops of other shapes, other formats and two candidates of one width included, and `src` became the original. Now `src` stays the size the template chose (and the same size of the next image the editor picks), and the `srcset` holds only the sizes of that picture's shape and format, one per width. Applies to `upload` on an `<img>` as well.
- 8d93a77: The compatibility list and the guides name Payload 3.92.1, the version the real-admin tests now run against, in place of 3.92.0. Documentation only; the package code is unchanged.
- f5d697d: A rich-text write keeps the wrapper a template puts around the field (`<div class="prose">`) when the document has a single element. The wrapper was recognized only beside two or more rendered elements, so a one-paragraph value replaced it, and the typography its class carries was gone until the page reloaded. A single element of the wrapper's own tag, or an unrendered block's placeholder, is still paired in place, since it may be the block the server drew.
- 58306a5: The route strategy renders for changes the editor made, and for every change a route-bound element names. A route-bound element on a path inside a field (`data-payload-strategy="route"` on `layout.1.note`, a `<head>` binding of `meta.title`) never asked for a refresh, because the planners compared its path with top-level field names; it now asks when its field changes, and under `subfieldCoverage: 'declared'` only when the value at the path changes. Under `'declared'` with a merge, a keystroke rendered before the merge answered compared an upload's id with the document the previous answer held, called the upload changed and refreshed the route while the editor typed beside it; an id and the document it names now count as one value, and LP0203 names the upload rather than the fields of its document. The first message after `refreshAfterNavigation()` no longer refreshes the route it lands on: a field the new route does not bind is rendered once Payload reports the next save. A field bound inside a fragment boundary that does not depend on it is patched without LP0806 claiming that no fragment handler is configured.
- 5304b77: `sanitizeHtml()` sanitizes with a linkedom document. It parsed into a `<template>`, cleaned `template.content` and wrote the template back, but linkedom's `content` is a copy of the template's children, so the template still held the parse: with a linkedom document every call returned its input unchanged, event handlers, `<script>`, `javascript:` URLs and `style` included. This affects every release from 1.0.0 when linkedom's document was passed to `setSanitizerDocument()` or set as the global `document`, and from 2.1.0 also when it was passed as `{ document }`, which `lexicalToHtml()` and the Astro `RichText` component's `document` prop hand on. `lexicalToHtml()` escapes the values of its built-in nodes itself, so there only markup from custom node renderers came through unsanitised. jsdom, happy-dom and browsers were not affected. The sanitizer now reads `content` once and writes the nodes it cleaned through an element of their own document; when there is no such element, or it does not end up holding them, the call throws `SanitizerEnvironmentError` instead of returning anything. With jsdom the output is unchanged, byte for byte, on the XSS corpus and 30,000 generated inputs under every policy, and so is the output in Chromium, Firefox and WebKit.
- 6c4ec60: A text binding whose element already reads the value is left as the server drew it. The first message rewrote every bound text, though its words had not changed, and so dropped markup the server put around them, such as a `<span lang>` around a phrase, with `data-payload-text` set; without it the element was refused with `LP0402` and handed to a server as an unfaithful patch on a connection with no edit. The renderer now writes nothing when the element's trimmed text is the trimmed value.
- 02571fb: An element the runtime cannot patch faithfully (`LP0402`, `LP0411`) is escalated again when a later revision brings a new value for it. It used to be handed to the fragment or route strategy once per element and never again, so after the first edit of, say, a heading that holds a `<span lang>`, later edits stayed out of the preview even after the save. A new value is now handed over again, at most once a second per element; never with the value it was last handed over with, because the re-apply after a route render gives that value to the renderer again. `LP0411` is still said and `inspect().fidelity.unfaithful` still counted once per element; `escalated` counts every handover, so it can now pass `unfaithful`.
- 0246865: A Lexical block with no registered renderer keeps the markup the server drew for it when an edit adds or removes a paragraph. The rich-text write pairs the live elements with the rendered document by position, and gave up on the whole level as soon as the child counts differed, so typing a new paragraph replaced a server-rendered `<figure>` with the empty placeholder (`LP0413`). The pairing now walks in from both ends and stops at two elements that cannot be one node, two tags, or a placeholder against an element of a tag the document renders beside it.

## 2.2.0

### Minor Changes

- a4d939e: The adapters accept `disableVisibilityGate` and `visibilityGateThreshold` and pass them to the inline script. Until now both options existed only on `LivePreviewClient` and `generateInlineScript()`, so a page served through an adapter with more than 50 bindings held its off-screen writes until they were scrolled into view, and nothing in the adapter options could change that. `pll doctor` now judges `LP0705` against the threshold the served script sets, and reports nothing when the script turns the gate off. `generateInlineScript()` now refuses a numeric option that JSON cannot write, such as `visibilityGateThreshold: Infinity` or `NaN`, instead of writing it as `null`, which the runtime read as unset; for the threshold the error points to `disableVisibilityGate: true`.
- 7e21047: `pll doctor` reads the options of a page that starts `LivePreviewClient` itself. Such a page has no inline script to read, so `--v2` reported the configuration as unreadable, and `LP0705` judged the page against the default visibility gate even when it had raised the threshold. The doctor now also reads a `<script type="application/json" id="__LIVE_PREVIEW_CONFIG__">` element whose object names the options as the client takes them. An option left out is read as the client's 2.x default unless the object sets `defaults: 'v1'`. The inline script still wins when a page carries both, and neither is read from inside an HTML comment. When a visitor's response carries only the element, `LP0710` says the configuration reached the visitor rather than the runtime.
- e12a6f7: The runtime asks Payload to fill in the uploads and relationships inside rich text on an element that declares no type. The writer renders a Lexical value as rich text whatever the element says, but the merge decision read only the element, so a rich-text field bound with `data-payload-field` alone was written from the bare IDs Payload's admin posts: an image inside the text was gone with the first edit, and a relationship read `#` and its collection. The decision now reads the value as well: a Lexical tree with an `upload`, `relationship` or block node, a link to a document, or a node the package does not know is asked for; a tree of paragraphs, headings, lists, quotes, code, tables and links to URLs is not, so typing plain rich text still costs no request. `data-payload-type="text"` keeps the value plain text and asks nothing. On a page whose rich text holds such nodes, typing now sends merge requests to Payload, coalesced the same way as for `data-payload-richtext`.

### Patch Changes

- 6bfe14d: LP0808 says what is missing on a page with a fragment strategy and no route strategy. When no `data-payload-fragment` boundary covers a field that fell short, the line said that no route or fragment strategy was configured, which sent the reader looking for a configuration that was already there. It now says that not all of the fields lie inside a boundary of this document, and names the two ways out: a boundary around them, or the route strategy.
- 5287b97: Payload 2.x support ends with payload-live-preview 3.0. Every 2.x release keeps supporting Payload 2 (tested against 2.32.3); 3.0 supports Payload 3.x and 4.x. Nothing changes in 2.x. The plan is entry 25 of the ADR 0007 ledger and a row under "Preparing for 3.0" in docs/migration.md; moving a site to Payload 3 is the migration.
- `payload` is declared as an optional peer dependency, `^2.0.0 || ^3.0.0 || ^4.0.0-0`, so a package index can read which Payload versions this release works with. Until now the only Payload name in the manifest was a development dependency on `@payloadcms/live-preview`, which package indexes listed as "3.88.0+". npm does not install an optional peer; a project that has Payload installed outside that range, such as 1.x, gets npm's `ERESOLVE` error (measured with npm 12.0.2).

## 2.1.2

### Patch Changes

- 477f367: The compatibility list and the guides name Payload 3.92.0, the version the real-admin tests now run against, in place of 3.90.2. The nightly protocol watch follows Payload 4's `beta` tag instead of `canary`, which stopped at 4.0.0-canary.39 when the betas began, and installs `payload@beta` into the admin fixture as a soft-fail early warning. Documentation only; the package code is unchanged.
- 83170e0: A route refresh shows a field no binding covers once the document is saved. The refresh asks the server again, and the server renders the saved document, so the field keeps its saved value; nothing asked again after Payload saved, and the edit stayed out of the preview until the next change in the form. When the route was last rendered from the saved document for a revision, the runtime now renders it once more when Payload reports the save (`payload-document-event`, after every save, the autosave included), and reapplies the current revision on top. A second save with nothing new in between renders nothing more.

## 2.1.1

### Patch Changes

- 0465371: The guides are brought in line with the 2.1.0 code. The fragment guide names the Astro jobs that run on every push, the host router refresh (`registerRouteRefresh()`, `<LivePreviewRouteRefresh>`), the 404 and 403 answers of the endpoint, the 64-character id limit and the diagnostics `LP0807` to `LP0810`. The options reference names the options of `useLivePreviewDocument()`, `withLivePreview()` and `createFragmentEndpoint()`. The Next.js guide no longer says that `manageCsp: 'full'` covers the asset bootstrap: the nonce it writes into the header never reaches the layout's script. The React guide says which option changes start a new session, the deployment guide names `/plugin` for the Payload side of a monorepo, and the testing pages carry the current mutation ceilings, tree-shaking budgets and advisory counts. The README's local release checks are dated to the run on the published 2.1.0 archive. Documentation only.
- 69a9aa0: The Next.js middleware no longer blocks the preview under `manageCsp: 'full'`. In `proxy.ts` it receives `NextResponse.next()`, which has no body, and the layout renders the script without ever seeing the middleware's nonce; the `script-src` nonce it wrote was carried by no element, so the browser blocked the preview script and Next's own inline scripts with it. A response the middleware cannot inject the script into now keeps `frame-ancestors` only, and the middleware warns once in development. A response it does inject into still gets the nonce. To manage `script-src`, keep it in your own policy and pass its nonce to `LivePreviewScript`.
- 81de640: The compatibility list names Payload 4.0.0-beta.4, a pre-release, and states what a one-off measurement of the config plugin against its real admin covered and what it did not. Documentation only; the package code is unchanged.
- d7f1906: The framework guides show the config plugin as the way to point the Payload admin at the site. The Astro guide's step 4 named only the lower-level `buildLivePreviewUrl()` helper, and the Next.js, SvelteKit, Nuxt, plain HTML, React and Vue guides had no Payload step at all. Each now has the plugin and names the three cases that still need the helper: a document without a route, another plugin that sets the Live Preview URL, a signed token in the URL. Documentation only.

## 2.1.0

### Minor Changes

- 1b64269: Astro ClientRouter navigation now rebuilds live-preview bindings after an `astro:after-swap` / `astro:page-load` commit and locally reapplies the last accepted unsaved document. The initial page-load signal is ignored because it is not a router commit. A later navigation supersedes work owned by the route being left before the replay begins; a `ready` handshake remains best effort rather than the source of the replay. An `<astro-island ssr>` now receives the current snapshot after Astro removes its hydration marker instead of losing the event before its component listener exists.
- 1b64269: Astro's `mode: 'middleware'` and the Nuxt module can now run under the strict default. Both serialize their options into the build, so they could not carry the `authorizePreview` function and needed `defaults: 'v1'` or `strict: false`, which delivers the runtime on client-controlled intent alone. The new `authorizePreviewModule` option names a server module whose default export is the hook; the generated middleware or Nitro plugin imports it. A path beginning with `./` is relative to the project root, a package or alias specifier is passed to the bundler unchanged, and a path outside the project is refused. If the module's default export is not a function, the server says so when it loads. With a reference the Nuxt module also registers the server handler, so a page reads the decision on `event.context` while it renders. The guides now lead with this setup.
- 1b64269: Fragment endpoints accept an optional `limits.totalTimeoutMs` across body reading, authorization, props and rendering. Props and renderers receive `FragmentRenderInput.signal`; authorization receives a following request signal, and Payload-session checks forward cancellation to their `/me` fetch. The endpoint discards late results, releases its timers and listeners, and stops before the next phase after cancellation. Existing per-phase timeouts keep their defaults. Cancellation remains cooperative and does not replace host execution or concurrent-request limits.
- 1b64269: Add opt-in `scope.payload` document capabilities to verifier contexts. Shared fragment endpoints check document identity before rendering; `definePreview` checks the Payload API base, document, locale, depth and expiry before forwarding headers and validates the returned identity. Scoped collection reads require the new direct `id` form, without `where`. Existing unscoped contexts keep their query behavior. Read configuration is captured once, and verified headers win case-insensitively. See the authorization guide and ADR 0006 §5c; no session store or token-format change is included.
- 07f2d9c: Add the `data-payload-morph` attribute to opt custom elements into live-preview updates of host attributes and server-rendered light DOM. The attribute must be present on both the current element and the newly rendered element; its value is ignored. Compatible hosts retain their identity, while shadow roots and protected descendants remain untouched.
- 1b64269: What 3.0 removes now says so while it still runs. `isPreviewRequest()`, `hasPreviewIntent({ adminOrigins })`, `setSanitizerDocument()`, `onUnboundChange`, the `signed-token` replay store `{ isUsed, markUsed }` and `defaults: 'v1'` each warn once per process in development, never in production, and name what replaces them. `pll migrate` gains two codemods: `rename-on-unbound-change` turns `onUnboundChange: 'route'` into `onUnfaithfulPatch: 'escalate'`, and `expand-defaults-v1` writes the rows `defaults: 'v1'` stands for into the options, with the same values. `isPreviewRequest` is now a function that calls `hasPreviewIntent` rather than the same value. Nothing is removed; "Preparing for 3.0" in docs/migration.md lists each change (ADR 0026).
- 1b64269: Framework islands inside Astro fragments now hydrate and follow unsaved revisions. `resolveIslandModule` from `payload-live-preview/astro` gives a fragment container the client module URLs the build emitted, and `livePreview()` writes that table into the server build; an unknown module fails the render instead of sending a source path. The morph keeps an `<astro-island>` that still renders the same component and hands it the rendered props through Astro's own handoff, so framework state survives; a different component or changed slot content is replaced, and an island a revision removes releases its framework root. `MorphOptions.retainBoundary` (beta, `/structural`) lets a coordinator decide boundary pairs; the package's fragment, route and structural coordinators hand in the exported `retainIslandBoundary`, and a direct `morphElement` call without it behaves as before. `LP0809` reports an inserted island the page cannot start. Needs Astro 4.16 or later; `astro dev` is not supported yet.
- 1b64269: A fragment's `props` receive `locals`: what the framework's own server code put on the fragment request, as a page's `load` sees it on the page request — Astro's `context.locals`, SvelteKit's `event.locals`, Nuxt's `event.context` (Next.js has none, so it is `undefined`). The endpoints pass it through when their wrapper is given it. The SvelteKit guide adds that a component a fragment renders must be imported by the page, so its scoped CSS is on the page before the first unsaved value needs it (ADR 0029).
- 1b64269: `lexicalToHtml()` takes `requireDocument: true`, and the `RichText` Astro component a `requireDocument` prop: without a sanitizer document the render then throws `SanitizerEnvironmentError`, as `sanitizeHtml()` does, instead of warning once and returning custom renderers' markup unsanitised. This becomes the default in 3.0. The warning of the lenient path now says so, and it and the sanitizer's error point to the per-call `document` rather than the deprecated `setSanitizerDocument()`. The migration guide gains a "Preparing for 3.0" section.
- 1d9c2b8: Add `limits.fieldDepth` to fragment endpoints with an integer range of 0 to 64. The default and hard ceiling remain 64; projects can require a stricter cap such as 24. Requests beyond that cap receive a distinct 400 response with the configured limit before authorization. Keep the contributor's nested Lexical table fixture as a regression for the existing default.
- 3e73f1a: A media document's relative `url` loads in a preview on another origin. Payload returns `/api/media/file/a.png`, a path on its own origin, unless its config sets `serverURL`; the `upload` and `image` renderers wrote it unchanged, so the preview asked its own server for the file and got a 404. With a `serverURL` the runtime now resolves that path, and every `sizes` candidate, against it, as Payload's admin does. Any other URL, and every URL without a `serverURL`, is written as before. `RenderContext` has an optional `serverURL` for custom renderers. Media inside rich text is written as delivered, as before; it loads only when Payload returns absolute URLs.
- 1b64269: The keyed morph takes its ownership rule as an option. `MorphOptions.boundary` (Experimental, `/structural`) names the subtrees the morph never enters; the package's rule — custom elements, islands, `contenteditable`, `data-payload-owned` — is the default and what the structural applier, the fragment strategy and the route strategy hand in. A supplied rule replaces the default; the now-Experimental `isMorphBoundary` export lets another coordinator extend the package rule instead of copying it. Compatible owned roots now stay untouched, while keyed owned elements with a different tag or namespace are replaced as ADR 0008 requires. The engine itself only pairs, edits and keeps focus (ADR 0008 §9).
- 1b64269: SvelteKit and Nuxt fragment handlers now observe Node HTTP/1 disconnects after
  upload and stop cooperative authorization, props and render work. An unread
  request body is paused so a timeout response can reach the client before the
  connection closes, while fully read requests retain keep-alive.

  Pass the complete SvelteKit event to its handler. In Nuxt, pass the H3 event as
  the optional second argument: `endpoint(toWebRequest(event), event)`. Existing
  one-argument Nuxt calls remain supported and use the Web request's signal.
  HTTP/2 and non-Node hosts retain their Web-signal transport behavior.

- 1b64269: Adapter-generated preview scripts for Next.js, SvelteKit and Nuxt now listen for the package's navigation-commit event. Each framework guide includes the required host-side bridge: it dispatches the event from the router's commit lifecycle and registers `router.refresh()`, `invalidateAll()` or `refreshNuxtData()` for route escalation. The package does not import those routers or install the bridge automatically.

  After a commit, the runtime rebuilds its bindings and locally reapplies the last fully accepted editor document. It still sends one best-effort `ready`, but correctness no longer depends on the admin answering it. SvelteKit data requests are authorized against `event.url`, so a path-bound preview stays authorized when the client router requests its internal `__data.json` URL.

- 10dbdeb: Next.js 15.5 is supported next to 16. The `next-matrix` job installs `next@^15` into the Next.js fixture on every push and runs the Next.js cases of the default suite, the webpack production suite and the base-path suite in Chromium; the README lists the version it ran, and `npm run compat:check` keeps the list and the workflow's matrix the same. 2.0.x failed on Next.js 15 because the script component and the fragment endpoint loaded `react` through computed imports, which 2.1 replaced by literal ones. Earlier 15 minors are not claimed (ADR 0031).
- 1b64269: Nuxt fragments: a component that throws while rendering now fails the render in production as it does in development, so the runtime patches the boundary; Vue's production build had answered an empty fragment, which emptied it. `fragmentComponentPlugins(vue, { srcDir })` from `payload-live-preview/nuxt-module` replaces the hand-written Nitro plugin setup: it hashes scope ids from the directory Nuxt's own build uses, so scoped styles reach fragment content on Nuxt 4's `app/` layout, and it keeps component CSS out of the server bundle, where it broke the build. The module exposes `getMeta()`, so `livePreview` type-checks in `nuxt.config.ts`. The Nuxt guide says that Nuxt 3 is past its end of life and no longer supported officially (ADR 0030).
- 1b64269: Add `payload-live-preview/plugin`, a structural Payload 2.32.3 and 3.x config plugin. It installs one shared live-preview URL callback, merges mapped collections and globals into the root lists, preserves or explicitly replaces root breakpoints, and refuses competing URL callbacks already present when it runs. Authentication stays at the server boundary; the plugin accepts no signing secret or token option.
- 1b64269: The `payload-session` strategy retries a cookie-only `/me` response with `user: null` once with the origin of `serverURL`, within the existing timeout. This lets Payload 3.89 verify the session when its CSRF list is configured while preserving working Payload 2 sessions. The new `origin` option sends an explicit listed origin from the first request. Draft reads retain the accepted headers through `payloadHeaders`.
- 1b64269: The built-in route strategy now reports a successful snapshot-free GET or host
  refresh as `partial`. `inspect().route.partial` counts those renders, while the
  runtime still rebuilds its cache and reapplies every reachable unsaved binding.
  Custom strategies that return `refreshed` keep their existing behavior and
  declare that their renderer knew the current unsaved revision.
- 1b64269: A revision now says how completely the page shows it. `inspect().revisions.display` and the new `revisionDisplay` event report one state for the latest accepted revision: `pending` while work is left, `current` when nothing fell short, `partial` with each shortfall named (a fragment boundary that fell back to a patch, with its code, including LP0803 for a refused authorization; a route render that showed the saved draft, or a route refresh that failed; a patch or an unbound field that was kept; a write that did not happen; a failed re-fetch of the populated document), `unconfirmed` while an island has not confirmed it, and `superseded` when a newer revision came first. The island event's detail gains `displayed()`, which an island calls once it has rendered the revision. With `enableA11y`, a partial revision is announced in the live region. `useLivePreviewDocument` in React and Vue returns `revision`, the message its data came from, so a component can compare it after the framework has painted. Nothing else changes.
- 1b64269: With `scopeBindingsByOwner`, a route marker or a route binding that belongs to another document no longer triggers a route refresh for the edited document. `RouteStrategy.plan` receives a third argument, `context.inScope(element)`, which says whether an element belongs to the update; `createRouteStrategy()` uses it, and a custom planner with two parameters keeps working as before. The new `RoutePlanContext` type is exported next to `RouteStrategy`.
- e2d7480: The sanitizer's document is named per call. `sanitizeHtml(html, { document })`, `lexicalToHtml(content, { document })` and the `RichText` Astro component's `document` prop take an SSR document such as linkedom's, so two requests rendering at once each parse in their own DOM and nothing is shared through the process. `setSanitizerDocument()` stays as the fallback for a call that names none and is deprecated for 3.0.
- 1b64269: A page can say which fields it accounts for without binding them: `data-payload-covers="hero.description seo"` (or `createPreviewBindings().covers(...)`) marks those paths and everything below them as handled, so editing them is neither reported as unbound nor sent to a server render. The new `subfieldCoverage: 'declared'` option, on the client, `generateInlineScript()` and every adapter, stops one bound child from covering its whole group: inside a partly bound group, each changed path needs its own binding or a cover, and an uncovered one is named in LP0203 and `inspect().fidelity.fields` and handled by `onUnfaithfulPatch`. The default, `'descendant'`, keeps the previous rule.
- 1b64269: On a SvelteKit page that runs SvelteKit's client, the first value the admin sends is no longer put back by Svelte's hydration. The SvelteKit handle now declares `hydration: 'sveltekit'` on every script it emits, and the runtime holds its start until SvelteKit's root has mounted; a route served with `csr = false` starts at once, as before. As on Next.js and Nuxt pages, a message posted before the runtime's `ready` is dropped; Payload's admin sends its document in answer to `ready`, so only a tool that posts unprompted at page load needs to wait for it. `hydration` accepts `'sveltekit'` beside `'react'` and `'vue'` for a page built with `generateInlineScript()` (ADR 0015, addendum of 2026-10-01).

### Patch Changes

- 1b64269: Pass fragment component props through an internal Astro-compiled bridge. Astro 4.9.0's Container API did not accept the props option, so the default endpoint could return HTTP 200 without the requested component content. The bridge uses public per-render locals and normal component props, remains internal and lazy, and preserves custom renderers and optional-peer imports. Pages still own component CSS; verified page context and additional framework renderers still require the existing render override.
- 61a62c3: `livePreview()` in `mode: 'inline'` (the default) or `'loader'` refuses `authorizePreview` and `shouldInject` at startup. Both are functions that decide per request, which those modes never do, so a project that passed one had a configuration that read as access control or page selection and ran nothing. The middleware mode already refused them, and `authorizePreviewModule` already was refused in these two modes. The message names where each can run: `authorizePreviewModule` in `mode: 'middleware'`, or `createLivePreviewMiddleware()` in `src/middleware.ts`. The options that only describe a request (`strict`, `previewSignals`, `previewQueryParams`, `inject`, the CSP options) are still accepted, so an options object shared between modes keeps working.
- a872622: The Next.js recipe awaits `LivePreviewScript` in the layout (`const livePreview = await LivePreviewScript({ … })`, rendered in `<head>`) instead of rendering `<LivePreviewScript />`. On Next.js 15.5 the element form lets React begin to hydrate `<head>` before the component's part of the stream has arrived and report error #418, in about one load in ten on a two-core machine; the awaited form did not in 80 measured loads.
- 1b64269: Fragment endpoints now enforce `limits.bodyBytes` against the bytes consumed from the request stream, even when `Content-Length` is missing or too small. Oversized bodies stop being retained or parsed at the boundary, stalled reads use the existing `timeoutMs`, and invalid limit values fail during endpoint setup.

  On SvelteKit, the endpoint discards the remainder under that same deadline instead of cancelling the Node request bridge, allowing the server to return its 413 without buffering or parsing the discarded bytes.

- 1b64269: Fragment requests that are superseded while waiting for a client concurrency slot now leave the queue immediately. A cancelled waiter never starts its fetch, and a permit handed to a request that is cancelled before it resumes is returned to the next request.
- cd81cd3: `pll doctor` reports `X-Frame-Options` as `LP0703` only for a response that declares no `frame-ancestors`. A browser skips the header when the response carries the directive, so `DENY` beside a `frame-ancestors` that admits the admin frames fine (measured in Chromium 151, Firefox 153 and WebKit 26.5), and the audit called it an error. The directive's own verdict stays `LP0702`; the `LP0705` remedy now says where `visibilityGateThreshold` can be set, since the adapters do not forward it.
- 1b64269: Refresh DOM relationship population when the accepted SDK message locale changes, even if the relationship IDs stay the same. Pages without a population consumer still avoid the REST read.
- 1b64269: Fragment responses must echo the exact boundary key. Any response key that differs from the requested key, including missing versus empty, now produces LP0802 and falls back to patching the current fields instead of morphing server HTML for another boundary. Request deduplication keeps absent and empty internal key values distinct and is scoped to the revision's abort signal, so a new runtime or owner session cannot inherit an in-flight request with a reused revision number.
- 1b64269: Keep an older server merge superseded when a diagnostic callback starts newer work or stops the merger. Recheck attempt ownership after HTTP and response-validation diagnostics before returning a fallback result.
- 1b64269: Skip island module writes for fully static Astro builds. Preserve island linking for on-demand routes in static configuration and filesystem errors for server output.
- 1b64269: Release unread fragment response bodies after HTTP refusals, unexpected content types, excessive declared lengths or superseded requests without waiting for producer cleanup. Free body readers after completion, cancellation, size refusal or read errors. When a response arrives after its request deadline, stop before reading its body. Keep existing outcomes, limits and timeouts, and leave successfully completed responses uncancelled.
- 1b64269: Fix server-rendered fragments in Next.js webpack production builds. React and React DOM remain optional peers, loaded when a fragment renders.
- 1b64269: Handle Payload 2's numeric zero for empty array and blocks form fields through
  their schema. Preview documents preserve unsaved scalar values and populate raw
  relationship IDs through the existing collection GET path.
- 1b64269: Give each trailing merge timer its own request owner while preserving the burst's shared result promise. Ignore obsolete callbacks, cancel only handles acquired by revoked owners, and revoke the merge window before teardown so cancellation cannot overwrite a successor.
- 1b64269: A fragment render now lands in the boundary on the page, even when a component re-rendered its region while the request was in flight and replaced the boundary element. The render, the fallback patch after a failed render and the `fragmentRender` event go to the one boundary in the document with the same `data-payload-fragment` and `data-payload-fragment-key`. Before, a late response went into the detached element and the page kept the old content. When two boundaries carry that id and key, nothing is written. Under `scopeBindingsByOwner`, only boundaries the current document owns count (ADR 0011, section 1a).
- 1b64269: The fragment endpoint accepts `fields` nested up to 64 levels instead of 12. A bulleted list in a column's rich text inside a layout block is 13 levels deep, so the endpoint answered such pages 400 and every edit of their fragment boundaries was patched instead of rendered (`LP0801`). The ceiling still bounds the walk over a body posted before authorization. The endpoint guide now states what the 64 KiB body cap holds, about 4 500 words of rich text, and the troubleshooting table names the 413 past it (ADR 0027).
- 1b64269: Deliver island updates when a revision renders only fragments. Pending server requests no longer suppress the island event, and later fallback patches do not deliver the same snapshot twice. Reentrant teardown cannot complete or notify an obsolete revision. This does not change Astro/React hydration readiness.
- 1b64269: Keep newer merge requests cancellable when request or response accessors accept another update. Retry population after a failed read when a later update requests the same relationship or locale again. Keep retained population and raw scalar edits consistent when population bindings return.
- 1b64269: Fragment planning and fallback now recheck the active revision after consumer callbacks. If a callback synchronously accepts a newer update, the superseded revision cannot start a fragment render or invoke fallback transforms with its older fields.
- 1b64269: The live region the runtime adds for screen readers, and the unbound-fields overlay, now keep their styling under a Content-Security-Policy whose `style-src` does not allow `'unsafe-inline'`. Both set their declarations through `element.style` instead of a `style` attribute, which such a policy refuses: before, the region showed its messages as ordinary text at the end of the page and the overlay panel lost its layout.
- 277ac3a: `pll migrate` now lists a re-export straight from the package. `export { isPreviewRequest } from 'payload-live-preview'` was neither rewritten nor listed, so a module that passed the 1.x name on kept it without a word; it is now listed as `file:line` with the two ways out, and an aliased re-export (`export { isPreviewRequest as guard } from …`) is rewritten on the package side and keeps its own name. `export { fetchPreviewDocument } from 'payload-live-preview'` is listed too. A script that `move-fetch-preview-helpers` holds back no longer reports that its calls "were rewritten"; the advice about a key with no home in 2.0 stays.
- 1b64269: LivePreviewScript loads React only after preview authorization using an import that Next.js's webpack bundler can resolve.
- 1b64269: `next.config.ts` can import `withLivePreview` from `payload-live-preview/nextjs` again in a project without `"type": "module"`. Next.js compiles that file to CommonJS and requires it, and the entry was exported for `import` only, so a fresh project failed to build with `ERR_PACKAGE_PATH_NOT_EXPORTED`. The entry now has a `default` condition pointing to the same file, which Node 20.19 and later load through `require`. The Next.js guide's page example also gates its binding attributes on the page's own authorization decision, as the other guides do.
- 1b64269: The Nuxt module names the file an `authorizePreviewModule` points at, with its extension, so the documented `./server/utils/live-preview-auth` loads in `nuxt dev` as it already did in a production build. A `./` reference and one of Nuxt's aliases (`~/`, `~~/`) resolve to `.ts`, `.mts`, `.js`, `.mjs`, `.cts`, `.cjs` or a directory's `index`; one that names no file stays as written.
- 1b64269: Populate raw Payload 2 relationship IDs from the accepted field schema in both
  the DOM runtime and the React/Vue document session. Collection GETs preserve
  locale and depth, while scalar edits settle without a request. Keep the schema
  for later updates that omit it and retain the existing public profile labels.
  Bound population planning and response identities, cancel superseded readers,
  and limit native body work even when the stream yields empty chunks.
- 1b64269: Keep the existing Nuxt module and `pluginSource(options)` calls type-compatible
  without `rootDir` when no authorization hook is referenced. A referenced hook
  still requires an explicit absolute project root.
- 1b64269: Wait for React's streamed server boundaries before applying the first live-preview document. Next App Router pages no longer lose that document when an early root commit precedes Suspense hydration.
- 1b64269: The React hook now moves its live-preview listener when its `target` option changes instead of continuing to listen on the previous window.
- 09fdeed: The README no longer says that `data-payload-field` alone is enough for rich text: an element that can hold uploads or relationships also needs `data-payload-richtext`, because only then does the runtime ask Payload to fill those nodes in. It names `await LivePreviewScript(…)` where it still named the element form. The comments of `BindOptions.richtext` and of `inspect().bindings.orphanFields` in the type declarations say what they cover: `richtext` is also needed for uploads and relationships, and `orphanFields` lists scalars and one group level, not arrays, relationships, rich text or `null`.
- 1b64269: Route refresh now reconciles the ordered managed head output without collapsing repeated metadata. It removes stale attributes and surplus managed tags while leaving scripts, styles, CSP metadata and elements marked `data-payload-owned` untouched.
- 1b64269: Keep documents with an explicitly mismatched ID out of live preview. The REST merger checks collection IDs and global slugs against the dispatched target; React and Vue sessions keep their last good document on refusal and recover on the next valid response. Projected responses without identity fields remain supported, including documents with a field named `errors`. This check does not replace server authorization or validate the document schema.
- 1b64269: A field that only a fragment boundary or a route-bound element shows, through `data-payload-depends`, no longer counts as unbound when the page has the strategy that renders it. An edit of such a field used to refresh the whole route before the boundary rendered anyway, and `inspect().fidelity.fields` and the unbound-fields overlay listed a field the page did show. The rule is the planners' own: a named `data-payload-fragment` boundary, or an element marked `data-payload-strategy="route"`, or a binding in `<head>` without a strategy. A boundary inside an island still does not count, and neither does anything when the strategy is missing.
- 1b64269: Fragment endpoints now refuse a request that omits its locale when the authorization is scoped to one. An omitted locale no longer acts as a wildcard; matching and unscoped requests keep their existing behavior.
- 1b64269: A route refresh that is still running when the next revision arrives now lands for that revision: the runtime rebuilds its cache and re-applies the current revision on the fresh markup. Before, the newer revision cancelled the refresh, and when it repeated the previous values or changed only a patched field it asked for no refresh of its own, so the unbound change was never rendered. Only a revision that asks for a refresh of its own, a navigation or a stop ends a running refresh; `RouteContext.signal` and `isCurrent()` now say that. A fragment render a newer revision aborts is rendered again by the next revision, even when that revision's changes lie outside the boundary. A throw while the page is re-applied after a refresh is now logged as `route refresh failed` instead of surfacing as an unhandled rejection.
- 1b64269: A route refresh registered with `registerRouteRefresh()` that returns no promise now says so once under `debug`, as `LP0810`: the runtime cannot wait for the host's commit and re-applies the unsaved revision at once, on markup the router may still replace. `LivePreviewRouteRefresh` and the SvelteKit and Nuxt recipes already return a promise that settles after the commit. The React guide states the contract, and 3.0 requires the promise (ADR 0028).
- 1b64269: The sanitizer's output is now a fixed point: `sanitizeHtml()` parses, sanitises and writes again until a pass changes nothing, so the string it returns is the one a consumer's `innerHTML` rebuilds. Before, unwrapping an unknown tag could leave an `a` inside an `a` or a `li` inside a `li`, and the parser rewrote them on the next pass. Output that does not settle after six parses is returned as an empty string, with a development warning. `isSafeUrl()` and the `srcset` check also read a scheme through whitespace and control characters, as DOMPurify does: `java script:` and `foo :` are refused, and a relative URL with a space before a colon (`my file: notes.pdf`) is no longer accepted. Found by the daily property exploration (ADR 0016, addendum of 2026-10-02).
- 1853e0d: A preview write no longer waits for an animation frame the browser does not give. The runtime applied a scheduled write only in a `requestAnimationFrame` callback, and WebKit gave a visible cross-origin preview frame no frame for seconds (the real-admin suite, `animationFramesIn600ms: 0`): the document had arrived and the page kept the old text. A write now waits at most 100 ms for the frame; the frame or the fallback timer, whichever comes first, writes, and the other does nothing. Where frames come, nothing changes.
- 1b64269: When `scopeBindingsByOwner` is enabled, unsaved fields and island update events now stay within the current document's owned subtrees. Normal and late fragment rendering, fragment fallback, unfaithful-patch escalation, island replay, and late fieldless route markers apply the same fail-closed owner check; behavior remains unchanged when owner scoping is disabled.
- 9f66fbf: The runtime releases everything a session acquired through one scope. `destroy()`, `suspend()` and a failed start close it the same way: the session is marked invalid, the work in flight is aborted, and the ready retries, the heartbeat, the message listener, the observers and the scheduler go in reverse order, a failing cleanup logged without stopping the rest. Fifty start/update/destroy cycles leave no timer, listener or observer behind, and every acquisition in the core now names who releases it.
- 1b64269: Revoke stale island display confirmations when a runtime session ends or a
  navigation replaces its owner. Keep only the last display snapshot after
  teardown, and preserve a newer message accepted by a display-event listener or
  frame-cancellation callback. Scheduler teardown revokes buffered writes before
  host cancellation and prevents callbacks from retaining a new frame.
  Suspended previews still replay their retained document with fresh confirmations.
- cd81cd3: Three texts named options that do not do what they said. `LP0409` no longer sends a runtime user to `allowedDataAttributes`, an option of a direct `sanitizeHtml()` call that the runtime's own writes cannot take; it names the template's own markup and `sanitizerPolicy: 'compat'`. `LP0408` lists the `time:` and `datetime:` styles it accepts. `pll migrate --help` lists all six codemods; it named four. `LEAN_RUNTIME` is marked `@beta`, which is the class the package-entry table in `docs/options.md` already gave `/lean`.

## 2.0.6

### Patch Changes

- d0f7356: The sanitizer empties an `is` attribute instead of removing it. A parsed element's `is` value is immutable and the HTML serializer writes it back after the attribute is removed, so sanitized markup that re-entered the parser still carried `is="…"` and upgraded the element to the page's customized built-in of that name; an empty `is` names nothing, which is what DOMPurify does. Found by the new XSS corpus, which runs 118 vectors and an aimed fuzz under every policy against an allow-list-independent oracle and against DOMPurify (a devDependency).
- eabd171: Accept ordinary nested Lexical tables in fragment requests by raising the fixed field-depth ceiling from 12 to 64. The reported table inside a content block reaches depth 15 and was rejected before rendering. Keep the existing generic refusal response and authorization checks; requests beyond 64 levels remain rejected before authorization or rendering.

## 2.0.5

### Patch Changes

- 463dd12: Focus survives a keyed move in a structural list. The morph restores focus and selection after a move it makes, but the structural applier places items itself, and that placement is a remove-and-insert: an editor typing into a control inside an item that the update moved lost focus and caret. The applier now captures the focused element before its commit and restores it afterwards, the way the morph does (ADR 0008 §1). Found by the morph contract suite in Chromium, Firefox and WebKit.

## 2.0.4

### Patch Changes

- 5d01207: Three diagnostics say what the page does with a field it does not bind. A field that arrives with a value and has no `data-payload-field` on the page is `LP0203` now, once per field: the page does not show it, which a page that renders a subset of the document does on purpose, and the line names where the fact is visible instead of asking for an anchor; `LP0201` and its anchor advice are kept for the field that arrives empty, where the advice is right. `onUnfaithfulPatch: 'escalate'` with neither a route nor a fragment strategy says so once, as `LP0808`, the first time it has something to hand over and nothing to hand it to — before, the default did nothing in silence. `inspect().fidelity.canEscalate` reports whether a strategy exists.

## 2.0.3

### Patch Changes

- 9a79643: `pll doctor --token-param <name>` (`tokenQueryParam` on `runDoctor()`) names the query parameter a `signed-token` strategy reads when its transport is not the default `previewToken`. It is treated like `previewToken`: dropped from the visitor request, counted as the credential, and never printed.
- 9a79643: `hasPreviewIntent()` reads the last value of a repeated query parameter, as a Next.js `has` rule does. `?preview=true&preview=0` was intent for the adapters and the runtime but not for the `Cache-Control: private, no-store` rule `withLivePreview()` installs, so such a page was injected yet cacheable; the two readings now agree.
- 9a79643: Hydrated islands receive `payload-live-preview:update` for every revision that carried a change, whether or not a binding outside the islands was written. A page whose bindings all sit inside islands never got the event, and with `skipUnchanged` neither did a field only an island shows.
- 9a79643: The Trusted Types policy `payload-live-preview` is held once per page and shared by every package entry. A second bundle on the page, `payload-live-preview/lexical` beside the runtime, asked the browser for a policy of the same name, was refused under a `trusted-types` directive without `allow-duplicates`, and fell back to writing strings; `setTrustedTypesPolicy()` reached only the entry it was called through. Both now see the one policy.
- 9a79643: A route refresh the strategy's minimum interval held back no longer disappears when a newer revision arrives inside the window and changes only bound fields. That revision plans from its own diff, which no longer names the unbound field the older one changed; the runtime now carries the owed refresh over to it, so the keystroke that ends a burst reaches the preview as `docs/hybrid.md` said it did.

## 2.0.2

### Patch Changes

- 46c8696: `pll-codegen annotate` no longer binds a field printed from a loop item to the document field of the same name.

  `{slide.title}` inside `page.slides.map(...)` became `data-payload-field="title"` whenever the document had a top-level `title`, without a line in the report, so typing into the page title overwrote every slide heading in the preview. A name bound as an array item (a `map`, `flatMap` or `forEach` callback parameter, a `for … of` variable, a Svelte `{#each … as item}`) now refuses the field with a reason. The help no longer promises a report line for elements that already carry `data-payload-field`; they are left as they are, as before.

- 46c8696: `pll doctor` audits a signed-token preview the way the strategy reads the token.

  2.0.1 suggested `--header "x-preview-token: …"`, but the `signed-token` strategy reads the token from `?previewToken=` unless its transport is `{ kind: 'header' }`, so that advice audited a refused request. Pass the token in the URL instead; the visitor request now drops `previewToken` along with the intent parameters, so it stays anonymous and a replay store does not spend the token on it. `--header "Cookie: payload-token=…"` remains the way to audit a Payload session.

- 46c8696: A document supplied with `setSanitizerDocument()` now reaches every entry, so `lexicalToHtml` from `payload-live-preview/lexical` sanitizes on a server.

  Every package entry is its own bundle with its own copy of the sanitizer, and the document lived in that copy. A server that called `setSanitizerDocument()` through `payload-live-preview` still got unsanitised HTML, with a warning, from `lexicalToHtml` imported from `payload-live-preview/lexical`, and that entry had no setter of its own. The document is now held once for the whole process, and `payload-live-preview/lexical` exports `setSanitizerDocument` as well.

- 46c8696: The supported versions say what was measured.

  Next.js 15 is no longer listed: on Next.js 15.5 the adapter's pages fail with `Cannot find module 'react'`, because it loads React through a runtime import that webpack, Next.js 15's default bundler, cannot resolve. Next.js 16 is supported and tested. Payload 2.x stays supported, now backed by a wire corpus captured from a real Payload 2.32.3 admin and replayed in the test suite, next to the 3.x and 4.0 captures.

## 2.0.1

### Patch Changes

- 637d7d8: `pll doctor` can audit the preview 2.0 sets up by default, and `pll migrate` says what the `isPreviewRequest` rename keeps.

  - The preview probe requests the page with `?preview=true`, the intent a 2.0 adapter counts (`previewSignals: ['query']`). It used to send `Sec-Fetch-Dest: iframe` alone, which a 2.0 adapter does not read as intent, so a default 2.0 deployment answered it like an ordinary visit and every audit reported LP0701. The visitor probe drops the intent parameters (`preview`, `draft`, `livePreview`, or the names given with `--param` for an adapter whose `previewQueryParams` replaces them), so the two requests still differ in exactly that; the rest of the query is fetched byte for byte as given.
  - `--header "Name: value"` (or `-H`, repeatable) sends an editor's credentials with the preview probe only: a Payload session `Cookie` or an `x-preview-token`. A preview behind `authorizePreview`, the strict 2.0 default, answers a request without them exactly like a page that never injects; LP0701 and the LP0709 about an unreadable configuration now name that reading and the option. Values never appear in the report, a header name given twice is refused, and the probe's own headers win over a caller's spelling of them. Programmatic callers pass `previewHeaders` and `previewQueryParams` to `runDoctor()`.
  - After renaming `isPreviewRequest()` to `hasPreviewIntent()`, `pll migrate` notes that the new name takes the same options and, without `signals`, counts the same three signals, while the 2.0 adapters count only the query: pass `{ signals: ['query'] }` where a call should agree with them. The note does not change the exit code.

- 98fad2f: `autoBind: 'unique'` now keeps the guesses inside a fragment boundary.

  A fragment render morphs its boundary toward the server's markup, and that
  markup carries no `data-payload-field` stamp, so every guess in the boundary
  went with it. The first message renders a boundary as well, which means a guess
  inside one never outlived that message; on a page with `fragments` and no route
  strategy nothing brought it back, and edits to that field never reached the
  preview. After a rendered fragment the runtime now looks for the baseline's own
  guesses again — the search a route refresh already ran — and for nothing else: a
  value the render brought in is still not bound.

  The lean profile renders no fragments and is unchanged; its runtime is
  byte-identical.

- 637d7d8: The preview no longer loses the last keystroke when the page is busy.

  While an editor types into a field the server has to populate, the runtime sends one merge request as a burst starts and one as it ends. The end of the window is decided by the clock but sent by a timer, and a timer can run late: a busy main thread, a throttled engine. The last keystroke then went out as a new request first, and the late timer sent the older queued state after it. The answer to the older state replaced the newer one, and the preview showed the second-to-last text until the next keystroke or save. A new request now drops the queued older one before it goes out. What was saved was never affected. Found in WebKit against a real Payload admin; the batching arrived in 2.0.0-rc.1, and 1.8.1 does not have it.

- 637d7d8: A Next.js cache header now follows the runtime's own reading of preview intent, and two diagnostics stop describing things that did not happen.

  - `withLivePreview()` marks `?preview=1`, `?draft=1` and `?livePreview=1` `private, no-store`, as it already did for `=true`. The runtime has always read both `true` and `1` as intent, but Next evaluates a header rule's `value` as an anchored regular expression and the rule named only `true`, so a preview response reached with `=1` could be kept by a shared cache. Measured with `next build` and `next start` on Next.js 16.3.0: `?preview=1` answered `public, max-age=0` before, `private, no-store` after; `?preview=0` and `?preview=x1` stay public.
  - LP0104 told a page on the lean runtime to remove `profile: 'lean'`, a field of the `LEAN_RUNTIME` artifact that nobody writes. It names `runtime: LEAN_RUNTIME`, the option that delivered it.
  - LP0409 said the 1.x default (`sanitizerPolicy: 'compat'`) kept `name`. It did not — no built-in per-tag list allows it — so the warning sent an upgrader looking for a regression that was not one. `name` is reported only where `additionalAllowedAttributes` lets `compat` keep it.

## 2.0.0

### Major Changes

- 14e967d: Correctness and hardening pass over the whole package for 2.0.

  **Fixes you can observe**

  - Rich text: Payload 3.x link nodes carry their target in `fields`, which the
    renderer did not read — every link rendered as plain text. Inline blocks and
    tables render as well.
  - The keyed morph could consume live elements when the rendered markup began
    with a comment or indentation the live tree lacked, losing focus and form
    state in exactly the case the morph exists to protect. An attribute with an
    empty value (a boolean marker such as `data-payload-island`) is not a key,
    so sibling markers stop sharing one key, and the morph no longer strips key
    attributes off the page to disambiguate duplicates.
  - Focus and selection are restored after a keyed move, which is a remove and
    re-insert however the node is retained.
  - Strategies were planned against the whole document on every keystroke
    instead of the fields that changed, so a page using fragments re-rendered
    every boundary server-side per keystroke. `dependencies` were silently
    dropped on the route path.
  - With `skipUnchanged`, a route refresh reverted every unsaved field except
    the one being typed in.
  - `revealEditedField` follows nested bindings (`hero.title`, fields inside
    blocks and arrays), reveals after the write lands, and never lets a value too
    large or cyclic to compare claim the reveal from a field that changed. On a
    page previewing several documents it reveals the edited document's binding
    rather than the first element that happens to share the field name, and a
    field the server re-renders behind a `data-payload-fragment` boundary is
    revealed once that boundary has landed — previously it was never revealed at
    all, because only patched bindings were considered.
  - `destroy()` after `suspend()` was a no-op: the screen-reader live region
    leaked and no `destroy` event was emitted.
  - The scheduler could postpone a flush indefinitely under key repeat; it
    flushes within a bounded window.
  - `pll-codegen` could not follow an imported binding to the module that
    declares it, so a config split across files produced no types at all. It
    also refuses to overwrite an existing types file when the schema comes out
    empty.
  - `pll migrate` rewrites only identifiers bound by an import from this
    package, and reports the sites it cannot rewrite instead of leaving a
    dangling call. `pll doctor` no longer evaluates page-supplied JavaScript,
    follows redirects, or hangs on an origin that never answers.
  - Adapters mark every response they change `Cache-Control: private, no-store`
    with `Vary: Cookie`, refuse to rewrite a null-body status, drop
    `content-encoding` and `etag` when they rewrite a body, and keep the CSP
    nonce out of a response header. The SvelteKit handle no longer returns an
    empty page for a chunk without a `<head>`.
  - `mergeCspHeader` merges into every policy of a comma-joined header instead
    of widening the last one, and Nuxt no longer replaces an array-valued CSP
    header.
  - `definePreview` reads drafts with `cache: 'no-store'` and can express
    Payload's `or`/`and` queries.
  - The fragment and route clients no longer reject when a body read is aborted
    by a newer revision, and the fragment endpoint must be genuinely
    same-origin.
  - A binding that renders a sibling field through `data-payload-href`,
    `data-payload-src` or `data-payload-alt` is re-applied when that sibling
    changes. Under `skipUnchanged` only its own value counted, so editing just
    the URL left the link pointing at the old target while its text updated.
  - The Nuxt plugin detects preview intent when Nitro reports a relative
    `event.url`, and sets response headers on the response object rather than
    through a detached function, which threw on a real Node server.

  **Breaking**

  - The sanitizer's default policy is `strict` everywhere, not only inside the
    browser runtime. Server-rendered rich text can no longer introduce `id`,
    `name` or `data-payload-*` attributes. Item templates keep the attributes
    they need through `SanitizeOptions.templateMode`.
  - Lexical output uses classes instead of data attributes, which the strict
    policy strips: `lp-block--<slug>`, `lp-inline-block--<slug>`,
    `lp-relation--<slug>`, `lp-block-<kind>` for the built-in blocks (callout,
    image, video, code, cta), and `lp-align-*` / `lp-indent-*` in place of an
    inline `style`. Block fields are no longer serialized into attributes.
  - `email` is its own renderer and writes a `mailto:` URL; in 1.x it was an
    alias of `url`, which turned an address into a relative link.
  - One value contract for every renderer: an empty value or an unsafe URL
    clears the binding and counts as a write, rather than leaving the previous
    link or image in place. `<img>` writes rebuild or remove `srcset`/`sizes`.
  - Date bindings write local time into `date` and `datetime-local` inputs.
  - `generateInlineScript({ serverURL })` requires an explicit `mergeDepth`, as
    the client and the adapters do. The `nonce` option is gone; pass the nonce to
    `wrapWithScriptTag()`.
  - Removed: the `NextMiddleware` type and the `checkFetchDest` option.
  - `payload-live-preview/migrate`: `Codemod` describes a codemod (id, summary,
    ledger entry) without its `apply`, so importing this entry's types does not
    require `ts-morph` — an optional peer needed only to _run_ `pll migrate` and
    `pll-codegen`. `CodemodEdit` reports line-level edits instead of whole file
    contents, and `pll migrate` exits `3` when a file needs a human.
  - Added: `PreviewAdapterOptions` on every adapter entry; a configuration error
    thrown by `authorizePreview` propagates instead of being swallowed as an
    outage; the authorization outcome on framework locals
    (`LivePreviewLocals`); `defineLivePreviewServerHandler` for Nuxt, which
    decides early enough for pages to read the outcome; and
    `SanitizeOptions.templateMode`.

- c520ff1: 2.0 is secure and explicit by default. The hardened readiness table is the
  default profile: production response changes require an authorization
  (`strict`), the intent signal is the query string alone (the `fetch-dest` and
  `referer` signals are opt-in through `previewSignals`), `allowedOrigins` are
  required and must be `https:`, referrer trust is off, messages must come from
  the window that framed or opened the page, unchanged bindings are skipped, and
  the sanitizer runs in strict mode. `serverURL` requires an explicit
  `mergeDepth` (`0` for none). `defaults: 'v1'` restores the whole 1.x table on
  the adapters, the client and the inline script; every row is also an option,
  so a migration can move one row at a time.

  Removed, with `pll migrate` rewriting each call site:

  - `isPreviewRequest()` — use `hasPreviewIntent()`.
  - the root `fetchPreviewDocument()` / `fetchPreviewGlobal()` helpers — use
    `definePreview()` from `payload-live-preview/server`.
  - `createPreviewBindings({ authorized: boolean })` — pass `{ authorization }`
    from `authorizePreviewRequest()`.

  The Astro integration's `mode: 'middleware'` refuses to build under `strict`:
  it serializes its options into the build, so it cannot carry the
  `authorizePreview` function strict mode requires. Without the check this
  combination builds cleanly and then answers every preview request with a 500.
  Register `createLivePreviewMiddleware({ authorizePreview })` in your own Astro
  middleware instead, or pass `defaults: 'v1'` / `strict: false` for intent-only
  middleware.

  Migration: run `pll migrate <path>` to rewrite the renamed and moved APIs, and
  `pll doctor --v2 <url>` to audit a served page against the new defaults.
  docs/migration.md walks the table row by row with before/after examples.

### Minor Changes

- 084217a: Add `pll-codegen annotate`: put `data-payload-field` where a template already
  prints a field, and report every place it will not guess at.

  ```bash
  npx pll-codegen annotate src/pages --config ../backend/src/payload.config.ts
  npx pll-codegen annotate src/pages --config ../backend/src/payload.config.ts --write
  ```

  Annotating a template by hand is the work this package asks for, and on an
  existing site it is the reason to keep using a hook instead. The codemod does the
  part that is unambiguous: an element whose entire content is one field access
  whose path the schema has — the shape that means the same thing in Astro, JSX and
  Svelte.

  ```astro
  <h1>{page.title}</h1>  →  <h1 data-payload-field="title">{page.title}</h1>
  ```

  Everything else is listed with a reason and left untouched: a value printed
  beside a label (a binding replaces the whole text), a call or an operator (no
  single field to name), a path the schema does not have, an array item inside a
  loop (nothing connects the loop variable to the field), a component's props, and
  anything already annotated. A missing binding costs an editor one invisible edit;
  a wrong one writes a value into the wrong element on every keystroke, and nobody
  looks for that in a diff a codemod produced.

  Nothing is written without `--write`. A dry run that found work exits 3, so a
  pre-commit hook can tell it apart from "nothing to do".

- 084217a: `delivery: 'asset'`: the runtime as a cached file instead of part of the page.

  A preview page carries about 30 KB gzip of runtime today. With `delivery: 'asset'` it carries a bootstrap instead — 679 bytes, measured on the Next.js example — which checks for a preview context and only then fetches the runtime from a route you mount:

  ```ts
  // app/payload-live-preview/[file]/route.ts
  import { createRuntimeAssetRoute } from 'payload-live-preview/nextjs';

  export const { GET } = createRuntimeAssetRoute(livePreviewOptions);
  ```

  The file is named after the hash of its contents, so the response says `Cache-Control: public, max-age=31536000, immutable` and means it, and the bootstrap loads it with `integrity` and `crossorigin="anonymous"`. The route answers that one name and 404s every other, rather than returning current bytes under an old name.

  `createRuntimeAssetRoute()` exists in all three route-serving adapters, each in the shape its framework wants: `export const { GET } = …` for a Next.js route file and a SvelteKit `+server.ts`, and a `Request` → `Response` function for a Nitro handler. What they answer is the same, because delivery is decided once, where the script body is built. Astro already had this as `mode: 'loader'` and keeps it — it emits and serves the file from its own build — but now reads the same asset descriptor rather than a second copy of it, and honours `runtime: LEAN_RUNTIME` there too.

  `RuntimeArtifact` gained `contentHash` and `integrity`, because an artifact that can be served has to be able to name and verify itself.

- 11dacbf: `autoBind: 'unique'` lets the runtime find bindings by value on the
  connection's first message, for a page that carries no `data-payload-field` at
  all. A scalar field whose value is the whole content of exactly one element in
  the body — its only text node, an attribute the writer may set, an `<img src>`
  for an upload — is bound to that element as if the attribute had been written
  there. Found nowhere, more than once, partially or split across nodes: nothing
  is bound, and the field stays as unbound as it was.

  Every guess is stamped onto its element as the attributes a template would have
  carried plus `data-payload-guessed` with the value it matched, is listed in
  `inspect().bindings.guessed`, and appears under its own heading in the
  unbound-fields overlay with the attribute to paste. A declared
  `data-payload-field` always wins; `data-payload-no-bind` keeps a subtree out.
  The option is off by default and is accepted by the client, the inline script
  and every adapter (ADR 0014).

  A route refresh keeps the guesses. The refresh morphs the page toward the
  server's markup, which carries no stamp, so the runtime looks for the guesses
  it already made on the fresh markup — by the value each was found by and by the
  field's current value — and for nothing else; a field the first message did not
  bind is not bound by a refresh either.

- 084217a: `livePreviewAnnotate()`: bindings written at build time, bound to the request's authorization.

  ```js
  // astro.config.mjs
  import { livePreviewAnnotate } from 'payload-live-preview/annotate';

  export default defineConfig({
    vite: { plugins: [livePreviewAnnotate({ inventory })] },
  });
  ```

  A template keeps the markup its author wrote — `<h1>{page.title}</h1>` — and the build rewrites it to `<h1 {...__lpPreview.bind('title')}>`, one helper per file, built from `Astro.locals`. The binding therefore exists for a preview the adapter authorized and does not exist for anyone else: the fixture's public response carries no `data-payload-*` at all, while the tokened one carries exactly the fields the template prints.

  What may be annotated is decided by the same scanner as `pll-codegen annotate` and nowhere else, so the two annotate the same places and refuse the same ones. A statically built page has no request to authorize and emits nothing; `allowPublicBindings: true` writes the plain attribute there instead, which is the same disclosure the codemod makes, said out loud.

  Astro only, and for a reason rather than a lack of time: the rewrite needs a template whose own scope can reach the request context. Frontmatter and `Astro.locals` give that; a Svelte or Vue component does not, since the verdict would have to travel through `load` or a serialized payload, where a function cannot go.

  It hooks `load`, not `transform`. Astro compiles `.astro` in a `transform` of its own registered ahead of anything a config contributes, so by the time a user transform runs the markup is already compiled away — measured with a probe plugin, not assumed. `name`, `enforce` and `load` are the whole surface used, all stable since Vite 5, and the majors it is exercised against are read from `quality/compat-matrix.json` rather than typed here.

  New: `payload-live-preview/annotate`, separate from `./codegen` so a build plugin never drags `ts-morph` into a project, and `previewBindingsFromLocals()` on `payload-live-preview/server` — the one-line helper the generated call uses, and useful by hand. `vite` is now an optional peer (`>=5.4.0 <9.0.0`), never a dependency.

- 11dacbf: When the runtime knows a patch cannot reach what the server would have drawn, it
  now asks a server to draw the region instead of leaving the degraded patch on the
  page. Three findings reach that decision:

  - a renderer that refused the value it was handed — an element with structured
    children (LP0402), an upload or image whose value carries no usable URL, an
    array renderer given something that is not one — or a field type with no
    renderer at all;
  - a Lexical block with no registered renderer whose server markup the write had
    to drop because the live and rendered trees do not line up (the case LP0410
    documents as the one it cannot keep);
  - a revision that changes a field with no binding anywhere, which is also how a
    section the template renders only under a condition looks from the page's side.

  Each escalates to the fragment strategy when a boundary covers the binding and
  to the route otherwise, once per element — a page with neither `fragments` nor
  `routeStrategy` has nothing to escalate to and keeps the patch, exactly as
  before.

  **`onUnboundChange` is renamed to `onUnfaithfulPatch`, and its default changes.**
  The new option takes `'ignore' | 'warn' | 'escalate'` and defaults to
  `'escalate'`; `'warn'` reports the new **LP0411** and keeps the patch; `'ignore'`
  keeps it silently, which is what 2.0 did. `onUnboundChange` still works and still
  decides when it is given — `'route'` means `'escalate'`, `'ignore'` means
  `'ignore'` — and is removed in 3.0.

  A page that configured no strategy sees no change. A page that did, and had left
  `onUnboundChange` at its default, will now refresh its route for a change nothing
  binds; `onUnfaithfulPatch: 'ignore'` restores the old behaviour.

- 11dacbf: On a Nuxt page the runtime's first write no longer lands before Vue has
  hydrated. Measured on the example: the runtime wrote the admin's document at
  25 ms, Vue hydrated at 94 ms and repaired every written value back to the
  server's — quietly, with only a development `console.error` — and what put
  them right again was the mock admin answering the runtime's second `ready`;
  Payload's admin answers `ready` once, so on a real page the first document was
  gone until the editor typed.

  Every script the Nuxt adapter emits now declares `hydration: 'vue'` (the
  second value of the inline option ADR 0015 added), and under it the runtime
  does not start until Vue has mounted the app around the bindings — observed
  through the `__vue_app__` property Vue puts on its container as `mount()`
  returns, with no polling and no armed bootstrap — and, on Nuxt, until a
  Suspense still hydrating at the mount has resolved. The cap, `LP0607` (which
  now names the mount it waited for) and `inspect().hydration` (`mode: 'vue'`)
  are the ones React's case has. The addendum to ADR 0015 records the
  measurement, the signals that were not usable and why, and the failure modes.

- 11dacbf: On a Next.js page the runtime's first write no longer lands before React has
  hydrated. Measured on the example: the runtime started on `DOMContentLoaded`,
  the admin answered `ready` at once, and the document was written 81 ms before
  React walked the server markup — React threw `Hydration failed because the
server rendered text didn't match the client`, regenerated the tree on the
  client and dropped the write, once per page load.

  Every script the Next.js adapter emits now declares `hydration: 'react'` — a
  new inline option, wire slot 23, unset everywhere else — and under it the
  runtime does not start (no `ready`, no listener) until React has committed the
  tree that holds the bindings, observed through React's instrumentation hook
  (`__REACT_DEVTOOLS_GLOBAL_HOOK__`, wrapped when a DevTools extension already
  owns it). A page whose React never commits starts after five seconds and
  reports `LP0607`; `inspect().hydration` reads `waiting`, `committed` or
  `timed-out`. Under asset delivery the bootstrap is a build that arms the
  observation before it fetches the runtime, which may otherwise arrive too late
  to be injected into. ADR 0015 records the decision and its failure modes.

- 4893767: `LP0501` is said out loud when a message is refused for coming from the wrong window.

  `eventSourcePolicy` is `'parent-or-opener'` by default since 2.0, where 1.x accepted any window on a trusted origin. An arrangement whose admin posts from somewhere else — a custom integration, a sibling frame, a harness — therefore stops updating on upgrade, and the refusal only ever reached the debug log, which is off in production and in most development. From the outside that looks like "live preview is broken", with nothing to go on.

  It is now reported once per page, naming the option, its 2.0 default and the 1.x behaviour, the same way `LP0503` reports protocol drift. No new code and no behaviour change: the message stays refused, and `eventSourcePolicy: 'any'` restores the old policy.

  This is the second of the three defaults 2.0 flipped in silence; `LP0409` covers the sanitizer. The third, `skipUnchanged`, deliberately gets no report — it skips writes whose value did not change, which is a cost decision rather than a visible one, and `inspect().revisions.skippedUnchanged` counts them.

- ee0a3d7: Hybrid preview (ADR 0011, the fragment protocol and its abuse model): a
  `data-payload-fragment` boundary is rendered by the site's server from the
  unsaved form state and morphed in with focus and visitor state intact.
  `createFragmentEndpoint()` on the Astro entry renders only a registry of
  components, for an authorized preview bound to the page route, from a
  same-origin JSON POST within body-size and time limits;
  `payload-live-preview/fragment` is the browser half
  (`createFragmentStrategy()`), with one revision-bound request per boundary,
  dedupe, a concurrency cap, timeouts and response validation. A failure
  patches the boundary from the same revision and reports `LP0801`–`LP0806`; a
  superseded revision aborts its requests. Adapters take
  `fragments: { endpoint }`; the injected runtime then carries the fragment
  client, and a page without it gets the plain runtime.

  The route strategy refreshes the whole route once per revision for head or
  `data-payload-strategy="route"` bindings — scroll and focus kept, the revision
  re-applied on the fresh markup, a second request refused with `LP0805`.
  Strategies are resolved per binding (explicit attribute, fragment boundary,
  head, patch) and dirty fields are coalesced per boundary and route, the
  `dependencies` registry included. Events gain `fragmentRender` and
  `source: 'patch' | 'fragment' | 'route'`; `inspect().fragments` and
  `inspect().route` report counts. docs/hybrid.md covers the setup.

- 37aca89: Island interoperability. A hydrated island — `astro-island`, or any element
  marked `data-payload-island` — owns its subtree: the runtime does not patch
  bindings inside it and the keyed morph never enters it. Instead every applied
  update is dispatched on each island root as a `payload-live-preview:update`
  DOM event (`ISLAND_EVENT`; `detail: { fields, revision, receivedAt, locale }`)
  for the island's own code to apply; islands on Payload's official
  `useLivePreview` hook need nothing and are left alone.
  `data-payload-island="patch"` opts an island into patching. Proven in three
  browsers.
- 37aca89: Keyed DOM morph for structural updates (ADR 0008, keyed morph: what it keeps,
  what it never crosses). A changed item keeps its live element and is edited
  toward the re-rendered markup, so focus, text selection, typed values, scroll
  position, playback, a visitor-opened `<details>` and the listeners the site
  attached all survive an update. Children pair by `data-payload-key` /
  `data-payload-nested-key`, else by position; `open`, `value`, `checked` and
  `selected` are touched only when the template names them. The morph never
  enters a custom element, `astro-island`, `data-payload-island`,
  `contenteditable` or `data-payload-owned` subtree. Missing, duplicate and
  unstable keys are reported once per container (`LP0404`–`LP0406`) and degrade
  to positional pairing. Item templates may contain form controls, `<details>`,
  media and custom elements (`sanitizeHtml(html, { allowFormControls: true })`,
  used only for author templates — every interpolated value is escaped first).
  Proven in three browsers; the cost against a plain replace is in
  docs/benchmarks.md.
- 11dacbf: A keystroke now reaches the preview in one animation frame instead of after the
  whole `debounceMs` window.

  The debounce exists to coalesce a burst of messages into one write, and the
  first message of a quiet phase is not a burst: it was waiting for a window with
  nothing in it to coalesce. The scheduler now applies that first write on the
  next frame and opens the window from there, so everything the burst brings after
  it is still batched exactly as before. Measured in jsdom against the runtime's
  own interaction gate, one isolated keystroke: **66.6 ms p95 → 16.6 ms p95**, and
  the same on a rich-text and a relationship field.

  This is only worth having because `dataMerge` no longer asks Payload on every
  message: a leading write that had to wait for a REST round trip would be a frame
  plus the network. For the common edit — typing into a text field — there is now
  no request and no window between the keypress and the page.

  Nothing to configure. `debounceMs` keeps its meaning for the burst, and
  `debounceMs: 0` behaves as it always did. A field that only the server can
  resolve still shows what the message carried until the shared answer lands, and
  is replaced when it does.

- 084217a: Add `payload-live-preview/lean`: a smaller runtime artifact for pages that need
  less.

  ```ts
  import { LEAN_RUNTIME } from 'payload-live-preview/lean';

  livePreview({ runtime: LEAN_RUNTIME, allowedOrigins: [ADMIN] });
  ```

  24 763 bytes gzip against the full runtime's 30 253. It leaves out the fragment
  and route strategies, the keyed morph, the structural arrays, the item templates
  and the screen-reader announcer; everything else is the same runtime — the same
  message bus, origin rules, merge and renderers for text, numbers, dates, images,
  uploads, relationships and rich text.

  A page that needs one of the omitted features is told so once, with LP0104, and
  its markup is left exactly as the server rendered it. Never half-applied, never
  silent. The two strategies and the lean artifact exclude each other outright, and
  the generator refuses that combination rather than emitting a prelude with
  nothing to talk to.

  It is an imported value rather than a `profile: 'lean'` option because that is
  what keeps it free for everyone else: measured on this package, a string option
  put the second artifact into every adapter entry and grew each by 24 KB gzip.
  This way the bytes follow the import.

- 37aca89: Conditional and derived markup. `data-payload-depends="price currency"` on a
  binding declares the fields whose change re-applies it under `skipUnchanged`;
  it is parsed by the same module the `dependencies` option uses and merged into
  one map. `data-payload-strategy` names the delivery strategy — `patch`,
  `fragment` or `route`; an unknown name is left unchanged with `LP0407`.
  `data-payload-boundary` marks an empty-field anchor: a stable element for a
  field that may be empty, hidden while empty, shown when filled;
  `PreviewBoundary.astro` (`payload-live-preview/astro/PreviewBoundary.astro`)
  renders it. `data-payload-island` and `data-payload-owned` mark subtrees the
  morph never enters. The Astro `renderLivePreviewScript()` maps its options
  through the shared adapter policy, so `skipUnchanged`, `scopeBindingsByOwner`
  and `defaults` reach the inline runtime too.
- 11dacbf: `dataMerge` now asks Payload only when the answer can change what the page
  shows. Until now every accepted message cost one authenticated POST to the REST
  API: eighteen keystrokes, eighteen requests, and nineteen of them on a page with
  no binding at all.

  Three decisions, in this order (`src/core/merge-need.ts`):

  - **Nothing reads a populated value → no request.** A page with no binding, no
    island, no `data-payload-fragment` boundary and no `beforeUpdate`/`afterUpdate`
    listener has nobody to hand the answer to; so does a page whose every binding
    is a plain scalar renderer on a top-level field. A route refresh is not a
    reason to ask: it re-renders the page from the server and never reads these
    values.
  - **Nothing populated moved → no request.** The fields the editor changed are
    taken from the message and everything else is carried over from what the last
    merge resolved. Typing into a text field costs nothing.
  - **Otherwise one request opens the burst and one closes it.** The rest share
    the request that follows the window, which is the scheduler's `debounceMs`;
    `debounceMs: 0` turns the window off and keeps the two skips. The page never
    waits for a shared request — it renders what it already has, and the answer
    refines it when it lands.

  A field that names a document is never rendered from the bare id the panel posts
  for it: the value the last merge resolved stays on the page until the new one
  arrives.

  What changes for a page that reads no populated value at all: it no longer sees
  values a collection's `afterRead` hooks would have changed on the way back. Bind
  one field through a relationship path (`data-payload-field="venue.title"`) and
  the page merges as before.

- ee0a3d7: Migration tooling for 2.0. `pll migrate <path>` (the codemods live in
  `payload-live-preview/migrate`) rewrites the 1.x → 2.0 renames and moves from
  the renames ledger (ADR 0007, 2.0 defaults, migration policy, and the renames
  ledger): `isPreviewRequest` → `hasPreviewIntent`, the `createPreviewBindings`
  `authorized` option → `authorization`, the root `fetchPreview*` helpers →
  `definePreview()` on `payload-live-preview/server`. It touches only
  identifiers imported from this package and exits `3` when a site needs a
  human. `pll doctor --v2 <url>` reads a served page's inline configuration and
  reports each readiness row the page runs at its 1.x value — referrer trust,
  message source policy, sanitizer policy, `skipUnchanged` — as `LP0709`, each
  with the option that closes it. docs/migration.md walks the `defaults: 'v2'`
  table row by row with before/after examples.
- 084217a: Add the fragment endpoint to the Next.js adapter, and let every adapter point at
  one.

  Server-rendered boundaries existed only for Astro. That was never a limit of the
  endpoint — its authorization, protocol, limits and registry lookup never touched
  a component system — but the only export lived in `payload-live-preview/astro`,
  so a Next.js project had to import the Astro entry and pass its own `render` to
  get a boundary rendered. The endpoint now lives in
  `@adapters/shared/fragment-endpoint`, and each adapter binds a renderer to it in
  a few dozen lines.

  ```ts
  // app/payload/fragment/route.ts
  import { createFragmentEndpoint, defineFragment } from 'payload-live-preview/nextjs';
  import { Hero } from '@/components/Hero';

  export const POST = createFragmentEndpoint({
    authorizePreview,
    registry: {
      hero: defineFragment(Hero, ({ fields }) => ({ title: String(fields.title ?? '') })),
    },
  });
  ```

  `defineFragment()` pairs a component with the props it takes, so a renamed prop
  is a type error in the registry instead of an empty boundary in the preview.
  React renders through `renderToString()`; `react` and `react-dom` are optional
  peers imported at the first render, so a project that registers no fragment
  never loads them — as `astro` already was for the Astro binding.

  The `fragments: { endpoint }` option moves from the Astro adapter's options to
  the shared ones, so the Next.js, SvelteKit and Nuxt adapters accept it too. It
  only names a same-origin path the runtime posts to; which framework serves that
  path is the endpoint's business.

  A render that throws now also logs the boundary's id and the message once per
  process, outside production. The response stays a generic `500 {"error":"render"}`
  — from the browser a component that throws on every request was indistinguishable
  from a network fault, and nothing said which boundary it was.

- 11dacbf: New: **`<LivePreviewScript />`** from `payload-live-preview/nextjs` — a Next.js
  delivery that charges a public visitor nothing.

  Until now a Next.js project put the script in its root layout by spreading
  `livePreviewScriptProps()`. That helper is synchronous, so it cannot wait for an
  authorization verdict and does not try: it builds the script for whoever is
  asking, and a root layout renders for everyone. Measured on a real site, a
  request with no cookie and no preview intent came back with 195 342 of 254 707
  bytes of preview runtime — 77 % of the page. Next renders a layout's `<head>`
  twice, once into the HTML and once more into the RSC flight payload underneath
  it, so the runtime shipped twice as well.

  `<LivePreviewScript />` is an async server component. It runs the same policy
  the middleware runs — preview intent, then `authorizePreview` — and renders
  nothing at all for a request that is not an authorized preview. Not a bootstrap:
  nothing, the same as the Astro middleware, the SvelteKit `handle` and the Nuxt
  Nitro plugin already deliver.

  ```tsx
  // app/layout.tsx
  import { headers } from 'next/headers';
  import { LivePreviewScript } from 'payload-live-preview/nextjs';
  import { authorizePreviewRequest } from 'payload-live-preview/server';

  export default async function RootLayout({ children }: { children: ReactNode }) {
    return (
      <html lang="en">
        <head>
          <LivePreviewScript
            request={new Request(process.env.SITE_ORIGIN!, { headers: await headers() })}
            inject="always"
            allowedOrigins={[process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!]}
            authorizePreview={(request) =>
              authorizePreviewRequest(request, {
                type: 'payload-session',
                serverURL: process.env.PAYLOAD_URL!,
              })
            }
          />
        </head>
        <body>{children}</body>
      </html>
    );
  }
  ```

  It takes the request as a prop rather than importing `next/headers` itself, the
  same reason `<LivePreviewRouteRefresh />` takes the router's refresh as one:
  `next` is not a dependency of this package. A `Request` is what
  `authorizePreview` and `shouldInject` already receive from the middleware, so one
  options object serves both.

  Next hands a server component the request headers and cookies but not its URL, so
  a layout cannot see `?preview=true` and the default `previewSignals: ['query']`
  cannot fire there. `inject: 'always'` makes the authorization hook the only gate,
  which is the stricter reading anyway; a **page** gets `searchParams` and can pass
  the real URL, which the `signed-token` strategy needs because it binds a token to
  a path. Both recipes are in `docs/nextjs.md`.

  `livePreviewScriptProps()` and `renderLivePreviewScript()` are unchanged and stay:
  the first for a layout that is not gated, the second for HTML a server assembles
  as a string. `delivery: 'asset'` remains the answer for a script built once at
  module scope — a 696-byte bootstrap instead of the runtime. What each choice costs
  a visitor, measured: `docs/deployment.md`.

- 084217a: Add `livePreviewScriptProps()` to the Next.js adapter.

  `renderLivePreviewScript()` returns a complete `<script>` tag, which JSX cannot
  render — a Next layout has to build the element itself. Every App Router project
  therefore wrote the same three lines by hand, and the nonce ended up inside the
  script body rather than on the attribute the framework reads.

  ```tsx
  import { livePreviewScriptProps } from 'payload-live-preview/nextjs';

  const previewScript = livePreviewScriptProps({
    allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!],
    serverURL: process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!,
    mergeDepth: 1,
  });

  <script {...previewScript} />;
  ```

  `renderLivePreviewScript()` stays for HTML a server assembles as a string.

- 084217a: Add `onUnboundChange`, so an edit to a field the page does not bind is no longer
  invisible.

  Patching reaches what the markup annotates. Until now a revision that changed a
  field with no `data-payload-field` anywhere did nothing at all: the preview kept
  showing the old value with no sign that anything had happened. A framework hook
  that re-renders the whole component tree has no such failure mode, and that was
  the one thing the official React and Vue packages did better.

  `onUnboundChange: 'route'` refreshes the route for such a revision instead.
  Where a binding exists the page is still patched in place, focus and scroll
  intact; only the change nothing covers costs a refresh. The default stays
  `'ignore'`, so nothing changes for an existing setup.

  A binding on the field, on its locale-suffixed name, or on a path inside it
  (`hero.eyebrow` covers the field `hero`) all count as covered. The fields Payload
  sends with every document are never counted, and the connection's first message
  is skipped — there every field looks changed and the page has just been rendered
  from them. The refresh reports `LP0807`.

- 2820bbb: Authorized preview context (ADR 0006, authorized preview context: threat model
  and authorization strategies). `authorizePreviewRequest(request, strategy)`
  turns a Payload session, a short-lived signed token (`issuePreviewToken`) or a
  consumer-supplied verifier into one branded `AuthorizedPreviewContext`; a
  refusal is an outcome, never an exception. Every adapter accepts
  `authorizePreview`, and a refusal blocks runtime injection, CSP changes and
  nonce exposure regardless of `autoInject` and `shouldInject`.

  `strict` (default `true`) refuses to start without the hook, without explicit
  `https:` `allowedOrigins`, or with referrer trust, rather than gating a
  response on preview intent alone. `defaults: 'v1'` restores intent-only
  gating, which is announced once per process outside production. The runtime
  option `eventSourcePolicy: 'parent-or-opener'` (the default) accepts updates
  only from the window that framed or opened the page; `'any'` is the 1.x
  behavior.

  `hasPreviewIntent()` is the honest name for what the 1.x `isPreviewRequest()`
  did — detect intent, not authorize — and replaces it; `isPreviewRequest()` is
  removed and `pll migrate` rewrites the call sites.

- 422a71b: Protocol capabilities are observed, not assumed (ADR 0010, protocol
  capabilities are observed, and Payload versions sit behind a profile). Each
  capability names the behavior it gates and the fallback without it
  (`CAPABILITY_DECLARATIONS`), and becomes active by an announced protocol
  version or by observation — the stock Payload admin announces no version, so
  the runtime reads what it can do off its messages. `inspect().protocol` gains
  `observed` (the capabilities seen on the wire) and `profile` (`payload-2`,
  `payload-3` or `unknown`). Payload-version-specific behavior sits behind that
  profile: a Payload 2.x admin, recognized by the schema it sends, populates
  relationships itself, so the runtime does not re-merge its data through the
  REST API. A data update that carries `externallyUpdatedRelationship` fires the
  `relationshipUpdate` event and re-renders every bound field even under
  `skipUnchanged`, because a drawer edit changes populated values, not form
  values.
- 084217a: Make protocol drift visible: LP0503 in the browser, and an issue from the weekly
  watch.

  This package mirrors Payload's postMessage protocol by hand and has no `payload`
  dependency, which is what lets it run on Astro, static pages and plain HTML. The
  price is that a newer admin can send something this runtime does not recognise —
  and until now such a message was dropped in silence, which from the outside looks
  exactly like "live preview stopped working".

  Now a message from an origin the page already trusts that misses the expected
  shape, or carries a type this version has no meaning for, prints LP0503 once with
  the origin and which of the two it was. Once per page: a drifting sender repeats
  the same shape on every keystroke, and thirty identical lines would hide the rest
  of the console. An untrusted origin still says nothing — that is a refusal, not
  drift.

  The weekly protocol watch, which executes the published Payload client and
  asserts the behaviours this package relies on, now files what it found as a
  GitHub issue instead of only turning a scheduled run red. It updates the open
  issue rather than opening a second one, and only for the `latest` matrix entry:
  `canary` churns before it stabilises, and an issue per pre-release would train
  everyone to ignore the label.

- 084217a: Add `payload-live-preview/react`: `useLivePreviewDocument()`, the merged document
  as a hook.

  The package patched the DOM and left the hook to Payload's own package. That is
  the right split for markup a server renders, but a client-rendered app has no
  markup to patch, and the official hook has five behaviours this package already
  solved for its runtime:

  | Case                                 | `@payloadcms/live-preview` 3.88         | This hook                               |
  | ------------------------------------ | --------------------------------------- | --------------------------------------- |
  | `serverURL` with a trailing slash    | every message ignored, silently         | merged                                  |
  | A slow response overtaken by a newer | the older one lands last                | the newer wins, the older is discarded  |
  | The request fails                    | unhandled rejection, page keeps the old | `status: 'unavailable'`, last good kept |
  | HTTP 403                             | the error body becomes `data`           | refused, `data` unchanged               |
  | Two hooks on one page                | one module-level cache, shared          | one session each (ADR 0002)             |

  Each row is asserted twice in this repository: once against this hook, once
  against the official package, which is a devDependency here. If a later release
  changes any of it, the comparison test fails and the claim goes.

  ```tsx
  'use client';
  import { useLivePreviewDocument } from 'payload-live-preview/react';

  const { data, isLoading, status, error } = useLivePreviewDocument<Page>({
    serverURL: process.env.NEXT_PUBLIC_PAYLOAD_URL!,
    allowedOrigins: [process.env.NEXT_PUBLIC_PAYLOAD_URL!],
    initialData: page,
    depth: 1,
  });
  ```

  `{ data, isLoading }` are Payload's two, with the same meaning; `status` and
  `error` are added, so a merge that fails is visible instead of looking like a
  document that did not change.

  The hook re-renders the tree, which loses focus, the caret and every other bit of
  visitor state the DOM runtime keeps — the trade is written down in docs/react.md,
  including when a page wants both. `react` is an optional peer, imported by this
  entry alone; the published file starts with `'use client'`.

- 3c0f1e1: Renderer API and plugin ownership. Renderers may register under namespaced
  custom keys (`data-payload-type="acme:money"`) without weakening the built-in
  field-type safety — an un-namespaced unknown type still falls back to the
  heuristics. `LivePreviewClient` accepts `resolveRenderer(fieldType, target)`
  for explicit resolution ahead of the registry and `renderRichText` for a
  project rich-text renderer shared with SSR (its output is sanitized, and a
  test pins the equivalence with server rendering). Plugins may declare
  `compat: { runtime, protocol }` and are refused when they do not fit;
  `inspect().plugins` lists every plugin with its state and live registrations.
  The ownership contract — ordering, precedence, duplicates, rollback, async
  destroy, return to baseline over repeated cycles — is under test and
  documented in docs/renderers.md.
- 4893767: The replay store for `signed-token` is one atomic `consume(id, expiresAt)`.

  The 1.x store was two calls, `isUsed` and then `markUsed`, and a review of
  1.8.1 named the consequence: two requests carrying the same token that arrive
  together both pass `isUsed` before either reaches `markUsed`, so the optional
  replay protection did not protect against the one case it exists for. The
  package cannot make two calls one step, so the contract is now one call: the
  store checks and records at once (Redis `SET NX PX`, a unique insert) and
  answers `true` when this use was the first. Any other answer refuses the token
  as `replayed`, a throw as `unavailable`.

  The `isUsed`/`markUsed` shape is still accepted as `PreviewTokenReplayChecks`,
  deprecated with the race stated in its notice, and removed in 3.0. A unit test
  pins both halves: the atomic shape admits exactly one of two simultaneous
  requests, the deprecated one admits both.

- 1d5b302: Reveal the edited section in the preview. With `revealEditedField: true`, when
  a field's value changes the preview scrolls that field's bound element into
  view, so the section under the editor's cursor is visible without manual
  scrolling — the route strategy brings up the right page; this brings up the
  right section. It is conservative by design: it scrolls only when the target
  is off-screen and only when the edited field changes, honors
  `prefers-reduced-motion`, and never fights a deliberate manual scroll. Off by
  default.

  Opt-in admin side: `createPreviewFocusReporter` / `reportPreviewFocus` let a
  Payload field component report the focused field (a
  `payload-live-preview-focus` message), so the preview reveals a field the
  cursor moves into even without typing. docs/reveal.md covers both halves.

- 11dacbf: A route refresh the minimum interval holds back is now run once when the
  interval closes, instead of being dropped.

  The route strategy refreshes at most once per `minIntervalMs` (1 000 ms). Until
  now a request that fell inside that window was refused and thrown away, so the
  change that ended a burst of typing never reached the preview at all: two
  unbound changes 286 ms apart produced one refresh, one refusal, and — if the
  editor then stopped typing — a preview that stayed wrong until the next
  navigation. The refused request is now remembered and runs once when the window
  closes; a newer revision takes the pending run over, because its message carries
  the older one's values too. The page is still patched immediately with whatever
  it can show, so nothing waits for the window that did not have to.

  `inspect().route` gained **`refused`**, and refusals no longer count as
  `failed`. A planned pause and a broken request are different things, and one
  number for both made the reading useless — `failed: 3` could mean nothing was
  wrong.

  New: **`<LivePreviewRouteRefresh />`** from `payload-live-preview/react`, and
  `registerRouteRefresh()` for hosts that are not React. A route refresh normally
  fetches the route and morphs it into the living page — on a React page that is
  DOM the reconciler owns, and it was seen to break there once (`removeChild` on
  `null` inside React's commit phase). Given the host router's own refresh, the
  strategy uses it instead: the framework re-renders, there is no morph, and the
  extra HTML request disappears. In Next's App Router:

  ```tsx
  'use client';
  import { useRouter } from 'next/navigation';
  import { LivePreviewRouteRefresh } from 'payload-live-preview/react';

  export function LivePreviewRefresh() {
    return <LivePreviewRouteRefresh refresh={useRouter().refresh} />;
  }
  ```

  Nothing to configure otherwise, and a page that registers no refresh fetches and
  morphs exactly as before. `RouteStrategy.refresh` may now resolve `'refused'`
  alongside `'refreshed' | 'failed' | 'superseded'`; a custom strategy that never
  returns it is unaffected.

- 084217a: Add `routeStrategy`, so a page can refresh its route without configuring a
  fragment endpoint.

  The route strategy used to arrive only inside the fragment prelude, and the
  generator emitted that prelude only for a page with a `fragmentEndpoint`. A
  binding marked `data-payload-strategy="route"`, or one in `<head>`, therefore
  did nothing outside Astro — the one framework with a `createFragmentEndpoint()`
  helper.

  `generateInlineScript({ routeStrategy: true })` and the same option on every
  adapter now emit a second, smaller prelude carrying the route strategy alone:
  2 068 bytes gzip against the fragment prelude's 3 791. Setting both is not a
  double cost — `fragmentEndpoint` wins, because its prelude already contains the
  route strategy.

  A page that sets neither is unchanged apart from 36 bytes gzip: the runtime now
  looks for the second prelude as well.

- 37aca89: Sanitizer policy and Trusted Types. `sanitizerPolicy: 'strict'`, the default,
  strips `id` and `name` (DOM clobbering), strips `data-payload-*` (rich text
  must never add a binding) and passes other `data-*` only when listed in
  `allowedDataAttributes`; `'compat'` is the 1.x behavior and comes back with
  `defaults: 'v1'`. Every sanitizer case in the property suite runs under both
  policies, and mutation-XSS, namespace-transition, malformed-`srcset`,
  clobbering and extension-collision vectors are pinned.

  Every HTML sink — the sanitizer's own parse and each renderer write — goes
  through one Trusted Types policy named `payload-live-preview`
  (`TRUSTED_TYPES_POLICY_NAME`) where the API exists; a site enforcing
  `require-trusted-types-for 'script'` lists that name or hands in its own
  policy with `setTrustedTypesPolicy()`.

- 084217a: `LP0409`: the strict sanitizer now says what it removed.

  `sanitizerPolicy` defaults to `'strict'` since 2.0; the 1.x default was `'compat'`, which let `id`, `name` and every `data-*` through. The difference only appears when a binding _writes_ markup, so an upgraded project loses its own hooks at the moment an editor types — in the preview, silently, with nothing in any log. Found by upgrading a real 1.8.1 site: a `data-*` attribute driving a CSS selector disappeared on the first write.

  The removal stays — it is a security decision, and the migration guide has always documented it. What is new is that it is said, once per attribute name, with the reason that applies to that name: `id` and `name` because content that can name an element can shadow a global of that name; `data-payload-*` because a binding inside CMS content would let an editor aim a write at any element on the page; every other `data-*` with the two ways to keep it — `allowedDataAttributes`, or `sanitizerPolicy: 'compat'` for the 1.x behaviour.

  Costs ~130 B gzip in every bundle that carries the runtime, the lean profile included. It buys the one 2.0 change an upgrading project could otherwise only discover by looking at the page.

- 11dacbf: The runtime says so when it writes a different reading of a date, a number or
  a checkbox than the template printed. On the first write to such a binding —
  and only when it carries no `data-payload-format` — the preview holds what the
  element showed against what it is about to show, and reports `LP0412` once if
  they differ, naming both readings.

  It is a diagnostic and nothing else: the value is still written, no strategy is
  asked for a re-render, and a page under `onUnfaithfulPatch: 'ignore'` hears
  nothing. There is no way for the runtime to tell "the template formatted this
  differently" from "the field was edited before the preview connected", so the
  message names both and points at the one attribute that settles either.

- 3c0f1e1: `payload-live-preview/server` is the privileged, server-only surface.
  `definePreview({ serverURL, depth })` binds the Payload origin and **one**
  population depth shared by the initial read and the runtime merge
  (`runtimeOptions` spreads into any adapter). Its `fetchDocument()` /
  `fetchGlobal()` take the authorization — or `null` — as the explicit draft
  decision, accept an `AbortSignal`, time out, and report failure as a typed
  result, or throw `PreviewFetchError` under `errorMode: 'throw'`;
  `onDiagnostic` receives every failure for logs. The subpath re-exports
  `authorizePreviewRequest`, `issuePreviewToken`, `hasPreviewIntent` and the
  binding helpers, so a server file imports one thing, and no browser bundle can
  reach it.

  The root-entry `fetchPreviewDocument()` / `fetchPreviewGlobal()` are removed;
  `pll migrate` rewrites each call to `definePreview()`.

- 1391439: New option `skipUnchanged`, on by default: a binding whose value is
  structurally identical to the one it last applied is not scheduled again.

  Every message from the admin carries the whole document, so on a page with
  many bindings almost every value in a keystroke is unchanged, and rendering it
  again costs a Lexical pass and a sanitizer pass for nothing. The comparison is
  canonical JSON, so a fresh object graph per message still matches; a value
  that cannot be given an identity is always applied; a binding on an element
  the cache has not written before is always applied; and a write the renderer
  refused is not remembered, so the next identical message applies it.

  `dependencies` names fields whose change must re-apply other bindings whatever
  their own value did — `{ price: ['priceLabel'] }`. It is consulted only with
  `skipUnchanged`.

  Renderers and `elementUpdate` listeners stop seeing repeats, which is
  observable: `defaults: 'v1'` or `skipUnchanged: false` restores the 1.x
  behavior. `inspect().revisions.skippedUnchanged` counts the skips. Available
  on the client, the inline runtime and every adapter; what a keystroke costs
  with and without it is in docs/benchmarks.md.

- 084217a: Add the fragment endpoint to the SvelteKit and Nuxt adapters, and a gated
  `boundary()` helper for the markup that marks one.

  Server-rendered boundaries now exist for every framework this package adapts.
  The endpoint itself is the same code as before — authorization, protocol,
  limits, registry — and each adapter binds one renderer to it:

  | Framework | Import                           | Renders with          |
  | --------- | -------------------------------- | --------------------- |
  | Astro     | `payload-live-preview/astro`     | `astro/container`     |
  | Next.js   | `payload-live-preview/nextjs`    | `react-dom/server`    |
  | SvelteKit | `payload-live-preview/sveltekit` | `svelte/server`       |
  | Nuxt      | `payload-live-preview/nuxt`      | `vue/server-renderer` |

  ```ts
  // src/routes/payload/fragment/+server.ts
  export const POST = createFragmentEndpoint({
    authorizePreview,
    registry: { hero: { component: Hero, props: ({ fields }) => heroProps(fields) } },
  });
  ```

  `svelte` and `vue` join `astro`, `react` and `react-dom` as optional peers,
  imported at the first render. Nuxt's binding takes a `Request` — what
  `toWebRequest(event)` makes of an H3 event — so this package needs no `h3`
  dependency to describe its own signature. Svelte's binding delivers `render()`'s
  `body` only: `<svelte:head>` output belongs to the document head, which the route
  strategy owns.

  `createPreviewBindings().boundary('hero', { dependsOn: ['title'] })` writes the
  boundary attributes under the same authorization gate as `bind()` — a registry id
  and the fields it depends on describe the content model as much as a field name
  does — and refuses an id the endpoint would refuse, instead of leaving a boundary
  that silently never renders.

  Two notes the guides now carry, both learned from the fixtures: Svelte's server
  renderer keeps its component context in a module variable, so the binding imports
  `svelte/server` by name and the consumer's bundler resolves it in the same graph
  as the components; and Nitro's rollup needs `@vitejs/plugin-vue` to read a
  single-file component inside the server bundle.

- 33ae375: Four focused package entries join `payload-live-preview/core` and
  `payload-live-preview/server`: `payload-live-preview/client` (the
  `LivePreviewClient` and `initLivePreview()`), `payload-live-preview/structural`
  (the structural array renderer, the keyed morph and the dependency helpers),
  `payload-live-preview/lexical` (the Lexical renderer and its registries) and
  `payload-live-preview/plugins` (the plugin manager, plugin types and the
  built-in plugins). Each ships ESM and CommonJS with self-contained
  declarations and its own API report, and is verified from the packed tarball.
  The root barrel is unchanged (ADR 0012, package topology and delivery
  profiles).
- 084217a: Add `createUnboundFieldsOverlayPlugin()`: a development overlay that lists the
  fields an update carried and the page has nowhere to put.

  ```ts
  import { createUnboundFieldsOverlayPlugin } from 'payload-live-preview/plugins';

  void client.use(createUnboundFieldsOverlayPlugin());
  ```

  Annotating a template is the work this package asks for, and the hard part is
  knowing what is still missing. `inspect().bindings.orphanFields` answers that in
  the console — the wrong place while you are editing markup. The overlay puts the
  same answer in the preview, and a click copies `data-payload-field="…"` for the
  field you picked.

  It recomputes on every update from the message's own fields and the bindings
  currently in the DOM, so entries disappear as you save the file that binds them.
  The rule for "covered" is the runtime's own: the fields Payload sends with every
  document never appear, a locale-suffixed name counts, and a binding on a path
  inside a field — `hero.eyebrow` for `hero` — covers it.

  It mounts only when the client runs with `debug: true`, and it is a plugin rather
  than part of the runtime so that no page carries a development tool it did not
  ask for: the inline script's byte budget is unchanged by it.

- 11dacbf: The line about a Lexical block with no renderer now says what happened to it,
  not what was meant to happen. `LP0410` used to be reported while the block was
  being rendered — before the write knew whether the server's markup for it could
  be kept — so on a page where the pairing failed the console said "keeping what
  the server rendered" while the image was being deleted. The write speaks now,
  after the fact, in two texts: `LP0410` when the server's markup stands, and the
  new `LP0413` when it is gone. The second is also the finding `onUnfaithfulPatch`
  acts on, so a fragment or route strategy redraws the region where the page has
  one.

  `inspect()` gains a `fidelity` section: `{ mode, unfaithful, escalated, fields }`.
  `unfaithful` counts every binding the runtime knew it could not patch faithfully
  (once per element, under every mode, `'ignore'` included), `escalated` how many
  of those a strategy was handed. A positive `unfaithful` beside `escalated: 0`
  and `route.handler: false` is the reading a page with a degraded preview and no
  strategy shows — three facts that were not visible from the outside before.

  `lexicalToHtml()` no longer writes to the console for such a block. Its options
  take an `onUnrenderedBlock(blockType, placeholderClass)` listener instead, and
  `RenderNodeContext` carries it to the node renderers; a custom node renderer
  that wraps blocks passes it on by rendering through `ctx.renderChildren`, as
  before.

- 084217a: Add `data-payload-format`, so a bound date or number can be written the way the
  page writes it.

  Until now a bound date was always a localised date and time, and a bound number
  always the locale's plain grouping. A template that shows `17 October 2026` or
  `€12.00` therefore had to leave those fields unbound — and an unbound field is
  one an editor changes without seeing anything happen.

  ```astro
  <time data-payload-field="startsAt" data-payload-format="date:long">17 October 2026</time>
  <span data-payload-field="price" data-payload-format="currency:EUR">€12.00</span>
  ```

  The vocabulary is closed — `date`, `date:short|medium|long|full`, `time`,
  `datetime`, `number`, `number:0-4`, `currency:XXX`, `percent` — because anything
  a page could pass beyond it would be code running inside the preview. An unknown
  value reports `LP0408` once for that element and keeps the default formatting.

  No relative form ("in 3 days"): choosing the unit and its rounding is policy
  rather than formatting.

- 084217a: Add `payload-live-preview/vue`: the same merged document as a composable.

  ```vue
  <script setup lang="ts">
  import { useLivePreviewDocument } from 'payload-live-preview/vue';

  const { data, isLoading, status, error } = useLivePreviewDocument<Page>({
    serverURL: import.meta.env.PUBLIC_PAYLOAD_URL,
    allowedOrigins: [import.meta.env.PUBLIC_PAYLOAD_URL],
    initialData: props.page,
    depth: 1,
  });
  </script>
  ```

  It is the React hook's session with Vue's reactivity on top — the four returned
  values are refs — so the five differences from `@payloadcms/live-preview` hold
  here too: a trailing slash on `serverURL` still merges, a slow response never
  overwrites a newer one, a failed request keeps the last good document, an HTTP
  error body never becomes the document, and two composables on one page have two
  caches.

  Call it from `setup()` or inside an `effectScope()`. The subscription is released
  with that scope; a call without one throws instead of leaking a window listener
  and a request in flight for the life of the page.

  `vue` is an optional peer, imported by this entry alone. With the SvelteKit and
  Nuxt fragment endpoints and the React hook, the package now covers both official
  live-preview packages and every framework it adapts.

- 084217a: Setup in one line per framework.

  `payload-live-preview/nuxt-module` is a Nuxt module: add it to `modules` and write the options under `livePreview` in `nuxt.config.ts`. It generates the Nitro plugin you would otherwise have written into `.nuxt/` and registers it, so the generated file stays readable as the hand-written setup it replaces. Options are serialized into it, which is why `authorizePreview` and `shouldInject` are not part of the module's option type — a preview that needs either still registers `livePreviewNitroPlugin()` by hand.

  `withLivePreview(nextConfig, { allowedOrigins })` from `payload-live-preview/nextjs` writes what only `next.config.ts` can give a preview: `private, no-store` on requests carrying preview intent, appended to an existing `headers()` rather than replacing it, plus the admin host in `allowedDevOrigins`. It writes no CSP — a config rule cannot run `authorizePreview` — so `frame-ancestors` for the admin origin comes from `createLivePreviewMiddleware`.

  SvelteKit needed nothing: `livePreviewHandle` is already a single export in `hooks.server.ts`.

### Patch Changes

- 422a71b: The Nuxt adapter accepts `shouldInject`, like the other three. One behavioral
  suite drives all four adapters through the same cases — injection on preview
  intent, CSP modes, the one-nonce rule, authorization refusal — which is how
  the gap was found.
- bbd8195: The Next.js, SvelteKit, Nuxt and Astro adapters share one preview policy for
  intent detection, injection, CSP and nonce handling instead of carrying four
  copies of it. Behavior, options and public exports are unchanged;
  `shouldInject` is consulted only once preview intent is established.
- 084217a: Docs: one page that says what the package is, and a reason beside every option.

  `docs/architecture/overview.md` is the map the decision records never had: two screens and the one message that crosses between them, the five objects that answer the two hard questions — the decision, the authorization, the binding, the strategy, the runtime — the three strategies with when each is the right one, and one line of justification for every rule the records expand on, each linked to its record. `docs/options.md` gains the same treatment from the other side: the forty-five rows are grouped into the eight decisions they actually represent, so the table reads as eight questions rather than a list.

  Two types are gone, both concepts with no remaining reason: `PreviewBindingsCommonOptions`, a one-member base left behind when its sibling options type was removed in 2.0, and `AnnotatableEntry`, which had one member and one use. The public surface is five declarations smaller than before this pass.

- d2c5250: An array row that does not carry one of the template's fields renders that
  placeholder as nothing, instead of printing `{{field}}` into the page. Adding a
  row and not filling every field is the normal first second of editing one, and
  until now the editor watched template syntax appear in the preview. A
  placeholder that _no_ row can fill is still written out: that one is a typo in
  the template, and hiding it would hide the mistake.
- 084217a: Lead the documentation with the boundary, not the field binding.

  On a server-rendered page one attribute per component is enough: the region is
  rendered again from the unsaved form state, so conditional sections and derived
  values stay correct without naming a single field. The docs led with per-field
  annotation instead, which made the package look like more work than it is —
  three lines against twelve for the same component, and the twelve-line version
  still misses the section that only exists when a field is set.

  `bindings.md` now opens with the choice and what each option costs: a boundary
  needs a server at request time and the fragment endpoint; field bindings work on
  a static build and keep focus and the caret where a re-render would not — which
  is why both together, boundary for the component and bindings for the fields
  being edited, is the normal case rather than a compromise. `README.md`,
  `astro.md` and `hybrid.md` follow the same order.

  No behaviour changes; every attribute in the docs already existed.

- dca7a18: `pll-codegen` names the missing optional peer instead of failing with a
  module-resolution stack trace. `ts-morph` reads a Payload config, and nothing
  else in the tool needs a TypeScript compiler, so it is now loaded on first use:
  `pll-codegen --help`, `pll-codegen annotate --help` and a usage error all answer
  without it, and a run that does need the schema exits 1 with
  `pll-codegen needs ts-morph: npm install --save-dev ts-morph` — the sentence
  `pll migrate` already printed for the same peer.
- f350cfe: `withLivePreview()` no longer writes a `Content-Security-Policy` header.

  A `next.config` header rule cannot run `authorizePreview`, so it could never be
  where a privileged response change is decided. It could not widen
  `frame-ancestors` safely either: Next collects every matching rule into one
  object keyed by header name and applies it with `setHeader`, and this package's
  rules are appended after yours, so the policy it wrote replaced the one your
  site already sends. Measured on Next.js 16.3.4: a site whose own rule sends
  `frame-ancestors 'none'` answered a bare, unauthenticated `/?preview=true` with
  `frame-ancestors 'self' <admin>` and nothing else — its `script-src` and every
  other directive gone, for anyone who appends the query parameter.

  `frame-ancestors` for the admin origin comes from `createLivePreviewMiddleware()`,
  which merges into an existing policy and only for a request the policy engine
  authorized. The rule still marks an intent-bearing request `private, no-store`,
  and `withLivePreview()` still adds the admin host to `allowedDevOrigins`.

- dca7a18: `pll doctor` no longer reports `X-Frame-Options: SAMEORIGIN` as an error when it
  was not told which origin embeds the preview. The header refuses a frame from
  another origin; where the admin and the site share one, the preview runs, and
  calling that an error made the audit fail a deployment with nothing wrong with
  it.

  **If you gate CI on the exit code, read this:** an anonymous probe of a page
  serving `SAMEORIGIN` — `pll doctor <url>` with no `--admin` — now ends with
  exit 0 and a warning, where it ended with exit 2 and an error. Nothing else
  moves: with `--admin` a shared origin was already silent and a foreign one is
  still an error, and `DENY` stays an error in every case, because no origin
  makes it harmless. The warning names the condition and asks for `--admin` so
  the next run can decide.

- 4f1f829: The doctor's line about a script without a defaults marker named 2.0.0-rc.0, a
  version that was never published: Changesets carries the beta's number on when
  the pre tag changes, so the first candidate is rc.1, and rc.1 is where the
  marker shipped. The reader of that line is someone deciding whether their page
  is old enough to explain a warning, so the number has to be one they can find.
- 1af4696: `pll doctor --v2` no longer reports four readiness gaps on every 2.0 page. It read an empty slot of the inline configuration as the 1.x value, while the 2.0 runtime runs the 2.0 one. The inline script now names the defaults it was generated against, and the doctor reads that instead of guessing; a script without it — from 1.x or `2.0.0-beta.0` — is still read as 1.x, and the report says so.

  `generateInlineScript({ defaults: 'v1' })` restores the 1.x runtime rows, as documented. It wrote the same configuration as the 2.0 default before, so a page built by hand ran the strict sanitizer, skipped unchanged bindings, accepted only its parent or opener and ignored the referrer, although it had asked for 1.x. The adapters resolved the profile themselves and were not affected.

- d975582: A drawer edit reaches the page even when the panel supersedes the message that
  carried it.

  Payload posts `externallyUpdatedRelationship` twice for one drawer save, back to
  back. The runtime reads the event as an edge, so it is news on the first of the
  two messages: that revision forces the re-render and asks the server for the
  populated document. The second message is the repeat — it forces nothing and
  asks nothing — and it supersedes the first before the answer arrives. The
  populated document was then dropped with the revision that ordered it, and the
  page kept the values from before the drawer was opened.

  Measured against Payload 3.88 with `mergeDepth: 1` and a global whose `author`
  points at another collection: three revisions accepted, one superseded, two
  requests sent, and every write on the page belonged to the repeat and carried
  the old name; the answer to the second request had the new one. The obligation
  to render now passes from a superseded revision to the one that supersedes it,
  and stops at the revision that completes — so the repeat asks, and the name the
  editor just typed lands. `relationshipUpdate` still fires once per drawer save.

- ca056c1: `inspect().fidelity` now counts the third cause it always named: a changed field
  the page has no binding for at all.

  `onUnfaithfulPatch` acts on three causes — a value no renderer can represent, a
  Lexical block whose markup the write has to drop, and a changed field with no
  binding anywhere. Only the first two reached the ledger: they name an element,
  and the counter was reached from the write. The third is decided one step
  earlier, where there is no element to write to, so a page that binds `title` and
  is sent an edited `tagline` refreshed its route (`LP0807`) and still reported
  `{ unfaithful: 0, escalated: 0, fields: [] }` — under every mode, and on a page
  with no strategy at all, which is the page the reading exists for.

  The finding is now recorded once per field name, under every mode and whether or
  not anything can be done about it, and `escalated` counts the ones a route
  refresh answered. Nothing else moves: `'warn'` still adds no line of its own
  (`LP0201` already names the field), `'ignore'` still keeps the stale value, and
  the default still refreshes the route exactly where it did before.

- ca056c1: The fragment endpoint answers a body it could not parse with `400 shape`
  instead of `413 body`.

  `readBody()` returned `null` both for a body over the 64 KiB limit and for one
  that is not JSON, and the caller turned every `null` into "413 Payload Too
  Large" — so eight bytes of `not json`, an empty body and a truncated object all
  came back as too large, on all four adapters, while `123` and `{"a":1}`
  correctly came back as the wrong shape. The refusal was right and its reason was
  wrong, which for a deliberately generic refusal is the one failure that costs a
  reader time.

  Both statuses and both words were already in the abuse model (ADR 0011 §4): a
  refusal still carries a status and one generic word, never a reason. What is
  accepted does not change, and the fragment client is unaffected — it maps every
  refusal but 401/403 to `LP0801`, whatever the status.

- d975582: A fragment that falls back to a patch now says so on the debug log, not only on
  the `error` event.

  `LP0801` is documented as a code that appears in log output _and_ on the `error`
  event, and `debug: true` is how a page asks to see it. It never appeared:
  `context.failed(...)` emitted the two events and logged nothing, and the one
  `deps.log(…, 'LP0801', …)` in the strategy runner sat in the `catch` around the
  strategy's `render()` — a path the supplied fragment strategy never takes,
  because it answers a timeout, an invalid response or a refusal with an outcome
  instead of throwing. Measured with a 60 ms timeout against an endpoint that
  never answers: `inspect().fragments.failed` 1, an error event carrying LP0801,
  and not one line in the runtime's log sink or on `console.debug`.

  The line is written where the failure happens, so LP0801, LP0802 and LP0803 each
  reach the log with the boundary and the reason they belong to.

- 33ae375: Compatibility claims are what the tests run. The README compatibility table is
  rendered from the framework versions the fixtures install, and a check fails
  when the table, a fixture lockfile or the test matrix disagree. The
  Astro-served browser specs run on Astro 4, 5, 6 and 7, which is the evidence
  behind the `>=4 <8` peer range (ADR 0009, the Astro peer range is what CI
  runs). The built adapters and the server entry also execute inside a
  Web-platform-only context — no `process`, `Buffer` or `node:` modules — so
  edge compatibility is a passing test rather than a claim.
- d975582: LP0408 now says what it does: an unknown `data-payload-format` leaves the
  renderer's default formatting in place rather than writing the value unformatted.

  `data-payload-format="bogus"` on a number binding writes `4,200`, not `4200` —
  the renderer's own `Intl` default, because an unrecognised spec only means "no
  options from the attribute". The sentence in the code, the generated diagnostic
  table, the binding guide and the warning the runtime prints all said
  "unformatted". Only the words change; the formatting itself is unchanged.

- 33ae375: The keyed morph no longer moves a retained element to step around
  whitespace-only text nodes the template does not render. Markup that keeps
  its source indentation between elements — Astro 4–6, and most SSR output —
  made the morph re-insert a focused `<input>`, which blurred it and dropped the
  selection.
- 084217a: Fix: a Nuxt production build rewrote the embedded runtime.

  Nitro's rollup replaces `typeof window` with `"undefined"` everywhere in a bundle — string literals included (`@rollup/plugin-replace` with no notion of code versus data). The runtime travels as exactly such a literal, so a `nuxt build` came out with all six occurrences rewritten: every `typeof window` guard in the runtime inverted, and bytes that no longer matched the integrity hash computed over them. `nuxt dev` externalizes the package, which is why the E2E suite never saw it; mounting the new asset route did, as a failing SRI check.

  The generated constants are now emitted as chunks split inside each such token and joined at load (`scripts/serialize-source.ts`). The value is identical and the cost is a few bytes; `.join('')` rather than `+` because esbuild and terser both fold `"a" + "b"` back into one literal and hand the token straight to the next bundler. `process.env`, `import.meta` and `globalThis.process` are treated the same way, and a test asserts no generated file carries one of them whole.

- df911f1: One name and one shape per option, across the adapters, the intent detector
  and the fragment endpoint:

  - `hasPreviewIntent()` takes `allowedOrigins`, the name the adapters, the
    client, the inline config and `pll doctor` use. `adminOrigins` is a
    deprecated alias, removed in 3.0; `allowedOrigins` wins when both are given.
  - `createFragmentEndpoint()` accepts `authorizePreview` — the page
    middleware's hook, with the same callback type and the same rules (a context
    from `authorizePreviewRequest()` authorizes, any other outcome refuses, a
    configuration error propagates) — called with the page request the fragment
    belongs to. `authorize` still takes a strategy; giving both throws at
    construction, naming both.
  - `LivePreviewLocals`, exported from `./astro`, `./sveltekit` and `./nuxt`,
    types what the adapters publish on `Astro.locals`, `event.locals` and
    `event.context` (`livePreviewNonce`, `livePreviewAuthorization`,
    `livePreviewAuthorizationOutcome`). The adapters write through it, so
    `interface Locals extends LivePreviewLocals {}` cannot drift from the code.

- ffb6631: Every release installs the published package from the registry and imports
  every subpath a Node consumer can reach, immediately after publishing.

  Everything before that step reasons about the tarball the release built. This
  proves the artifact the registry serves: installed by a plain `npm install`
  into a directory with no workspace, no lockfile and no local build to fall
  back on, with the optional `ts-morph` peer present so the codegen and migrate
  entries are exercised rather than failing on a missing package. A release
  could otherwise be green end to end and still leave an uninstallable package —
  a file missing from `files`, an export map resolving to nothing, a dependency
  that only existed locally. A subpath added to the package and not to that
  check fails the release rather than going untested.

- 084217a: Docs: what a public visitor actually pays, per delivery, held by tests.

  `docs/deployment.md` gains a table with three outcomes rather than one claim: a setup that decides per request (SvelteKit handle, Nuxt Nitro plugin, Astro middleware) sends a visitor neither runtime nor bootstrap; a statically built Astro site in `mode: 'loader'` and a Next.js layout with `delivery: 'asset'` send the 679-byte bootstrap, which fetches nothing outside a preview; a Next.js layout with the inlined script and an Astro `mode: 'inline'` build send the whole runtime to everyone.

  Every row is pinned by a case in `tests/e2e/specs/public-response.spec.ts`, against the fixture it describes, so the table cannot drift from what the adapters do. Two further cases hold the claims underneath it: the gap between the same page inline and on asset delivery is the runtime, and a request that claims `?preview=true` without passing `authorizePreview` gets the public response byte for byte.

  No behaviour changed. The sentence "a visitor pays nothing" was true of some setups and not others, and now says which.

- 11dacbf: `externallyUpdatedRelationship` is read as an event, not as a flag. Payload's
  panel fills the field from `useDocumentEvents().mostRecentUpdate` — a state that
  every save of the previewed document raises and that nothing ever clears — so
  from the first save on, every message carried it. The runtime read each one as a
  fresh drawer edit: `skipUnchanged` was off for the rest of the session, every
  binding was rewritten on every keystroke, and `relationshipUpdate` fired once per
  keystroke with an event that named the previewed document itself.

  The update now re-renders, and the event now fires, only when the document event
  changed since the last message _and_ names a document other than the one on the
  page. A message that does not say which document it previews still takes the
  event at its word — once. Replaying the recorded Payload 3.88 session
  (`tests/fixtures/wire-corpus/payload-3.88.0.json`, which crosses a save): four
  `relationshipUpdate` events become none, and the writes after the save go from
  none skipped to thirteen.

- 11dacbf: A Lexical block with no registered renderer survives an edit on a page whose
  template wraps the rich text in a `<div class="prose">` — the usual Tailwind
  shape, and the shape the block-keeping write could not see. The write paired
  the bound element's children with the rendered document's positionally, and a
  wrapper is one child where the document has many, so the pairing stopped and
  the empty placeholder was written over the server's `<figure>` after all:
  measured on a Payload 3.88 post, one image and 1 272 characters before an edit
  to the _title_, none and 501 after.

  The write now pairs inside the wrapper and writes into it, so the wrapper — and
  the classes the typography hangs on — stays as well. A wrapper is the bound
  element's only child, a `div`, `section` or `article`, without a binding of its
  own, standing where the rendered document has several elements and unlike every
  one of them; a `<div>` a registered block renders is content, and a paragraph
  typed after it is written beside it, not into it.

- 084217a: Fix: on Vite 8, importing one helper from the root barrel shipped the whole package.

  Vite 8 bundles with Rolldown instead of Rollup. The runtime source is emitted as chunks joined at load, and Rolldown would not prove that call pure, so it kept the array and everything reachable from it: `import { escapeHtml } from 'payload-live-preview'` came out at 32 512 bytes gzip instead of 220. Rollup had dropped it either way, which is why the tree-shaking gate — pinned to Vite 7 — never saw it.

  The expression is annotated `/* @__PURE__ */` now, which both esbuild and terser preserve: the same import is 2 378 bytes gzip on Vite 8 and unchanged on Vite 7. The focused entries (`payload-live-preview/lexical`, `/structural`, `/core`, `/react`, `/vue`, `/plugins`, `/lean`) were never affected and stay within a few percent of their Rollup figures.

  The tree-shaking gate runs on Vite 8 from now on, because that is what Astro 7 and Nuxt install. Every budget in it was re-measured against Rolldown, which is less precise than Rollup at dropping unused declarations out of a bundled module — the numbers moved, the package did not.

- df911f1: The sanitizer policy is per client instance. `sanitizerPolicy` — from the
  client configuration or the inline script — travels with its runtime into
  every renderer's `RenderContext` (`context.sanitizerPolicy`), so two clients
  on one page each sanitize with their own policy, and constructing one no
  longer changes what the other renders. `setSanitizerPolicy()` remains the
  process-wide default for code that calls `sanitizeHtml()` directly, and the
  fallback for a render context without a policy.
- 4893767: The strict-mode refusals name the staged path.

  `strict` is the default since 2.0, and its three startup errors — a missing `authorizePreview`, an empty `allowedOrigins`, a non-https admin origin in production — stop a process that worked on 1.x. Each stated its rule and nothing else, which left an upgrader to discover on their own that a staged path exists.

  They now end with it: `defaults: 'v1'` keeps the 1.x table while you migrate, and `docs/migration.md` has the rest. The rules are unchanged; the way out is in the message that stops you rather than only in a guide you have not opened yet.

  Together with `LP0409` and `LP0501`, this closes the three shapes a 1.x project meets on upgrade: an option whose default flipped in silence, a message quietly refused, and a process that refuses to start.

- 084217a: `livePreviewHandle` composes with SvelteKit's own `Handle` type.

  The returned handle declared a fixed shim for the request event, which worked
  one way only: SvelteKit's real `RequestEvent` is assignable to the shim, but its
  `resolve` — which takes that real event — is not assignable to a resolve that
  takes the shim. Wrapping the handle in one of your own therefore failed to
  compile even though every value matched. It is generic in the event now, and the
  event passes through untouched.

  The adapters also declare what they write to a framework's request context
  (`LivePreviewLocalsSink`) instead of `Record<string, unknown>`: an `App.Locals`
  interface has no index signature, so it was not assignable to a record.

- 33ae375: The root barrel tree-shakes. Importing one symbol from `payload-live-preview`
  ships that symbol, not the whole bundle, because the three things that
  defeated a consumer's bundler are gone: esbuild's `keepNames`, whose helper
  statements cannot be proven pure (name preservation moved to the terser pass
  with the same public allow-list, so `fn.name` on exported classes and
  functions is unchanged); minification in esbuild, which stripped the
  `/* @__PURE__ */` annotations Rollup relies on; and three import-time side
  effects in the library itself (the built-in renderer table, Lexical node
  registration, an eager `TextEncoder`). A test bundles one-symbol consumers
  with Vite against the built package; what one import costs is in
  docs/benchmarks.md. Bundles are 6–7 % smaller as a side effect; the inline
  runtime is unchanged.
- df911f1: Polish from the 2.0 readiness pass.

  - `CachedElement.boundary` is renamed `hidesWhenEmpty`: the flag marks a
    `data-payload-boundary` empty-field anchor that hides itself while its field
    is empty, and the old name read like a fragment boundary. Only a custom
    renderer that inspected the flag is affected; TypeScript reports the old
    name.
  - Constructing a client without a document fails at once with a message that
    names the `root` option, instead of a `TypeError` on the first DOM read in
    `start()`.
  - A route refresh that outlives its timeout is logged as a timeout
    (`LP0801 route refresh timed out after N ms`), not as the browser's
    `AbortError` text.
  - The per-template sanitizer options cache is bounded (64 entries, least
    recently used evicted).
  - `defaults: 'v1'` on `LivePreviewClient` fills every 1.x row
    (`sanitizerPolicy: 'compat'`, `skipUnchanged: false`, referrer detection on,
    any event source). Before this fix the client left the config alone and fell
    through to the runtime's own fallbacks, which are the 2.0 values, so a v1
    client without explicit values sanitized strictly. The inline script was not
    affected: the adapters put the v1 rows on the wire.

- 11dacbf: A Lexical block with no registered renderer no longer deletes the markup the
  server rendered for it. `lexicalToHtml()` renders such a block as an empty
  `<div class="lp-block lp-block--<slug>">`, and until now the `richText` write
  put that empty element on the page over the `<figure><img></figure>` a project's
  own server had already produced for the same block — measured on a Payload 3.88
  post: 1 286 characters and one image before the patch, 501 and none after,
  triggered by an edit to the _title_.

  The write now pairs each placeholder with the element standing in its position
  in the live markup and leaves that element where it is, so the rest of the
  document is written and the block survives. Pairing is positional — the server
  writes no id to match on — and stops where the child counts disagree; then the
  placeholder is written after all, exactly as before.

  New diagnostic **LP0410**, once per block type: `no renderer for block "x";
keeping what the server rendered for it.` Register one with
  `registerBlockRenderer()` (or `registerDefaultBlocks()`) to render it in the
  browser too.

- 084217a: A 1.x project compiles against 2.0 without an edit.

  Measured against the published 1.8.1 declarations rather than assumed, and entry by entry rather than at the root alone: of the 114 names the root entry exported, eight are absent from 2.0, and `./astro` lost four of its own. Seven of those moved behind `definePreview()` or changed shape — `fetchPreviewDocument()`, `fetchPreviewGlobal()` and their option types, and `CAPABILITY_REQUIREMENTS`. One was a plain rename, and that one is back on **both** entries that exported it: `isPreviewRequest` is a deprecated alias of `hasPreviewIntent`, removed in 3.0, so the most common 1.x import keeps working and an editor names the successor at the call site. `./astro` also regained `PreviewSignal`, which 2.0 had stopped re-exporting although the type still exists.

  What is deliberately not aliased is everything whose _meaning_ changed rather than its name: the fetch helpers (`depth` was defaulted independently of the runtime's `mergeDepth`), `CAPABILITY_REQUIREMENTS` (a version map became a declaration table) and `NextMiddleware` (the middleware takes a response now). An alias there would type something the package no longer produces; TypeScript names each of them at the call site instead, and `docs/migration.md` says what to use. The fetch helpers deliberately have no alias: they defaulted `depth` to `1` independently of the runtime's `mergeDepth`, and a shim would restore the mismatch the move exists to remove.

  Verified on a real 1.8.1 consumer, upgraded untouched: 201 Astro files, **0 errors**, two deprecation hints pointing at the two lines that name the old symbol. Before this change the same upgrade needed one hand edit, because `pll migrate` correctly refuses to rename into a module that already binds `hasPreviewIntent` — as that project's own wrapper did — and TypeScript's suggestion for the missing name was `PreviewRequestLike`.

  `payload-live-preview/package.json` is exported now. `require('payload-live-preview/package.json')` is how tooling reads the installed version, and it answered `ERR_PACKAGE_PATH_NOT_EXPORTED`.

- 084217a: The Vite range is recorded and checked instead of assumed.

  `quality/compat-matrix.json` now carries the Vite each supported framework major installs — Astro 4 through 7 pull Vite 5 through 8, SvelteKit 2 accepts 5 through 8, Nuxt 3 pulls 7 — with the date it was measured. The compatibility section of the README states the resulting span from that record rather than from prose beside it.

  `npm run compat:check` stays offline and now fails three further ways: when the devDependency sits behind the newest major the record names, when a framework major the matrix tests falls outside its declared optional peer range, and when a fixture lockfile installs a Vite outside the recorded span. `npm run compat:refresh` re-reads the record from the registry the way `api:update` re-reads the API reports — with the network, for a maintainer to review as a diff.

  This started as an observation: the devDependency stood at Vite 7 while every fixture lockfile installed 8.2.2, and nothing anywhere compared the two. It is now the first thing that gate checks. Renovate also gives a devDependency major its own pull request rather than leaving it in the grouped non-major one, so the proposal arrives before the gate does.

- 422a71b: A wire corpus: messages captured verbatim from real Payload admins (3.85.0
  and 3.88.0) are replayed through the runtime in tests and checked by the
  weekly protocol watch against the official client. The README compatibility
  table carries one row per capture. The bug report template asks for the
  update strategy, the authorization mode and the `__livePreview.inspect()`
  output.

## 2.0.0-rc.1

### Major Changes

- 14e967d: Correctness and hardening pass over the whole package for 2.0.

  **Fixes you can observe**

  - Rich text: Payload 3.x link nodes carry their target in `fields`, which the
    renderer did not read — every link rendered as plain text. Inline blocks and
    tables render as well.
  - The keyed morph could consume live elements when the rendered markup began
    with a comment or indentation the live tree lacked, losing focus and form
    state in exactly the case the morph exists to protect. An attribute with an
    empty value (a boolean marker such as `data-payload-island`) is not a key,
    so sibling markers stop sharing one key, and the morph no longer strips key
    attributes off the page to disambiguate duplicates.
  - Focus and selection are restored after a keyed move, which is a remove and
    re-insert however the node is retained.
  - Strategies were planned against the whole document on every keystroke
    instead of the fields that changed, so a page using fragments re-rendered
    every boundary server-side per keystroke. `dependencies` were silently
    dropped on the route path.
  - With `skipUnchanged`, a route refresh reverted every unsaved field except
    the one being typed in.
  - `revealEditedField` follows nested bindings (`hero.title`, fields inside
    blocks and arrays), reveals after the write lands, and never lets a value too
    large or cyclic to compare claim the reveal from a field that changed. On a
    page previewing several documents it reveals the edited document's binding
    rather than the first element that happens to share the field name, and a
    field the server re-renders behind a `data-payload-fragment` boundary is
    revealed once that boundary has landed — previously it was never revealed at
    all, because only patched bindings were considered.
  - `destroy()` after `suspend()` was a no-op: the screen-reader live region
    leaked and no `destroy` event was emitted.
  - The scheduler could postpone a flush indefinitely under key repeat; it
    flushes within a bounded window.
  - `pll-codegen` could not follow an imported binding to the module that
    declares it, so a config split across files produced no types at all. It
    also refuses to overwrite an existing types file when the schema comes out
    empty.
  - `pll migrate` rewrites only identifiers bound by an import from this
    package, and reports the sites it cannot rewrite instead of leaving a
    dangling call. `pll doctor` no longer evaluates page-supplied JavaScript,
    follows redirects, or hangs on an origin that never answers.
  - Adapters mark every response they change `Cache-Control: private, no-store`
    with `Vary: Cookie`, refuse to rewrite a null-body status, drop
    `content-encoding` and `etag` when they rewrite a body, and keep the CSP
    nonce out of a response header. The SvelteKit handle no longer returns an
    empty page for a chunk without a `<head>`.
  - `mergeCspHeader` merges into every policy of a comma-joined header instead
    of widening the last one, and Nuxt no longer replaces an array-valued CSP
    header.
  - `definePreview` reads drafts with `cache: 'no-store'` and can express
    Payload's `or`/`and` queries.
  - The fragment and route clients no longer reject when a body read is aborted
    by a newer revision, and the fragment endpoint must be genuinely
    same-origin.
  - A binding that renders a sibling field through `data-payload-href`,
    `data-payload-src` or `data-payload-alt` is re-applied when that sibling
    changes. Under `skipUnchanged` only its own value counted, so editing just
    the URL left the link pointing at the old target while its text updated.
  - The Nuxt plugin detects preview intent when Nitro reports a relative
    `event.url`, and sets response headers on the response object rather than
    through a detached function, which threw on a real Node server.

  **Breaking**

  - The sanitizer's default policy is `strict` everywhere, not only inside the
    browser runtime. Server-rendered rich text can no longer introduce `id`,
    `name` or `data-payload-*` attributes. Item templates keep the attributes
    they need through `SanitizeOptions.templateMode`.
  - Lexical output uses classes instead of data attributes, which the strict
    policy strips: `lp-block--<slug>`, `lp-inline-block--<slug>`,
    `lp-relation--<slug>`, `lp-block-<kind>` for the built-in blocks (callout,
    image, video, code, cta), and `lp-align-*` / `lp-indent-*` in place of an
    inline `style`. Block fields are no longer serialized into attributes.
  - `email` is its own renderer and writes a `mailto:` URL; in 1.x it was an
    alias of `url`, which turned an address into a relative link.
  - One value contract for every renderer: an empty value or an unsafe URL
    clears the binding and counts as a write, rather than leaving the previous
    link or image in place. `<img>` writes rebuild or remove `srcset`/`sizes`.
  - Date bindings write local time into `date` and `datetime-local` inputs.
  - `generateInlineScript({ serverURL })` requires an explicit `mergeDepth`, as
    the client and the adapters do. The `nonce` option is gone; pass the nonce to
    `wrapWithScriptTag()`.
  - Removed: the `NextMiddleware` type and the `checkFetchDest` option.
  - `payload-live-preview/migrate`: `Codemod` describes a codemod (id, summary,
    ledger entry) without its `apply`, so importing this entry's types does not
    require `ts-morph` — an optional peer needed only to _run_ `pll migrate` and
    `pll-codegen`. `CodemodEdit` reports line-level edits instead of whole file
    contents, and `pll migrate` exits `3` when a file needs a human.
  - Added: `PreviewAdapterOptions` on every adapter entry; a configuration error
    thrown by `authorizePreview` propagates instead of being swallowed as an
    outage; the authorization outcome on framework locals
    (`LivePreviewLocals`); `defineLivePreviewServerHandler` for Nuxt, which
    decides early enough for pages to read the outcome; and
    `SanitizeOptions.templateMode`.

### Minor Changes

- 084217a: Add `pll-codegen annotate`: put `data-payload-field` where a template already
  prints a field, and report every place it will not guess at.

  ```bash
  npx pll-codegen annotate src/pages --config ../backend/src/payload.config.ts
  npx pll-codegen annotate src/pages --config ../backend/src/payload.config.ts --write
  ```

  Annotating a template by hand is the work this package asks for, and on an
  existing site it is the reason to keep using a hook instead. The codemod does the
  part that is unambiguous: an element whose entire content is one field access
  whose path the schema has — the shape that means the same thing in Astro, JSX and
  Svelte.

  ```astro
  <h1>{page.title}</h1>  →  <h1 data-payload-field="title">{page.title}</h1>
  ```

  Everything else is listed with a reason and left untouched: a value printed
  beside a label (a binding replaces the whole text), a call or an operator (no
  single field to name), a path the schema does not have, an array item inside a
  loop (nothing connects the loop variable to the field), a component's props, and
  anything already annotated. A missing binding costs an editor one invisible edit;
  a wrong one writes a value into the wrong element on every keystroke, and nobody
  looks for that in a diff a codemod produced.

  Nothing is written without `--write`. A dry run that found work exits 3, so a
  pre-commit hook can tell it apart from "nothing to do".

- 084217a: `delivery: 'asset'`: the runtime as a cached file instead of part of the page.

  A preview page carries about 30 KB gzip of runtime today. With `delivery: 'asset'` it carries a bootstrap instead — 679 bytes, measured on the Next.js example — which checks for a preview context and only then fetches the runtime from a route you mount:

  ```ts
  // app/payload-live-preview/[file]/route.ts
  import { createRuntimeAssetRoute } from 'payload-live-preview/nextjs';

  export const { GET } = createRuntimeAssetRoute(livePreviewOptions);
  ```

  The file is named after the hash of its contents, so the response says `Cache-Control: public, max-age=31536000, immutable` and means it, and the bootstrap loads it with `integrity` and `crossorigin="anonymous"`. The route answers that one name and 404s every other, rather than returning current bytes under an old name.

  `createRuntimeAssetRoute()` exists in all three route-serving adapters, each in the shape its framework wants: `export const { GET } = …` for a Next.js route file and a SvelteKit `+server.ts`, and a `Request` → `Response` function for a Nitro handler. What they answer is the same, because delivery is decided once, where the script body is built. Astro already had this as `mode: 'loader'` and keeps it — it emits and serves the file from its own build — but now reads the same asset descriptor rather than a second copy of it, and honours `runtime: LEAN_RUNTIME` there too.

  `RuntimeArtifact` gained `contentHash` and `integrity`, because an artifact that can be served has to be able to name and verify itself.

- 11dacbf: `autoBind: 'unique'` lets the runtime find bindings by value on the
  connection's first message, for a page that carries no `data-payload-field` at
  all. A scalar field whose value is the whole content of exactly one element in
  the body — its only text node, an attribute the writer may set, an `<img src>`
  for an upload — is bound to that element as if the attribute had been written
  there. Found nowhere, more than once, partially or split across nodes: nothing
  is bound, and the field stays as unbound as it was.

  Every guess is stamped onto its element as the attributes a template would have
  carried plus `data-payload-guessed` with the value it matched, is listed in
  `inspect().bindings.guessed`, and appears under its own heading in the
  unbound-fields overlay with the attribute to paste. A declared
  `data-payload-field` always wins; `data-payload-no-bind` keeps a subtree out.
  The option is off by default and is accepted by the client, the inline script
  and every adapter (ADR 0014).

  A route refresh keeps the guesses. The refresh morphs the page toward the
  server's markup, which carries no stamp, so the runtime looks for the guesses
  it already made on the fresh markup — by the value each was found by and by the
  field's current value — and for nothing else; a field the first message did not
  bind is not bound by a refresh either.

- 084217a: `livePreviewAnnotate()`: bindings written at build time, bound to the request's authorization.

  ```js
  // astro.config.mjs
  import { livePreviewAnnotate } from 'payload-live-preview/annotate';

  export default defineConfig({
    vite: { plugins: [livePreviewAnnotate({ inventory })] },
  });
  ```

  A template keeps the markup its author wrote — `<h1>{page.title}</h1>` — and the build rewrites it to `<h1 {...__lpPreview.bind('title')}>`, one helper per file, built from `Astro.locals`. The binding therefore exists for a preview the adapter authorized and does not exist for anyone else: the fixture's public response carries no `data-payload-*` at all, while the tokened one carries exactly the fields the template prints.

  What may be annotated is decided by the same scanner as `pll-codegen annotate` and nowhere else, so the two annotate the same places and refuse the same ones. A statically built page has no request to authorize and emits nothing; `allowPublicBindings: true` writes the plain attribute there instead, which is the same disclosure the codemod makes, said out loud.

  Astro only, and for a reason rather than a lack of time: the rewrite needs a template whose own scope can reach the request context. Frontmatter and `Astro.locals` give that; a Svelte or Vue component does not, since the verdict would have to travel through `load` or a serialized payload, where a function cannot go.

  It hooks `load`, not `transform`. Astro compiles `.astro` in a `transform` of its own registered ahead of anything a config contributes, so by the time a user transform runs the markup is already compiled away — measured with a probe plugin, not assumed. `name`, `enforce` and `load` are the whole surface used, all stable since Vite 5, and the majors it is exercised against are read from `quality/compat-matrix.json` rather than typed here.

  New: `payload-live-preview/annotate`, separate from `./codegen` so a build plugin never drags `ts-morph` into a project, and `previewBindingsFromLocals()` on `payload-live-preview/server` — the one-line helper the generated call uses, and useful by hand. `vite` is now an optional peer (`>=5.4.0 <9.0.0`), never a dependency.

- 11dacbf: When the runtime knows a patch cannot reach what the server would have drawn, it
  now asks a server to draw the region instead of leaving the degraded patch on the
  page. Three findings reach that decision:

  - a renderer that refused the value it was handed — an element with structured
    children (LP0402), an upload or image whose value carries no usable URL, an
    array renderer given something that is not one — or a field type with no
    renderer at all;
  - a Lexical block with no registered renderer whose server markup the write had
    to drop because the live and rendered trees do not line up (the case LP0410
    documents as the one it cannot keep);
  - a revision that changes a field with no binding anywhere, which is also how a
    section the template renders only under a condition looks from the page's side.

  Each escalates to the fragment strategy when a boundary covers the binding and
  to the route otherwise, once per element — a page with neither `fragments` nor
  `routeStrategy` has nothing to escalate to and keeps the patch, exactly as
  before.

  **`onUnboundChange` is renamed to `onUnfaithfulPatch`, and its default changes.**
  The new option takes `'ignore' | 'warn' | 'escalate'` and defaults to
  `'escalate'`; `'warn'` reports the new **LP0411** and keeps the patch; `'ignore'`
  keeps it silently, which is what 2.0 did. `onUnboundChange` still works and still
  decides when it is given — `'route'` means `'escalate'`, `'ignore'` means
  `'ignore'` — and is removed in 3.0.

  A page that configured no strategy sees no change. A page that did, and had left
  `onUnboundChange` at its default, will now refresh its route for a change nothing
  binds; `onUnfaithfulPatch: 'ignore'` restores the old behaviour.

- 11dacbf: On a Nuxt page the runtime's first write no longer lands before Vue has
  hydrated. Measured on the example: the runtime wrote the admin's document at
  25 ms, Vue hydrated at 94 ms and repaired every written value back to the
  server's — quietly, with only a development `console.error` — and what put
  them right again was the mock admin answering the runtime's second `ready`;
  Payload's admin answers `ready` once, so on a real page the first document was
  gone until the editor typed.

  Every script the Nuxt adapter emits now declares `hydration: 'vue'` (the
  second value of the inline option ADR 0015 added), and under it the runtime
  does not start until Vue has mounted the app around the bindings — observed
  through the `__vue_app__` property Vue puts on its container as `mount()`
  returns, with no polling and no armed bootstrap — and, on Nuxt, until a
  Suspense still hydrating at the mount has resolved. The cap, `LP0607` (which
  now names the mount it waited for) and `inspect().hydration` (`mode: 'vue'`)
  are the ones React's case has. The addendum to ADR 0015 records the
  measurement, the signals that were not usable and why, and the failure modes.

- 11dacbf: On a Next.js page the runtime's first write no longer lands before React has
  hydrated. Measured on the example: the runtime started on `DOMContentLoaded`,
  the admin answered `ready` at once, and the document was written 81 ms before
  React walked the server markup — React threw `Hydration failed because the
server rendered text didn't match the client`, regenerated the tree on the
  client and dropped the write, once per page load.

  Every script the Next.js adapter emits now declares `hydration: 'react'` — a
  new inline option, wire slot 23, unset everywhere else — and under it the
  runtime does not start (no `ready`, no listener) until React has committed the
  tree that holds the bindings, observed through React's instrumentation hook
  (`__REACT_DEVTOOLS_GLOBAL_HOOK__`, wrapped when a DevTools extension already
  owns it). A page whose React never commits starts after five seconds and
  reports `LP0607`; `inspect().hydration` reads `waiting`, `committed` or
  `timed-out`. Under asset delivery the bootstrap is a build that arms the
  observation before it fetches the runtime, which may otherwise arrive too late
  to be injected into. ADR 0015 records the decision and its failure modes.

- 4893767: `LP0501` is said out loud when a message is refused for coming from the wrong window.

  `eventSourcePolicy` is `'parent-or-opener'` by default since 2.0, where 1.x accepted any window on a trusted origin. An arrangement whose admin posts from somewhere else — a custom integration, a sibling frame, a harness — therefore stops updating on upgrade, and the refusal only ever reached the debug log, which is off in production and in most development. From the outside that looks like "live preview is broken", with nothing to go on.

  It is now reported once per page, naming the option, its 2.0 default and the 1.x behaviour, the same way `LP0503` reports protocol drift. No new code and no behaviour change: the message stays refused, and `eventSourcePolicy: 'any'` restores the old policy.

  This is the second of the three defaults 2.0 flipped in silence; `LP0409` covers the sanitizer. The third, `skipUnchanged`, deliberately gets no report — it skips writes whose value did not change, which is a cost decision rather than a visible one, and `inspect().revisions.skippedUnchanged` counts them.

- 11dacbf: A keystroke now reaches the preview in one animation frame instead of after the
  whole `debounceMs` window.

  The debounce exists to coalesce a burst of messages into one write, and the
  first message of a quiet phase is not a burst: it was waiting for a window with
  nothing in it to coalesce. The scheduler now applies that first write on the
  next frame and opens the window from there, so everything the burst brings after
  it is still batched exactly as before. Measured in jsdom against the runtime's
  own interaction gate, one isolated keystroke: **66.6 ms p95 → 16.6 ms p95**, and
  the same on a rich-text and a relationship field.

  This is only worth having because `dataMerge` no longer asks Payload on every
  message: a leading write that had to wait for a REST round trip would be a frame
  plus the network. For the common edit — typing into a text field — there is now
  no request and no window between the keypress and the page.

  Nothing to configure. `debounceMs` keeps its meaning for the burst, and
  `debounceMs: 0` behaves as it always did. A field that only the server can
  resolve still shows what the message carried until the shared answer lands, and
  is replaced when it does.

- 084217a: Add `payload-live-preview/lean`: a smaller runtime artifact for pages that need
  less.

  ```ts
  import { LEAN_RUNTIME } from 'payload-live-preview/lean';

  livePreview({ runtime: LEAN_RUNTIME, allowedOrigins: [ADMIN] });
  ```

  24 763 bytes gzip against the full runtime's 30 253. It leaves out the fragment
  and route strategies, the keyed morph, the structural arrays, the item templates
  and the screen-reader announcer; everything else is the same runtime — the same
  message bus, origin rules, merge and renderers for text, numbers, dates, images,
  uploads, relationships and rich text.

  A page that needs one of the omitted features is told so once, with LP0104, and
  its markup is left exactly as the server rendered it. Never half-applied, never
  silent. The two strategies and the lean artifact exclude each other outright, and
  the generator refuses that combination rather than emitting a prelude with
  nothing to talk to.

  It is an imported value rather than a `profile: 'lean'` option because that is
  what keeps it free for everyone else: measured on this package, a string option
  put the second artifact into every adapter entry and grew each by 24 KB gzip.
  This way the bytes follow the import.

- 11dacbf: `dataMerge` now asks Payload only when the answer can change what the page
  shows. Until now every accepted message cost one authenticated POST to the REST
  API: eighteen keystrokes, eighteen requests, and nineteen of them on a page with
  no binding at all.

  Three decisions, in this order (`src/core/merge-need.ts`):

  - **Nothing reads a populated value → no request.** A page with no binding, no
    island, no `data-payload-fragment` boundary and no `beforeUpdate`/`afterUpdate`
    listener has nobody to hand the answer to; so does a page whose every binding
    is a plain scalar renderer on a top-level field. A route refresh is not a
    reason to ask: it re-renders the page from the server and never reads these
    values.
  - **Nothing populated moved → no request.** The fields the editor changed are
    taken from the message and everything else is carried over from what the last
    merge resolved. Typing into a text field costs nothing.
  - **Otherwise one request opens the burst and one closes it.** The rest share
    the request that follows the window, which is the scheduler's `debounceMs`;
    `debounceMs: 0` turns the window off and keeps the two skips. The page never
    waits for a shared request — it renders what it already has, and the answer
    refines it when it lands.

  A field that names a document is never rendered from the bare id the panel posts
  for it: the value the last merge resolved stays on the page until the new one
  arrives.

  What changes for a page that reads no populated value at all: it no longer sees
  values a collection's `afterRead` hooks would have changed on the way back. Bind
  one field through a relationship path (`data-payload-field="venue.title"`) and
  the page merges as before.

- 084217a: Add the fragment endpoint to the Next.js adapter, and let every adapter point at
  one.

  Server-rendered boundaries existed only for Astro. That was never a limit of the
  endpoint — its authorization, protocol, limits and registry lookup never touched
  a component system — but the only export lived in `payload-live-preview/astro`,
  so a Next.js project had to import the Astro entry and pass its own `render` to
  get a boundary rendered. The endpoint now lives in
  `@adapters/shared/fragment-endpoint`, and each adapter binds a renderer to it in
  a few dozen lines.

  ```ts
  // app/payload/fragment/route.ts
  import { createFragmentEndpoint, defineFragment } from 'payload-live-preview/nextjs';
  import { Hero } from '@/components/Hero';

  export const POST = createFragmentEndpoint({
    authorizePreview,
    registry: {
      hero: defineFragment(Hero, ({ fields }) => ({ title: String(fields.title ?? '') })),
    },
  });
  ```

  `defineFragment()` pairs a component with the props it takes, so a renamed prop
  is a type error in the registry instead of an empty boundary in the preview.
  React renders through `renderToString()`; `react` and `react-dom` are optional
  peers imported at the first render, so a project that registers no fragment
  never loads them — as `astro` already was for the Astro binding.

  The `fragments: { endpoint }` option moves from the Astro adapter's options to
  the shared ones, so the Next.js, SvelteKit and Nuxt adapters accept it too. It
  only names a same-origin path the runtime posts to; which framework serves that
  path is the endpoint's business.

  A render that throws now also logs the boundary's id and the message once per
  process, outside production. The response stays a generic `500 {"error":"render"}`
  — from the browser a component that throws on every request was indistinguishable
  from a network fault, and nothing said which boundary it was.

- 11dacbf: New: **`<LivePreviewScript />`** from `payload-live-preview/nextjs` — a Next.js
  delivery that charges a public visitor nothing.

  Until now a Next.js project put the script in its root layout by spreading
  `livePreviewScriptProps()`. That helper is synchronous, so it cannot wait for an
  authorization verdict and does not try: it builds the script for whoever is
  asking, and a root layout renders for everyone. Measured on a real site, a
  request with no cookie and no preview intent came back with 195 342 of 254 707
  bytes of preview runtime — 77 % of the page. Next renders a layout's `<head>`
  twice, once into the HTML and once more into the RSC flight payload underneath
  it, so the runtime shipped twice as well.

  `<LivePreviewScript />` is an async server component. It runs the same policy
  the middleware runs — preview intent, then `authorizePreview` — and renders
  nothing at all for a request that is not an authorized preview. Not a bootstrap:
  nothing, the same as the Astro middleware, the SvelteKit `handle` and the Nuxt
  Nitro plugin already deliver.

  ```tsx
  // app/layout.tsx
  import { headers } from 'next/headers';
  import { LivePreviewScript } from 'payload-live-preview/nextjs';
  import { authorizePreviewRequest } from 'payload-live-preview/server';

  export default async function RootLayout({ children }: { children: ReactNode }) {
    return (
      <html lang="en">
        <head>
          <LivePreviewScript
            request={new Request(process.env.SITE_ORIGIN!, { headers: await headers() })}
            inject="always"
            allowedOrigins={[process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!]}
            authorizePreview={(request) =>
              authorizePreviewRequest(request, {
                type: 'payload-session',
                serverURL: process.env.PAYLOAD_URL!,
              })
            }
          />
        </head>
        <body>{children}</body>
      </html>
    );
  }
  ```

  It takes the request as a prop rather than importing `next/headers` itself, the
  same reason `<LivePreviewRouteRefresh />` takes the router's refresh as one:
  `next` is not a dependency of this package. A `Request` is what
  `authorizePreview` and `shouldInject` already receive from the middleware, so one
  options object serves both.

  Next hands a server component the request headers and cookies but not its URL, so
  a layout cannot see `?preview=true` and the default `previewSignals: ['query']`
  cannot fire there. `inject: 'always'` makes the authorization hook the only gate,
  which is the stricter reading anyway; a **page** gets `searchParams` and can pass
  the real URL, which the `signed-token` strategy needs because it binds a token to
  a path. Both recipes are in `docs/nextjs.md`.

  `livePreviewScriptProps()` and `renderLivePreviewScript()` are unchanged and stay:
  the first for a layout that is not gated, the second for HTML a server assembles
  as a string. `delivery: 'asset'` remains the answer for a script built once at
  module scope — a 696-byte bootstrap instead of the runtime. What each choice costs
  a visitor, measured: `docs/deployment.md`.

- 084217a: Add `livePreviewScriptProps()` to the Next.js adapter.

  `renderLivePreviewScript()` returns a complete `<script>` tag, which JSX cannot
  render — a Next layout has to build the element itself. Every App Router project
  therefore wrote the same three lines by hand, and the nonce ended up inside the
  script body rather than on the attribute the framework reads.

  ```tsx
  import { livePreviewScriptProps } from 'payload-live-preview/nextjs';

  const previewScript = livePreviewScriptProps({
    allowedOrigins: [process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!],
    serverURL: process.env.PUBLIC_PAYLOAD_ADMIN_ORIGIN!,
    mergeDepth: 1,
  });

  <script {...previewScript} />;
  ```

  `renderLivePreviewScript()` stays for HTML a server assembles as a string.

- 084217a: Add `onUnboundChange`, so an edit to a field the page does not bind is no longer
  invisible.

  Patching reaches what the markup annotates. Until now a revision that changed a
  field with no `data-payload-field` anywhere did nothing at all: the preview kept
  showing the old value with no sign that anything had happened. A framework hook
  that re-renders the whole component tree has no such failure mode, and that was
  the one thing the official React and Vue packages did better.

  `onUnboundChange: 'route'` refreshes the route for such a revision instead.
  Where a binding exists the page is still patched in place, focus and scroll
  intact; only the change nothing covers costs a refresh. The default stays
  `'ignore'`, so nothing changes for an existing setup.

  A binding on the field, on its locale-suffixed name, or on a path inside it
  (`hero.eyebrow` covers the field `hero`) all count as covered. The fields Payload
  sends with every document are never counted, and the connection's first message
  is skipped — there every field looks changed and the page has just been rendered
  from them. The refresh reports `LP0807`.

- 084217a: Make protocol drift visible: LP0503 in the browser, and an issue from the weekly
  watch.

  This package mirrors Payload's postMessage protocol by hand and has no `payload`
  dependency, which is what lets it run on Astro, static pages and plain HTML. The
  price is that a newer admin can send something this runtime does not recognise —
  and until now such a message was dropped in silence, which from the outside looks
  exactly like "live preview stopped working".

  Now a message from an origin the page already trusts that misses the expected
  shape, or carries a type this version has no meaning for, prints LP0503 once with
  the origin and which of the two it was. Once per page: a drifting sender repeats
  the same shape on every keystroke, and thirty identical lines would hide the rest
  of the console. An untrusted origin still says nothing — that is a refusal, not
  drift.

  The weekly protocol watch, which executes the published Payload client and
  asserts the behaviours this package relies on, now files what it found as a
  GitHub issue instead of only turning a scheduled run red. It updates the open
  issue rather than opening a second one, and only for the `latest` matrix entry:
  `canary` churns before it stabilises, and an issue per pre-release would train
  everyone to ignore the label.

- 084217a: Add `payload-live-preview/react`: `useLivePreviewDocument()`, the merged document
  as a hook.

  The package patched the DOM and left the hook to Payload's own package. That is
  the right split for markup a server renders, but a client-rendered app has no
  markup to patch, and the official hook has five behaviours this package already
  solved for its runtime:

  | Case                                 | `@payloadcms/live-preview` 3.88         | This hook                               |
  | ------------------------------------ | --------------------------------------- | --------------------------------------- |
  | `serverURL` with a trailing slash    | every message ignored, silently         | merged                                  |
  | A slow response overtaken by a newer | the older one lands last                | the newer wins, the older is discarded  |
  | The request fails                    | unhandled rejection, page keeps the old | `status: 'unavailable'`, last good kept |
  | HTTP 403                             | the error body becomes `data`           | refused, `data` unchanged               |
  | Two hooks on one page                | one module-level cache, shared          | one session each (ADR 0002)             |

  Each row is asserted twice in this repository: once against this hook, once
  against the official package, which is a devDependency here. If a later release
  changes any of it, the comparison test fails and the claim goes.

  ```tsx
  'use client';
  import { useLivePreviewDocument } from 'payload-live-preview/react';

  const { data, isLoading, status, error } = useLivePreviewDocument<Page>({
    serverURL: process.env.NEXT_PUBLIC_PAYLOAD_URL!,
    allowedOrigins: [process.env.NEXT_PUBLIC_PAYLOAD_URL!],
    initialData: page,
    depth: 1,
  });
  ```

  `{ data, isLoading }` are Payload's two, with the same meaning; `status` and
  `error` are added, so a merge that fails is visible instead of looking like a
  document that did not change.

  The hook re-renders the tree, which loses focus, the caret and every other bit of
  visitor state the DOM runtime keeps — the trade is written down in docs/react.md,
  including when a page wants both. `react` is an optional peer, imported by this
  entry alone; the published file starts with `'use client'`.

- 4893767: The replay store for `signed-token` is one atomic `consume(id, expiresAt)`.

  The 1.x store was two calls, `isUsed` and then `markUsed`, and a review of
  1.8.1 named the consequence: two requests carrying the same token that arrive
  together both pass `isUsed` before either reaches `markUsed`, so the optional
  replay protection did not protect against the one case it exists for. The
  package cannot make two calls one step, so the contract is now one call: the
  store checks and records at once (Redis `SET NX PX`, a unique insert) and
  answers `true` when this use was the first. Any other answer refuses the token
  as `replayed`, a throw as `unavailable`.

  The `isUsed`/`markUsed` shape is still accepted as `PreviewTokenReplayChecks`,
  deprecated with the race stated in its notice, and removed in 3.0. A unit test
  pins both halves: the atomic shape admits exactly one of two simultaneous
  requests, the deprecated one admits both.

- 1d5b302: Reveal the edited section in the preview. With `revealEditedField: true`, when
  a field's value changes the preview scrolls that field's bound element into
  view, so the section under the editor's cursor is visible without manual
  scrolling — the route strategy brings up the right page; this brings up the
  right section. It is conservative by design: it scrolls only when the target
  is off-screen and only when the edited field changes, honors
  `prefers-reduced-motion`, and never fights a deliberate manual scroll. Off by
  default.

  Opt-in admin side: `createPreviewFocusReporter` / `reportPreviewFocus` let a
  Payload field component report the focused field (a
  `payload-live-preview-focus` message), so the preview reveals a field the
  cursor moves into even without typing. docs/reveal.md covers both halves.

- 11dacbf: A route refresh the minimum interval holds back is now run once when the
  interval closes, instead of being dropped.

  The route strategy refreshes at most once per `minIntervalMs` (1 000 ms). Until
  now a request that fell inside that window was refused and thrown away, so the
  change that ended a burst of typing never reached the preview at all: two
  unbound changes 286 ms apart produced one refresh, one refusal, and — if the
  editor then stopped typing — a preview that stayed wrong until the next
  navigation. The refused request is now remembered and runs once when the window
  closes; a newer revision takes the pending run over, because its message carries
  the older one's values too. The page is still patched immediately with whatever
  it can show, so nothing waits for the window that did not have to.

  `inspect().route` gained **`refused`**, and refusals no longer count as
  `failed`. A planned pause and a broken request are different things, and one
  number for both made the reading useless — `failed: 3` could mean nothing was
  wrong.

  New: **`<LivePreviewRouteRefresh />`** from `payload-live-preview/react`, and
  `registerRouteRefresh()` for hosts that are not React. A route refresh normally
  fetches the route and morphs it into the living page — on a React page that is
  DOM the reconciler owns, and it was seen to break there once (`removeChild` on
  `null` inside React's commit phase). Given the host router's own refresh, the
  strategy uses it instead: the framework re-renders, there is no morph, and the
  extra HTML request disappears. In Next's App Router:

  ```tsx
  'use client';
  import { useRouter } from 'next/navigation';
  import { LivePreviewRouteRefresh } from 'payload-live-preview/react';

  export function LivePreviewRefresh() {
    return <LivePreviewRouteRefresh refresh={useRouter().refresh} />;
  }
  ```

  Nothing to configure otherwise, and a page that registers no refresh fetches and
  morphs exactly as before. `RouteStrategy.refresh` may now resolve `'refused'`
  alongside `'refreshed' | 'failed' | 'superseded'`; a custom strategy that never
  returns it is unaffected.

- 084217a: Add `routeStrategy`, so a page can refresh its route without configuring a
  fragment endpoint.

  The route strategy used to arrive only inside the fragment prelude, and the
  generator emitted that prelude only for a page with a `fragmentEndpoint`. A
  binding marked `data-payload-strategy="route"`, or one in `<head>`, therefore
  did nothing outside Astro — the one framework with a `createFragmentEndpoint()`
  helper.

  `generateInlineScript({ routeStrategy: true })` and the same option on every
  adapter now emit a second, smaller prelude carrying the route strategy alone:
  2 068 bytes gzip against the fragment prelude's 3 791. Setting both is not a
  double cost — `fragmentEndpoint` wins, because its prelude already contains the
  route strategy.

  A page that sets neither is unchanged apart from 36 bytes gzip: the runtime now
  looks for the second prelude as well.

- 084217a: `LP0409`: the strict sanitizer now says what it removed.

  `sanitizerPolicy` defaults to `'strict'` since 2.0; the 1.x default was `'compat'`, which let `id`, `name` and every `data-*` through. The difference only appears when a binding _writes_ markup, so an upgraded project loses its own hooks at the moment an editor types — in the preview, silently, with nothing in any log. Found by upgrading a real 1.8.1 site: a `data-*` attribute driving a CSS selector disappeared on the first write.

  The removal stays — it is a security decision, and the migration guide has always documented it. What is new is that it is said, once per attribute name, with the reason that applies to that name: `id` and `name` because content that can name an element can shadow a global of that name; `data-payload-*` because a binding inside CMS content would let an editor aim a write at any element on the page; every other `data-*` with the two ways to keep it — `allowedDataAttributes`, or `sanitizerPolicy: 'compat'` for the 1.x behaviour.

  Costs ~130 B gzip in every bundle that carries the runtime, the lean profile included. It buys the one 2.0 change an upgrading project could otherwise only discover by looking at the page.

- 11dacbf: The runtime says so when it writes a different reading of a date, a number or
  a checkbox than the template printed. On the first write to such a binding —
  and only when it carries no `data-payload-format` — the preview holds what the
  element showed against what it is about to show, and reports `LP0412` once if
  they differ, naming both readings.

  It is a diagnostic and nothing else: the value is still written, no strategy is
  asked for a re-render, and a page under `onUnfaithfulPatch: 'ignore'` hears
  nothing. There is no way for the runtime to tell "the template formatted this
  differently" from "the field was edited before the preview connected", so the
  message names both and points at the one attribute that settles either.

- 084217a: Add the fragment endpoint to the SvelteKit and Nuxt adapters, and a gated
  `boundary()` helper for the markup that marks one.

  Server-rendered boundaries now exist for every framework this package adapts.
  The endpoint itself is the same code as before — authorization, protocol,
  limits, registry — and each adapter binds one renderer to it:

  | Framework | Import                           | Renders with          |
  | --------- | -------------------------------- | --------------------- |
  | Astro     | `payload-live-preview/astro`     | `astro/container`     |
  | Next.js   | `payload-live-preview/nextjs`    | `react-dom/server`    |
  | SvelteKit | `payload-live-preview/sveltekit` | `svelte/server`       |
  | Nuxt      | `payload-live-preview/nuxt`      | `vue/server-renderer` |

  ```ts
  // src/routes/payload/fragment/+server.ts
  export const POST = createFragmentEndpoint({
    authorizePreview,
    registry: { hero: { component: Hero, props: ({ fields }) => heroProps(fields) } },
  });
  ```

  `svelte` and `vue` join `astro`, `react` and `react-dom` as optional peers,
  imported at the first render. Nuxt's binding takes a `Request` — what
  `toWebRequest(event)` makes of an H3 event — so this package needs no `h3`
  dependency to describe its own signature. Svelte's binding delivers `render()`'s
  `body` only: `<svelte:head>` output belongs to the document head, which the route
  strategy owns.

  `createPreviewBindings().boundary('hero', { dependsOn: ['title'] })` writes the
  boundary attributes under the same authorization gate as `bind()` — a registry id
  and the fields it depends on describe the content model as much as a field name
  does — and refuses an id the endpoint would refuse, instead of leaving a boundary
  that silently never renders.

  Two notes the guides now carry, both learned from the fixtures: Svelte's server
  renderer keeps its component context in a module variable, so the binding imports
  `svelte/server` by name and the consumer's bundler resolves it in the same graph
  as the components; and Nitro's rollup needs `@vitejs/plugin-vue` to read a
  single-file component inside the server bundle.

- 084217a: Add `createUnboundFieldsOverlayPlugin()`: a development overlay that lists the
  fields an update carried and the page has nowhere to put.

  ```ts
  import { createUnboundFieldsOverlayPlugin } from 'payload-live-preview/plugins';

  void client.use(createUnboundFieldsOverlayPlugin());
  ```

  Annotating a template is the work this package asks for, and the hard part is
  knowing what is still missing. `inspect().bindings.orphanFields` answers that in
  the console — the wrong place while you are editing markup. The overlay puts the
  same answer in the preview, and a click copies `data-payload-field="…"` for the
  field you picked.

  It recomputes on every update from the message's own fields and the bindings
  currently in the DOM, so entries disappear as you save the file that binds them.
  The rule for "covered" is the runtime's own: the fields Payload sends with every
  document never appear, a locale-suffixed name counts, and a binding on a path
  inside a field — `hero.eyebrow` for `hero` — covers it.

  It mounts only when the client runs with `debug: true`, and it is a plugin rather
  than part of the runtime so that no page carries a development tool it did not
  ask for: the inline script's byte budget is unchanged by it.

- 11dacbf: The line about a Lexical block with no renderer now says what happened to it,
  not what was meant to happen. `LP0410` used to be reported while the block was
  being rendered — before the write knew whether the server's markup for it could
  be kept — so on a page where the pairing failed the console said "keeping what
  the server rendered" while the image was being deleted. The write speaks now,
  after the fact, in two texts: `LP0410` when the server's markup stands, and the
  new `LP0413` when it is gone. The second is also the finding `onUnfaithfulPatch`
  acts on, so a fragment or route strategy redraws the region where the page has
  one.

  `inspect()` gains a `fidelity` section: `{ mode, unfaithful, escalated, fields }`.
  `unfaithful` counts every binding the runtime knew it could not patch faithfully
  (once per element, under every mode, `'ignore'` included), `escalated` how many
  of those a strategy was handed. A positive `unfaithful` beside `escalated: 0`
  and `route.handler: false` is the reading a page with a degraded preview and no
  strategy shows — three facts that were not visible from the outside before.

  `lexicalToHtml()` no longer writes to the console for such a block. Its options
  take an `onUnrenderedBlock(blockType, placeholderClass)` listener instead, and
  `RenderNodeContext` carries it to the node renderers; a custom node renderer
  that wraps blocks passes it on by rendering through `ctx.renderChildren`, as
  before.

- 084217a: Add `data-payload-format`, so a bound date or number can be written the way the
  page writes it.

  Until now a bound date was always a localised date and time, and a bound number
  always the locale's plain grouping. A template that shows `17 October 2026` or
  `€12.00` therefore had to leave those fields unbound — and an unbound field is
  one an editor changes without seeing anything happen.

  ```astro
  <time data-payload-field="startsAt" data-payload-format="date:long">17 October 2026</time>
  <span data-payload-field="price" data-payload-format="currency:EUR">€12.00</span>
  ```

  The vocabulary is closed — `date`, `date:short|medium|long|full`, `time`,
  `datetime`, `number`, `number:0-4`, `currency:XXX`, `percent` — because anything
  a page could pass beyond it would be code running inside the preview. An unknown
  value reports `LP0408` once for that element and writes the value unformatted.

  No relative form ("in 3 days"): choosing the unit and its rounding is policy
  rather than formatting.

- 084217a: Add `payload-live-preview/vue`: the same merged document as a composable.

  ```vue
  <script setup lang="ts">
  import { useLivePreviewDocument } from 'payload-live-preview/vue';

  const { data, isLoading, status, error } = useLivePreviewDocument<Page>({
    serverURL: import.meta.env.PUBLIC_PAYLOAD_URL,
    allowedOrigins: [import.meta.env.PUBLIC_PAYLOAD_URL],
    initialData: props.page,
    depth: 1,
  });
  </script>
  ```

  It is the React hook's session with Vue's reactivity on top — the four returned
  values are refs — so the five differences from `@payloadcms/live-preview` hold
  here too: a trailing slash on `serverURL` still merges, a slow response never
  overwrites a newer one, a failed request keeps the last good document, an HTTP
  error body never becomes the document, and two composables on one page have two
  caches.

  Call it from `setup()` or inside an `effectScope()`. The subscription is released
  with that scope; a call without one throws instead of leaking a window listener
  and a request in flight for the life of the page.

  `vue` is an optional peer, imported by this entry alone. With the SvelteKit and
  Nuxt fragment endpoints and the React hook, the package now covers both official
  live-preview packages and every framework it adapts.

- 084217a: Setup in one line per framework.

  `payload-live-preview/nuxt-module` is a Nuxt module: add it to `modules` and write the options under `livePreview` in `nuxt.config.ts`. It generates the Nitro plugin you would otherwise have written into `.nuxt/` and registers it, so the generated file stays readable as the hand-written setup it replaces. Options are serialized into it, which is why `authorizePreview` and `shouldInject` are not part of the module's option type — a preview that needs either still registers `livePreviewNitroPlugin()` by hand.

  `withLivePreview(nextConfig, { allowedOrigins })` from `payload-live-preview/nextjs` writes the two headers a preview needs and only `next.config.ts` can give it: `frame-ancestors` and `private, no-store` on requests carrying preview intent, appended to an existing `headers()` rather than replacing it, plus the admin host in `allowedDevOrigins`. It is gated on intent alone, so a site with its own CSP or a stricter gate keeps using `createLivePreviewMiddleware`.

  SvelteKit needed nothing: `livePreviewHandle` is already a single export in `hooks.server.ts`.

### Patch Changes

- 084217a: Docs: one page that says what the package is, and a reason beside every option.

  `docs/architecture/overview.md` is the map the decision records never had: two screens and the one message that crosses between them, the five objects that answer the two hard questions — the decision, the authorization, the binding, the strategy, the runtime — the three strategies with when each is the right one, and one line of justification for every rule the records expand on, each linked to its record. `docs/options.md` gains the same treatment from the other side: the forty-five rows are grouped into the eight decisions they actually represent, so the table reads as eight questions rather than a list.

  Two types are gone, both concepts with no remaining reason: `PreviewBindingsCommonOptions`, a one-member base left behind when its sibling options type was removed in 2.0, and `AnnotatableEntry`, which had one member and one use. The public surface is five declarations smaller than before this pass.

- 084217a: Lead the documentation with the boundary, not the field binding.

  On a server-rendered page one attribute per component is enough: the region is
  rendered again from the unsaved form state, so conditional sections and derived
  values stay correct without naming a single field. The docs led with per-field
  annotation instead, which made the package look like more work than it is —
  three lines against twelve for the same component, and the twelve-line version
  still misses the section that only exists when a field is set.

  `bindings.md` now opens with the choice and what each option costs: a boundary
  needs a server at request time and the fragment endpoint; field bindings work on
  a static build and keep focus and the caret where a re-render would not — which
  is why both together, boundary for the component and bindings for the fields
  being edited, is the normal case rather than a compromise. `README.md`,
  `astro.md` and `hybrid.md` follow the same order.

  No behaviour changes; every attribute in the docs already existed.

- 1af4696: `pll doctor --v2` no longer reports four readiness gaps on every 2.0 page. It read an empty slot of the inline configuration as the 1.x value, while the 2.0 runtime runs the 2.0 one. The inline script now names the defaults it was generated against, and the doctor reads that instead of guessing; a script without it — from 1.x or `2.0.0-beta.0` — is still read as 1.x, and the report says so.

  `generateInlineScript({ defaults: 'v1' })` restores the 1.x runtime rows, as documented. It wrote the same configuration as the 2.0 default before, so a page built by hand ran the strict sanitizer, skipped unchanged bindings, accepted only its parent or opener and ignored the referrer, although it had asked for 1.x. The adapters resolved the profile themselves and were not affected.

- 084217a: Fix: a Nuxt production build rewrote the embedded runtime.

  Nitro's rollup replaces `typeof window` with `"undefined"` everywhere in a bundle — string literals included (`@rollup/plugin-replace` with no notion of code versus data). The runtime travels as exactly such a literal, so a `nuxt build` came out with all six occurrences rewritten: every `typeof window` guard in the runtime inverted, and bytes that no longer matched the integrity hash computed over them. `nuxt dev` externalizes the package, which is why the E2E suite never saw it; mounting the new asset route did, as a failing SRI check.

  The generated constants are now emitted as chunks split inside each such token and joined at load (`scripts/serialize-source.ts`). The value is identical and the cost is a few bytes; `.join('')` rather than `+` because esbuild and terser both fold `"a" + "b"` back into one literal and hand the token straight to the next bundler. `process.env`, `import.meta` and `globalThis.process` are treated the same way, and a test asserts no generated file carries one of them whole.

- df911f1: One name and one shape per option, across the adapters, the intent detector
  and the fragment endpoint:

  - `hasPreviewIntent()` takes `allowedOrigins`, the name the adapters, the
    client, the inline config and `pll doctor` use. `adminOrigins` is a
    deprecated alias, removed in 3.0; `allowedOrigins` wins when both are given.
  - `createFragmentEndpoint()` accepts `authorizePreview` — the page
    middleware's hook, with the same callback type and the same rules (a context
    from `authorizePreviewRequest()` authorizes, any other outcome refuses, a
    configuration error propagates) — called with the page request the fragment
    belongs to. `authorize` still takes a strategy; giving both throws at
    construction, naming both.
  - `LivePreviewLocals`, exported from `./astro`, `./sveltekit` and `./nuxt`,
    types what the adapters publish on `Astro.locals`, `event.locals` and
    `event.context` (`livePreviewNonce`, `livePreviewAuthorization`,
    `livePreviewAuthorizationOutcome`). The adapters write through it, so
    `interface Locals extends LivePreviewLocals {}` cannot drift from the code.

- 084217a: Docs: what a public visitor actually pays, per delivery, held by tests.

  `docs/deployment.md` gains a table with three outcomes rather than one claim: a setup that decides per request (SvelteKit handle, Nuxt Nitro plugin, Astro middleware) sends a visitor neither runtime nor bootstrap; a statically built Astro site in `mode: 'loader'` and a Next.js layout with `delivery: 'asset'` send the 679-byte bootstrap, which fetches nothing outside a preview; a Next.js layout with the inlined script and an Astro `mode: 'inline'` build send the whole runtime to everyone.

  Every row is pinned by a case in `tests/e2e/specs/public-response.spec.ts`, against the fixture it describes, so the table cannot drift from what the adapters do. Two further cases hold the claims underneath it: the gap between the same page inline and on asset delivery is the runtime, and a request that claims `?preview=true` without passing `authorizePreview` gets the public response byte for byte.

  No behaviour changed. The sentence "a visitor pays nothing" was true of some setups and not others, and now says which.

- 11dacbf: `externallyUpdatedRelationship` is read as an event, not as a flag. Payload's
  panel fills the field from `useDocumentEvents().mostRecentUpdate` — a state that
  every save of the previewed document raises and that nothing ever clears — so
  from the first save on, every message carried it. The runtime read each one as a
  fresh drawer edit: `skipUnchanged` was off for the rest of the session, every
  binding was rewritten on every keystroke, and `relationshipUpdate` fired once per
  keystroke with an event that named the previewed document itself.

  The update now re-renders, and the event now fires, only when the document event
  changed since the last message _and_ names a document other than the one on the
  page. A message that does not say which document it previews still takes the
  event at its word — once. Replaying the recorded Payload 3.88 session
  (`tests/fixtures/wire-corpus/payload-3.88.0.json`, which crosses a save): four
  `relationshipUpdate` events become none, and the writes after the save go from
  none skipped to thirteen.

- 11dacbf: A Lexical block with no registered renderer survives an edit on a page whose
  template wraps the rich text in a `<div class="prose">` — the usual Tailwind
  shape, and the shape the block-keeping write could not see. The write paired
  the bound element's children with the rendered document's positionally, and a
  wrapper is one child where the document has many, so the pairing stopped and
  the empty placeholder was written over the server's `<figure>` after all:
  measured on a Payload 3.88 post, one image and 1 272 characters before an edit
  to the _title_, none and 501 after.

  The write now pairs inside the wrapper and writes into it, so the wrapper — and
  the classes the typography hangs on — stays as well. A wrapper is the bound
  element's only child, a `div`, `section` or `article`, without a binding of its
  own, standing where the rendered document has several elements and unlike every
  one of them; a `<div>` a registered block renders is content, and a paragraph
  typed after it is written beside it, not into it.

- 084217a: Fix: on Vite 8, importing one helper from the root barrel shipped the whole package.

  Vite 8 bundles with Rolldown instead of Rollup. The runtime source is emitted as chunks joined at load, and Rolldown would not prove that call pure, so it kept the array and everything reachable from it: `import { escapeHtml } from 'payload-live-preview'` came out at 32 512 bytes gzip instead of 220. Rollup had dropped it either way, which is why the tree-shaking gate — pinned to Vite 7 — never saw it.

  The expression is annotated `/* @__PURE__ */` now, which both esbuild and terser preserve: the same import is 2 378 bytes gzip on Vite 8 and unchanged on Vite 7. The focused entries (`payload-live-preview/lexical`, `/structural`, `/core`, `/react`, `/vue`, `/plugins`, `/lean`) were never affected and stay within a few percent of their Rollup figures.

  The tree-shaking gate runs on Vite 8 from now on, because that is what Astro 7 and Nuxt install. Every budget in it was re-measured against Rolldown, which is less precise than Rollup at dropping unused declarations out of a bundled module — the numbers moved, the package did not.

- df911f1: The sanitizer policy is per client instance. `sanitizerPolicy` — from the
  client configuration or the inline script — travels with its runtime into
  every renderer's `RenderContext` (`context.sanitizerPolicy`), so two clients
  on one page each sanitize with their own policy, and constructing one no
  longer changes what the other renders. `setSanitizerPolicy()` remains the
  process-wide default for code that calls `sanitizeHtml()` directly, and the
  fallback for a render context without a policy.
- 4893767: The strict-mode refusals name the staged path.

  `strict` is the default since 2.0, and its three startup errors — a missing `authorizePreview`, an empty `allowedOrigins`, a non-https admin origin in production — stop a process that worked on 1.x. Each stated its rule and nothing else, which left an upgrader to discover on their own that a staged path exists.

  They now end with it: `defaults: 'v1'` keeps the 1.x table while you migrate, and `docs/migration.md` has the rest. The rules are unchanged; the way out is in the message that stops you rather than only in a guide you have not opened yet.

  Together with `LP0409` and `LP0501`, this closes the three shapes a 1.x project meets on upgrade: an option whose default flipped in silence, a message quietly refused, and a process that refuses to start.

- 084217a: `livePreviewHandle` composes with SvelteKit's own `Handle` type.

  The returned handle declared a fixed shim for the request event, which worked
  one way only: SvelteKit's real `RequestEvent` is assignable to the shim, but its
  `resolve` — which takes that real event — is not assignable to a resolve that
  takes the shim. Wrapping the handle in one of your own therefore failed to
  compile even though every value matched. It is generic in the event now, and the
  event passes through untouched.

  The adapters also declare what they write to a framework's request context
  (`LivePreviewLocalsSink`) instead of `Record<string, unknown>`: an `App.Locals`
  interface has no index signature, so it was not assignable to a record.

- df911f1: Polish from the 2.0 readiness pass.

  - `CachedElement.boundary` is renamed `hidesWhenEmpty`: the flag marks a
    `data-payload-boundary` empty-field anchor that hides itself while its field
    is empty, and the old name read like a fragment boundary. Only a custom
    renderer that inspected the flag is affected; TypeScript reports the old
    name.
  - Constructing a client without a document fails at once with a message that
    names the `root` option, instead of a `TypeError` on the first DOM read in
    `start()`.
  - A route refresh that outlives its timeout is logged as a timeout
    (`LP0801 route refresh timed out after N ms`), not as the browser's
    `AbortError` text.
  - The per-template sanitizer options cache is bounded (64 entries, least
    recently used evicted).
  - `defaults: 'v1'` on `LivePreviewClient` fills every 1.x row
    (`sanitizerPolicy: 'compat'`, `skipUnchanged: false`, referrer detection on,
    any event source). Before this fix the client left the config alone and fell
    through to the runtime's own fallbacks, which are the 2.0 values, so a v1
    client without explicit values sanitized strictly. The inline script was not
    affected: the adapters put the v1 rows on the wire.

- 11dacbf: A Lexical block with no registered renderer no longer deletes the markup the
  server rendered for it. `lexicalToHtml()` renders such a block as an empty
  `<div class="lp-block lp-block--<slug>">`, and until now the `richText` write
  put that empty element on the page over the `<figure><img></figure>` a project's
  own server had already produced for the same block — measured on a Payload 3.88
  post: 1 286 characters and one image before the patch, 501 and none after,
  triggered by an edit to the _title_.

  The write now pairs each placeholder with the element standing in its position
  in the live markup and leaves that element where it is, so the rest of the
  document is written and the block survives. Pairing is positional — the server
  writes no id to match on — and stops where the child counts disagree; then the
  placeholder is written after all, exactly as before.

  New diagnostic **LP0410**, once per block type: `no renderer for block "x";
keeping what the server rendered for it.` Register one with
  `registerBlockRenderer()` (or `registerDefaultBlocks()`) to render it in the
  browser too.

- 084217a: A 1.x project compiles against 2.0 without an edit.

  Measured against the published 1.8.1 declarations rather than assumed, and entry by entry rather than at the root alone: of the 114 names the root entry exported, eight are absent from 2.0, and `./astro` lost four of its own. Seven of those moved behind `definePreview()` or changed shape — `fetchPreviewDocument()`, `fetchPreviewGlobal()` and their option types, and `CAPABILITY_REQUIREMENTS`. One was a plain rename, and that one is back on **both** entries that exported it: `isPreviewRequest` is a deprecated alias of `hasPreviewIntent`, removed in 3.0, so the most common 1.x import keeps working and an editor names the successor at the call site. `./astro` also regained `PreviewSignal`, which 2.0 had stopped re-exporting although the type still exists.

  What is deliberately not aliased is everything whose _meaning_ changed rather than its name: the fetch helpers (`depth` was defaulted independently of the runtime's `mergeDepth`), `CAPABILITY_REQUIREMENTS` (a version map became a declaration table) and `NextMiddleware` (the middleware takes a response now). An alias there would type something the package no longer produces; TypeScript names each of them at the call site instead, and `docs/migration.md` says what to use. The fetch helpers deliberately have no alias: they defaulted `depth` to `1` independently of the runtime's `mergeDepth`, and a shim would restore the mismatch the move exists to remove.

  Verified on a real 1.8.1 consumer, upgraded untouched: 201 Astro files, **0 errors**, two deprecation hints pointing at the two lines that name the old symbol. Before this change the same upgrade needed one hand edit, because `pll migrate` correctly refuses to rename into a module that already binds `hasPreviewIntent` — as that project's own wrapper did — and TypeScript's suggestion for the missing name was `PreviewRequestLike`.

  `payload-live-preview/package.json` is exported now. `require('payload-live-preview/package.json')` is how tooling reads the installed version, and it answered `ERR_PACKAGE_PATH_NOT_EXPORTED`.

- 084217a: The Vite range is recorded and checked instead of assumed.

  `quality/compat-matrix.json` now carries the Vite each supported framework major installs — Astro 4 through 7 pull Vite 5 through 8, SvelteKit 2 accepts 5 through 8, Nuxt 3 pulls 7 — with the date it was measured. The compatibility section of the README states the resulting span from that record rather than from prose beside it.

  `npm run compat:check` stays offline and now fails three further ways: when the devDependency sits behind the newest major the record names, when a framework major the matrix tests falls outside its declared optional peer range, and when a fixture lockfile installs a Vite outside the recorded span. `npm run compat:refresh` re-reads the record from the registry the way `api:update` re-reads the API reports — with the network, for a maintainer to review as a diff.

  This started as an observation: the devDependency stood at Vite 7 while every fixture lockfile installed 8.2.2, and nothing anywhere compared the two. It is now the first thing that gate checks. Renovate also gives a devDependency major its own pull request rather than leaving it in the grouped non-major one, so the proposal arrives before the gate does.

## 2.0.0-beta.0

Pre-release of 2.0.0. Its changes are listed under 2.0.0.

## 1.8.1

### Patch Changes

- bb05411: Fix: a multiline text field stopped updating after its first update.

  The text renderer writes a value containing newlines as `innerHTML` with `<br>`
  separators. That gives the element element-children, and the guard that
  protects consumer markup — "this element has structured children, refuse rather
  than destroy them" — then fired on the renderer's own output. Every later
  update to that binding was refused with LP0402, and the field stayed frozen for
  the rest of the session while its siblings kept updating.

  The guard now ignores `<br>` children specifically. Its purpose is unchanged:
  it preserves a styled wrapper around the value, and an element whose children
  are nothing but line breaks is not a wrapper — it is the value. A real wrapper
  appearing later is protected exactly as before.

  Found in a real Payload Admin: the failure reproduced three times across
  roughly a thousand browser rounds, always on the one document whose seeded
  quote contained a paragraph break, in both locales.

## 1.8.0

### Minor Changes

- 71c430b: `inspect()` now reports `scheduler.lastFlush.appliedFields`: the field names a
  flush applied, in application order.

  `applied` was a count, and a count cannot separate "this binding was written"
  from "this binding was never scheduled". Both are consistent with a stale
  binding sitting next to a non-zero count.

  This came out of a real diagnosis. A binding stayed stale while two sibling
  fields of the same document updated in the same flush, and the snapshot said
  `applied=3` with only two writes observable in the DOM — connected, nothing
  pending or deferred, gate inactive, no orphan, and (since the previous release)
  no absent field either. Every question the snapshot could answer came back
  clean, and the one that mattered — which three fields those were — could not be
  asked.

  The failure reproduced three times in 320 browser rounds, twice with byte-identical
  counts, so the missing name is a specific field rather than noise.

## 1.7.0

### Minor Changes

- 491d2f9: `inspect()` now reports `bindings.absentFields`: bound fields that an update
  carried no value for.

  A binding whose field is missing from the update is skipped silently — it keeps
  whatever text it already has, and nothing says so. That is the exact opposite of
  `orphanFields` (a value with no anchor), and until now only one half of the pair
  was visible. From the DOM the two indistinguishable cases are "the update never
  arrived" and "the update arrived without this field".

  The gap surfaced while diagnosing an intermittent test failure where one field
  of a document stayed stale while its siblings updated in the same flush. The
  snapshot showed a healthy connection, nothing pending or deferred, an inactive
  visibility gate and no orphan — every question it could answer came back clean,
  because the one that mattered was not being asked.

  Cumulative since start, like `orphanFields`.

## 1.6.0

### Minor Changes

- d8bc7b8: Stop charging every visitor for the editor's runtime. A statically built Astro site has no server to decide per request, so `mode: 'inline'` bakes the whole runtime into every page — around 21 KB gzip that only an editor inside the admin iframe will ever execute.

  `mode: 'loader'` injects a few hundred bytes instead. They run the same preview-context check the runtime would have run, and only when it says yes do they fetch the runtime as a content-hashed asset with an SRI hash. Measured on this repository's Astro fixture: `index.html` drops from 70 314 to 3 151 bytes, per page.

  The asset is configuration-free by design — the bootstrap assigns the config inline, so the file is byte identical for every site on this version. That is what makes it cacheable across pages and deployments, and it is why it cannot carry a deployment secret: there is nowhere for one to go. Its hash and integrity are computed once when this package is built, so a consumer's build does nothing but copy bytes. `astro dev` serves the same path from memory, so a preview behaves identically in development and production.

  The detection is shared with the runtime rather than restated. A second copy would drift, and drift here means a preview that silently never starts.

  The Astro fixture now runs in loader mode, which puts the whole path through the browser matrix in Chromium, Firefox and WebKit. Astro's inline branch is a single `injectScript` call covered by unit tests, and the inline _runtime_ is still driven end to end by the Next.js, SvelteKit and Nuxt fixtures.

## 1.5.0

### Minor Changes

- 8cbe510: Give every diagnostic a stable code. Prose gets reworded; a code does not, so a log filter, an alert rule, or a bug report that names `LP0301` keeps meaning the same thing after the sentence around it is rewritten — and a code is greppable in a way a sentence fragment is not.

  Fourteen codes cover what the runtime reports today, grouped by the question they answer: configuration and origin trust (`LP01xx`), bindings and markup (`LP02xx`), scheduling (`LP03xx`), rendering (`LP04xx`), messages (`LP05xx`), and consumer callbacks (`LP06xx`). Every warning now prints its code, and the `error` event carries `code` alongside the existing `context` — branch on `code`, read `context` for the human-readable origin. `DIAGNOSTIC_CODES` is exported so consumers can name a code instead of copying a literal.

  A test holds the registry against the source tree in both directions: no code is emitted that the registry does not define, and no registry entry exists that nothing reports. `LP0604` is reserved rather than assigned, because a throwing token validator is deliberately treated as a rejection and reported as `LP0502` — there is nothing distinct to report yet, and the number stays reserved rather than being handed to something else.

- a28e955: Let a running preview explain itself. `inspect()` returns a point-in-time snapshot of what the runtime actually sees — bound and orphaned fields, the document owners on the page, the origin it locked onto, revisions accepted and superseded, the negotiated protocol, and the scheduler's pending and deferred work with the visibility gate's threshold and whether it is currently deferring. It performs no I/O and transmits nothing.

  It is reachable where the failures happen: `__livePreview.inspect()` on the global handle every adapter injects, and `client.inspect()` for consumers driving the runtime themselves. Shipping diagnostics to the programmatic client alone would repeat the mistake that made `bindNavigationLifecycle()` unreachable for adapter users in 1.3.0.

  The snapshot is not gated to development builds. It discloses nothing that is not already on the page — the trusted origins are inside the injected script, the field names are `data-payload-field` attributes in the DOM — and a preview that only misbehaves on the deployed site is exactly the case where the information is worth having.

  Fixed along the way: the protocol negotiation compared only the negotiated version, so a remote party announcing version 1 left `protocol.theirs` as `undefined`, indistinguishable from one that never announced at all.

- 73be6a3: Add `pll doctor`, an audit of what a deployment actually serves. `inspect()` answers "what is this runtime doing right now" from inside the page; the doctor answers the question one step earlier, from outside it.

  `npx pll doctor <url> --admin <origin>` fetches the URL twice — once as an ordinary visitor, once with the headers the admin's iframe sends — and reports the difference. That comparison is the whole design. A configuration file can say `allowedOrigins: [...]` while a proxy strips the header, an adapter runs in an inject mode nobody remembers choosing, or a build emits binding attributes on public pages; the gap between what a project believes it is configured to do and what it puts on the wire is where this package's most expensive findings have lived.

  Verified against a real same-origin consumer before release, which immediately paid for itself: the first run produced three findings and all three were wrong for that topology. `'self'` in `frame-ancestors` does name the admin when admin and site share an origin, `X-Frame-Options: SAMEORIGIN` does permit that framing, and a missing inline runtime is expected when the consumer starts `LivePreviewClient` themselves. All three are corrected and pinned by regression tests; a missing runtime is now a warning that names both readings rather than an error that assumes one.

  Seven checks, each stamped with a code: no runtime in the preview response, a missing `frame-ancestors` or one that excludes the admin origin, an `X-Frame-Options` that no CSP can undo, binding attributes served to anonymous visitors, more bindings than the visibility gate writes eagerly, bindings outside every owner marker, and a runtime with nothing to write into. Exit code 2 on any error-level finding, so it drops into CI against a deploy preview; `--json` emits the report as data.

  `analyzeProbe()` is exported from `payload-live-preview/doctor` for callers who fetch the responses themselves — the judging is pure, and only the fetching lives in the CLI. The audit makes exactly the two requests it is told to make, sends no credentials, and reports no telemetry.

## 1.4.1

### Patch Changes

- fd69bde: Make the document lifecycle reachable for adapter users. 1.3.0 shipped `bindNavigationLifecycle()` on the programmatic client, but every adapter injects the inline runtime — a separate build that never carried it — so an Astro, Next, SvelteKit or Nuxt consumer using the documented path got none of it and a back/forward-cache restore still left the preview silently dead. The inline runtime now binds `pagehide` and a persisted `pageshow` itself and releases them on `destroy()`. Soft navigation stays unbound, because only the host knows which event its router fires.
- 652183e: Put the Nuxt adapter under the same browser evidence as the others. Nuxt shipped an adapter but no real-app fixture, so its coverage claim rested on unit and integration tests while Astro, Next and SvelteKit were each driven through a real browser and a real iframe. `examples/nuxt-payload` now runs the Nitro plugin against the same mock admin and the same markup as the other fixtures, and the E2E matrix asserts DOM patching, plain-text XSS handling, preview-only injection and origin enforcement across Chromium, Firefox and WebKit. No runtime code changed — the README simply no longer claims more for Nuxt than was measured, or less.

## 1.4.0

### Minor Changes

- e6b332e: Publish which schema fields a binding can actually address. `pll-codegen --inventory <path>` writes every addressable field as JSON — spelled the way the runtime resolves it — and `checkPreviewBindings()` cross-checks bindings a consumer has already extracted, reporting unknown slugs and fields that no longer exist. The path convention is the part worth publishing rather than documenting: structural containers (`tabs`, `row`, `collapsible`) contribute no segment, arrays address items through `.*`, and blocks through `.*.<slug>`. Markup extraction stays with the consumer, because resolving a binding expression in Astro, JSX or Svelte is framework work this package cannot do generically.

## 1.3.0

### Minor Changes

- b15eb33: Own the document lifecycle instead of leaving it to every integration. `LivePreviewClient` gains `suspend()` and `resume()`, and `bindNavigationLifecycle()` wires them to `pagehide` and a persisted `pageshow`. A back/forward-cache restore does not re-run module scripts, so a client that stays attached across `pagehide` comes back bound to a document the browser froze and thawed, and silently stops updating. Unlike `destroy()`, a suspension keeps plugins, renderers and transforms, so the same client comes back. Soft-navigation cache rebuilds are opt-in per event name, because the package cannot know which framework is present.

## 1.2.2

### Patch Changes

- a1afc20: Report the first flush the visibility gate holds back. The scheduler stops writing offscreen elements once the binding cache exceeds `visibilityGateThreshold` (default 50) and buffers them until they scroll into view; nothing said so, and the symptom — a page that stops updating below the fold the moment it crosses the threshold — is indistinguishable from a broken runtime. Behaviour is unchanged: the knob already existed, it was simply invisible, and the one code path that saw the deferral returned early on the flushes worth reporting.
- dc2b6da: Stop the release-critical mutation gate from failing on measurement noise. The baseline was compared exactly, so a single mutant that survives on one machine and dies on another moved the second decimal and turned scheduling luck into a red release. The policy can now declare how many flipped mutants count as noise; drift inside that band is reported for diagnosis and no longer fails the run, while a drop below the band is still a regression and a gain above it still demands a ratchet. Policies that declare no band keep comparing exactly.

## 1.2.1

### Patch Changes

- 41f2b1a: Wait for npm to actually serve a freshly published version instead of failing the release on the first read.

  npm acknowledges a publish before the new version is readable, and every read the release performs afterwards happened exactly once. All three 1.0.x releases published correctly and then went red: 1.0.5 and 1.1.0 could not observe the version at all, and 1.2.0 saw the metadata but got `ETARGET` when downloading the tarball. Each left the git tag and the GitHub release unmade until the job was re-run by hand.

  Both post-publish reads now retry within a bounded budget — three minutes at five-second intervals — and the first attempt is never delayed, so a registry that is already consistent costs nothing. Only the shapes npm uses while propagating (`ETARGET`, `E404`, `notarget`) are retried; every other failure still fails immediately, so waiting can never mask a real fault.

## 1.2.0

### Minor Changes

- 7dec677: Add `createPreviewBindings()`, an authorization-gated emission unit for binding attributes, so a public response can carry no `data-payload-*` at all.

  Binding attributes are not neutral markup. `data-payload-field` names a CMS field and `data-payload-owner` names a global, a collection and often a document id, so emitting them unconditionally publishes the shape of the content model — and the identity of documents — to every anonymous visitor and crawler.

  The gate itself stays with the application: it is the same verified decision that already controls draft reads and cache policy. What the package now provides is a place to apply that decision once per request, so no individual call site can forget it, and an emission unit that cannot be partially suppressed. While unauthorized, `bind`, `bindByPath` and `owner` all return an empty attribute set.

  That indivisibility is the substantive part. A field travels with its type, locale, rich-text marker and owner; gating only the field name leaves the companions behind, which discloses the taxonomy anyway and leaves the runtime looking at a binding whose field is gone. `BindOptions` therefore gained `richtext`, `html` and `locale`, the companions that previously had to be hand-written as literals next to a gated field.

  The README documents both the gate and a trap it exposes: consumer CSS keyed on `data-payload-*` couples public layout to preview state, so gating emission silently changes what anonymous visitors see.

- a8a972f: `buildLivePreviewUrl` can now decline a document instead of always producing a URL.

  The callback returned `string`, so "this document has no preview target" was unexpressible. A draft without a slug, a collection that is never rendered, a document with no id — each of them fell through to the fallback path and pointed the preview iframe at an unrelated public page. Payload's own `url` callback accepts `null` for precisely this case and then shows no iframe. Consumers were writing guards around the helper to recover that.

  A resolver may now return `null`, and `fallback` accepts `null` to decline every unmapped document. Both forms stay distinguishable at the type level: with string-only resolvers and a string fallback the callback keeps its 1.0 signature and always produces a URL, while using `null` anywhere widens the return type to `string | null`. Existing configurations are unaffected in behaviour and in type.

  An empty string keeps its 1.x meaning and falls back, and a slug mapped explicitly to `null` is now treated as a resolver in its own right rather than as an absent entry.

## 1.1.0

### Minor Changes

- bc21563: Add opt-in document ownership for bindings, so one page can preview several documents without them competing for the same field name.

  A binding's identity was its field path alone. On a page that renders a page global, shared metadata, and a list of collection rows, a field called `title` in any of them matched every `title` on the page, and an update meant for one overwrote all of them. Payload already sends the edited document's identity on every message; the runtime simply never correlated it with the DOM.

  Declare ownership in markup with `data-payload-owner`, resolved from the nearest marked ancestor (the element itself included) so a shell component can own a region without repeating the marker and a nested document can override what it would inherit. The grammar is `global:<slug>`, `collection:<slug>`, or `collection:<slug>:<id>`.

  Enable enforcement with `scopeBindingsByOwner` on `LivePreviewClient` or `generateInlineScript()`. It defaults to `false`, so existing pages keep matching on the field name exactly as before. While enabled, an update reaches only the bindings owned by the document it names, a binding without an owner is never updated, an exact document marker stays unreachable while the message carries no document id, and a message naming neither a global nor a collection changes nothing and warns once. Orphan-field diagnostics became owner-aware, so another document's fields are no longer reported as missing anchors.

  Owner changes are observed like every other binding attribute, including on an ancestor that carries no binding of its own.

## 1.0.5

### Patch Changes

- 6cdea3b: Preserve `ready: true` as a boolean in the minified inline runtime handshake so strict Payload protocol consumers can establish live preview reliably.

## 1.0.4

### Patch Changes

- adeda09: Make live-preview updates revision-safe, discard stale asynchronous work across lifecycle generations, and report only DOM changes that were actually applied.

  Apply plugin transforms consistently, restore layered renderers on teardown, and release every listener, transform, renderer, and cleanup registered through a plugin context. Harden Payload message, merge-path, CSP, and preview-boundary validation while clarifying that preview intent is not authorization.

  Isolate shared accessibility resources across clients while preserving adopted consumer DOM, make binding-cache updates atomic, observe all binding metadata, and keep consumer diagnostics from interrupting event dispatch, updates, fallbacks, or teardown. Apply structural-array DOM changes synchronously so completion events describe real writes and destroyed clients cannot receive deferred transition callbacks. Preserve literal template values, including JavaScript replacement metasequences, and support injected sanitizer documents in Node without browser globals.

  Reconcile SSR-seeded structural arrays without duplicate children, keep mixed keyed moves and updates in final-data order, refresh top-level and nested template metadata, and preflight the complete nested tree so invalid deep markup cannot partially mutate live DOM. Create structural roots through their container document. Built-in no-write paths no longer emit successful update events, while existing custom renderer and scheduler callback return values retain their 1.x semantics.

  Roll back partial runtime startup across observers, message listeners, caches, accessibility leases, ready timers, and inline global-handle publication so transient browser failures can be retried on the same runtime or client; contain later ready-retry transport failures.

  Make timers, animation frames, observers, message listeners, accessibility nodes, and merge attempts retain exact ownership across ineffective cancellation and re-entrant host callbacks. Stale callbacks can no longer clear or publish newer work, and hostile or asynchronous consumer callbacks remain fail-soft without escaping as unhandled rejections.

  Keep consumer installs free of package lifecycle build scripts, preserve the established 1.0.x inline-runtime presence marker, and add isolated strict exact-tarball, export, CLI, type, bundle, and release-after-CI gates that cannot inherit maintainer dependencies; remove unreachable CommonJS artifacts and redundant built-in registrations.

  Minify the narrow `core` entry independently while retaining every callable public export name, declaration, source map, and ESM/CJS condition; the bundle gate now verifies that full callable namespace instead of a hand-picked subset.

  Turn the test environment into an executable quality contract: fail on flaky, skipped, focused, conditional, retried, repeated, or stale-inventory tests; ratchet global, critical-file, and changed-line coverage; enforce dependency layers, cycles, dead code, immutable workflow actions, and exact release-job requirements. Validate the exact package archive with API Extractor reports, positive and negative NodeNext type contracts, publint, ATTW, declaration-condition parity, isolated consumers, and a reviewed public-type-debt ratchet.

  Promote the exact CI-verified npm archive instead of rebuilding at publish time. Bind it to a reproducible commit timestamp and a digest/content manifest, recheck the downloaded workflow artifact, and verify the registry-served bytes before creating the release tag.

  Add Stryker mutation profiles and deterministic fast-check security/lifecycle models, including scheduled high-volume exploration. Add CodSpeed trend collection, WCAG 2.2 AA Axe checks, a 10,000-update forced-GC Node resource gate, and a sustained Chromium update/heap soak, with all expensive exploratory checks separated from the deterministic pull-request lane.

## 1.0.3

### Patch Changes

- Real-Payload protocol coverage + validation robustness.

  - **New contract test** (`tests/integration/real-payload-protocol.test.ts`)
    runs a message captured **verbatim from a running Payload 3.85 admin**
    through the real MessageBus + runtime, asserting text, rich-text
    (real Lexical) and array rendering. This closes the gap the emulated
    E2E fixture left open — "does the runtime handle the shape Payload
    actually sends?" — and documents the layered protocol coverage in the
    README.
  - **Guard robustness:** optional scalar fields now treat `null` the same
    as absent. A real global sends `collectionSlug: undefined`; a JSON
    round-trip or proxy can turn that into `null`. Both are accepted
    rather than dropped as malformed.

## 1.0.2

### Patch Changes

- Hardening from an external code review — closes five real gaps where
  the implementation was weaker than its own comments/docs claimed:

  - **Message validation is now genuinely strict.** A `payload-live-preview`
    message whose `data` is a non-object (string/array/number) was
    previously accepted; a full per-type guard now rejects it (and
    wrongly-typed scalar fields) as `onInvalid('shape')`. The runtime
    enforces `data?: Record<string, unknown>` instead of only asserting it.
  - **Async preview-token validation is serialised in arrival order.**
    Verdicts were dispatched independently, so a slower validation could
    let a later update overtake an earlier one. They now run through a
    single ordered chain.
  - **`destroy()` clears `window.__livePreview`.** It was left pointing at
    the dead API, so a later `bootstrapInlineRuntime()` returned the
    destroyed instance and never restarted. The handle is now removed on
    destroy, so re-bootstrap starts a fresh runtime.
  - **Structural-diff state is genuinely per-instance.** The
    `structural-array` renderer's diff memory (previous values + nested
    store + warning set) moved from module-level `WeakMap`s into
    per-`buildBuiltinRenderers()` closures, so two clients never share
    state and a destroyed client leaves nothing at module scope — making
    the "no module-level singletons" guarantee literally true.
  - **Docs aligned to the code.** The message-bus, structural-applier and
    README/security claims now describe exactly what the implementation
    does.

  No public API changes. New regression tests cover each fix (malformed
  `data` drop, out-of-order async-validation ordering, destroy→rebootstrap,
  and two-instance diff isolation).

## 1.0.1

### Patch Changes

- Provenance-signed maintenance release. No runtime changes since 1.0.0 —
  1.0.0 was published locally (without provenance) to bootstrap the
  package; this release is published through the GitHub Actions pipeline
  with a signed provenance attestation ("published via GitHub Actions" on
  npm) and verifies the automated release chain end-to-end. The CI test
  matrix now also covers Node 26.

## 1.0.0

### Major Changes

- 47bb367: Complete rewrite toward `1.0.0`. Highlights:

  - **Single source of truth**: the inline runtime is now compiled from
    `src/core/runtime.ts` at build time. The `LivePreviewClient` and the
    inline script share every primitive — no more parallel
    implementations to drift out of sync.
  - **Schema-driven engine**: parses Payload's `fieldSchemaJSON`, walks
    arrays/blocks/groups/tabs, and applies id-keyed structural diffs with
    optional View-Transitions animation.
  - **Complete Lexical renderer**: 16 node types including `upload`,
    `relationship`, `block`, `autolink`, `tab`, indent, RTL.
  - **Per-instance architecture**: every primitive is a class; no
    module-level singletons. `destroy()` only affects the calling
    instance.
  - **Adapters**: first-class Astro integration (auto-inject script,
    CSP-managing middleware, `renderLivePreviewScript`), Next.js,
    SvelteKit, Nuxt — all share the same core.
  - **Security**: 100% security-module coverage. Pattern-based
    localhost matcher, handshake-verified origin lock, CSP nonce +
    `'strict-dynamic'` recipe, expanded sanitizer with `<img>`,
    `<figure>`, `<video>`, attribute-safe URL escape, prototype-pollution
    guard.
  - **DX**: strict TypeScript with `exactOptionalPropertyTypes` /
    `noUncheckedIndexedAccess`, ESLint strict-type-checked, vitest with
    95%+ coverage thresholds, Playwright matrix for chromium/firefox/webkit.

  `0.1.0` consumers should follow the migration guide
  (`docs/migration.md`). The public surface has changed materially.

- 912f219: Payload 3.x compatibility and public-release hardening:

  - **REST data merging** (`serverURL` / `apiRoute` / `mergeDepth`):
    updates are re-fetched through the Payload REST API so relationship
    and upload fields render populated — the same strategy as the
    official client. Payload 3.x sends raw form values only.
  - **Fixed head-inline injection**: the runtime now defers startup to
    `DOMContentLoaded` when executed while the document is parsing.
    Previously the Astro integration's injected script crashed on
    `document.body === null` and live preview never started.
  - **Heartbeat disabled by default** (`heartbeatMs: 0`): the Payload
    admin sends no keepalive, so the previous 30 s idle timeout produced
    false disconnects while editors paused typing.
  - **Preview-gated injection**: server adapters now inject only into
    preview requests (`?preview=true` / `?draft=true`,
    `Sec-Fetch-Dest: iframe`, admin referer) by default; use
    `inject: 'always'` for the old behaviour. Fragment responses without
    `<head>` (server islands) are skipped, Astro ≥ 5 prerendering is
    skipped, immutable response headers are tolerated.
  - **CSP defaults fixed**: adapters manage only `frame-ancestors` by
    default (union-merged into any existing policy instead of clobbering
    it). Full `script-src` nonce management is opt-in via
    `manageCsp: 'full'`; `'strict-dynamic'` is opt-in via
    `strictDynamic: true` because it disables `'self'`/host sources and
    broke framework hydration scripts.
  - **Nuxt adapter is now real**: `livePreviewNitroPlugin()` hooks
    `render:html`, injects the script, and merges CSP.
  - **Lexical auto-detection**: rich-text values bound with a bare
    `data-payload-field` render as rich text — `data-payload-richtext`
    is no longer required.
  - **`data-payload-attribute` implemented** with a policed writer
    (event handlers, `style`, `srcdoc`, `formaction`, `id`/`name`
    refused; URL attributes validated). Previously the DSL emitted the
    attribute but the runtime ignored it.
  - **New composable server helpers**: `isPreviewRequest()`,
    `mergeCspHeader()`; `documentSavePlugin` is now actually exported.
  - **Security hardening**: `srcset` candidate URLs validated,
    `lexicalToHtml` honours `setSanitizerDocument()` during SSR,
    protocol-relative external links get `rel="noopener noreferrer"`,
    `<` escaped in the inline config, production warning when origin
    trust rests on `document.referrer` alone.
  - **Protocol honesty**: `previewToken` / `protocolVersion` are
    documented as library extensions (stock Payload sends neither);
    `payload-document-event` and `externallyUpdatedRelationship` typed
    to match the real wire format.
  - Astro peer range is now `>=4.0.0 <8.0.0`. The maintained real-app
    browser fixture currently exercises Astro 7; the peer range is broader
    than that single-major E2E fixture.

  Additional hardening from the pre-release competitive audit:

  - **Referrer trust is now a fallback, not a union member**: once
    explicit `allowedOrigins` are configured, `document.referrer` can no
    longer widen the allow-list (previously a foreign embedder could be
    trusted alongside the pinned admin origin).
  - The inline runtime no longer constructs `new Function` (CSP `eval`)
    — the `import.meta.env` probe is compiled out of the IIFE.
  - Honest Next.js/Nuxt guidance: DOM patching targets server-rendered
    markup; client-rendered React/Vue trees should use the official
    `@payloadcms/live-preview-react`/`-vue` hooks. The Next.js middleware
    is documented as CSP-only (it cannot inject into `NextResponse.next()`).
  - New `payload-live-preview/payload` entry:
    `buildLivePreviewUrl()` generates the `admin.livePreview.url`
    callback from declarative slug → path maps.
  - `mergeFetch` option on `LivePreviewClient` (equivalent of the
    official `requestHandler`) for auth headers / custom proxies.
  - Weekly protocol-watch CI job asserts the wire-format invariants
    against `@payloadcms/live-preview@latest`.
  - Node engines raised to `>=20.19.0` (Node 18/20 are EOL); toolchain
    moved to TypeScript 5.9, Vitest 4, ESLint 10, jsdom 29, esbuild 0.28.

### Minor Changes

- Feature completion for 1.0:

  - **`<RichText />` Astro component** (`/astro/RichText.astro`): SSR-renders
    Lexical fields through the SAME renderer the runtime uses for live
    patches — markup cannot diverge — and emits the binding plus the
    empty-anchor pattern automatically. `registerBlockRenderer` is now
    exported from the main entry for custom block markup.
  - **Draft-first initial loads**: `fetchPreviewDocument()` /
    `fetchPreviewGlobal()` wrap the REST query with draft, depth, locale and
    auth headers. Security clarification: `isPreviewRequest()` detects only
    client-controlled preview intent. Authorize the request with an
    application-owned session or short-lived scoped signature, then pass
    `draft: authorization !== null` and only that authorization's minimum
    request-scoped credentials.
  - **Astro integration `mode: 'middleware'`**: auto-registers the
    preview middleware via `addMiddleware()` + a virtual options module —
    request-time, preview-intent-gated injection for `output: 'server'`
    projects without a hand-written `src/middleware.ts`.
  - **Scroll-preserving reload** in `documentSavePlugin`: the `'reload'`
    strategy (and the revalidate-failure fallback) now restores the
    scroll position after the refresh.
  - **`previewSignals` option** on `isPreviewRequest` and every adapter:
    restrict preview detection to `['query']` for setups that must never
    relax framing headers for unsolicited iframe loads.
  - **Real Next.js and SvelteKit example apps** under `examples/`, both
    E2E-tested (Chromium/Firefox/WebKit) alongside the Astro app —
    51 E2E tests total.
  - **Protocol watch extended to Payload canaries** (4.0 pre-releases)
    as a soft-fail early-warning lane.
  - Benchmarks suite (`npm run test:bench`) with published numbers in
    `docs/benchmarks.md`.
