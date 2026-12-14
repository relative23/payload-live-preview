# Bindings

A binding is an element carrying `data-payload-field`. The runtime finds the
field's value in every update and writes it into that element. Everything
else on this page refines what "writes" means: which renderer, which
attribute, which locale, which document.

## How much markup this actually needs

Start here, because the honest answer is "less than the rest of this page
suggests", and on a server-rendered page it is none to begin with:

| Your page is                                       | An edit shows   | Start with                 | Markup for a component |
| -------------------------------------------------- | --------------- | -------------------------- | ---------------------- |
| server-rendered (Astro SSR, Next, SvelteKit, Nuxt) | after the save  | the route refresh          | **none**               |
| the same, for a component                          | before the save | one boundary per component | **one attribute**      |
| the same, for a field an editor watches            | while typing    | field bindings             | one per field          |
| static, no server at request time                  | while typing    | field bindings             | one per field          |
| client-rendered React or Vue                       | while typing    | the hook or composable     | none                   |

The **route refresh** asks your server for the page again once Payload reports a
save, the autosave included, and applies the result without a reload. The
Next.js, SvelteKit and Nuxt adapters do it by default through the framework's
own refresh; on Astro it is `routeStrategy: 'after-save'`, and on every framework
once `fragments` is set
([options.md](options.md), [astro.md](astro.md)). The page has to read the draft
for an authorized preview, which every framework guide shows.

A **boundary** marks a region your server can render again from the unsaved
form state. One attribute, and everything inside it is as correct as a full
page render — conditional sections, derived values, custom blocks, a
component's own logic:

```astro
<section data-payload-fragment="hero" data-payload-depends="title,subtitle,body">
  <Hero {...page} />
</section>
```

The same component with field bindings instead, which is what the rest of this
page is about:

```astro
<h1 data-payload-field="title">{page.title}</h1>
{page.subtitle && <p class="lede" data-payload-field="subtitle">{page.subtitle}</p>}
<div data-payload-field="body" data-payload-richtext>{body}</div>
<p>{wordCount(page.body)} words</p>
```

Three lines against four, and the boundary version also fixes what the
bindings cannot: the `subtitle` paragraph does not exist while the field is
empty, so an editor filling it sees nothing, and the word count is derived, so
no field names it.

**What the boundary costs.** A route that renders it — `createFragmentEndpoint()`
in your framework, authorized like the page — and therefore a server at request
time ([hybrid.md](hybrid.md)). A static build has none, which is why field
bindings exist and why they are not going anywhere.

**Why you will still want field bindings inside a boundary.** A server render
produces the target markup; the runtime then morphs the boundary toward it. A
compatible, paired live node is retained and keeps its live properties. A node
that changes kind or loses its pairing is replaced and loses that state. A
direct field patch avoids that reconciliation and writes the element already on
the page. A boundary renders when a field in its `data-payload-depends` changes,
and on every change when it has none, and the bindings it covers are then left
to the render instead of patched. So: boundary for the component, with
`data-payload-depends` naming what only the server can show; bindings for the two
or three fields being edited, left out of that list. Both at once is the normal
case — the bindings inside a boundary are also its fallback when the server
cannot render.

## Attribute reference

| Attribute                      | Purpose                                                                                                                                                                                                                                                                             | Example                                            |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `data-payload-field`           | Bind the element to a field path                                                                                                                                                                                                                                                    | `data-payload-field="hero.title"`                  |
| `data-payload-type`            | Force a renderer (a built-in type or a namespaced custom key)                                                                                                                                                                                                                       | `data-payload-type="image"`                        |
| `data-payload-attribute`       | Write the value into an attribute instead of the content. Event handlers, `style`, `srcdoc`, `formaction`, `form`, `id`, `name`, `is`, `srcset` and `imagesrcset` are refused; URL attributes take safe URLs only                                                                   | `data-payload-attribute="datetime"`                |
| `data-payload-href`            | Read `href` from another field                                                                                                                                                                                                                                                      | `data-payload-href="ctaUrl"`                       |
| `data-payload-src`             | Read `src` from another field                                                                                                                                                                                                                                                       | `data-payload-src="hero.url"`                      |
| `data-payload-alt`             | Read `alt` from another field. Naming the binding's own field on an `<img>` makes the value its alt text alone, and `src` stays                                                                                                                                                     | `data-payload-alt="hero.alt"`                      |
| `data-payload-richtext`        | Force Lexical rendering (usually detected from the value) and ask Payload to fill in its nodes on every edit, not only when the value holds one                                                                                                                                     | `data-payload-richtext`                            |
| `data-payload-html`            | Render the value as sanitized HTML                                                                                                                                                                                                                                                  | `data-payload-html`                                |
| `data-payload-text`            | Let a text write replace element children. Without it a text binding whose element has element children is skipped with `LP0402`, so a styled wrapper is not destroyed. Either way an element whose text already reads the value is left as it is                                   | `data-payload-text`                                |
| `data-payload-array`           | Treat the value as an array                                                                                                                                                                                                                                                         | `data-payload-array`                               |
| `data-payload-array-template`  | Markup per array item; `{{field}}` reads the item                                                                                                                                                                                                                                   | `data-payload-array-template="<li>{{title}}</li>"` |
| `data-payload-array-separator` | Separator for arrays of primitives                                                                                                                                                                                                                                                  | `data-payload-array-separator=" · "`               |
| `data-payload-structural`      | Diff-based keyed updates for arrays: unaffected items keep their DOM state ([ADR 0008](architecture/0008-keyed-morph-ownership.md))                                                                                                                                                 | `data-payload-structural`                          |
| `data-payload-nested-key`      | Inside an array template: the item field holding a nested array                                                                                                                                                                                                                     | `data-payload-nested-key="slides"`                 |
| `data-payload-nested-template` | The template for that nested array's items                                                                                                                                                                                                                                          | `data-payload-nested-template="<li>{{t}}</li>"`    |
| `data-payload-key`             | The item's `id`, for keyed pairing. The runtime writes it on each item it renders that has an `id`; write it on server-rendered items so the first update pairs them by `id` rather than by position. It never replaces the `id` in the data: an item without one pairs by position | `data-payload-key={item.id}`                       |
| `data-payload-locale`          | Read this locale's value (`field_<locale>`) regardless of the message locale                                                                                                                                                                                                        | `data-payload-locale="de-AT"`                      |
| `data-payload-format`          | How a date or number is written; a closed vocabulary, see below                                                                                                                                                                                                                     | `data-payload-format="currency:EUR"`               |
| `data-payload-owner`           | The document this subtree belongs to (see below)                                                                                                                                                                                                                                    | `data-payload-owner="global:homepage"`             |
| `data-payload-depends`         | Fields whose change re-applies this binding under `skipUnchanged`; separated by commas or whitespace                                                                                                                                                                                | `data-payload-depends="price currency"`            |
| `data-payload-covers`          | Field paths the page accounts for without binding them, and everything below them: editing one is neither reported as unbound nor sent to a server render ([below](#what-a-page-accounts-for))                                                                                      | `data-payload-covers="hero.description seo"`       |
| `data-payload-strategy`        | `patch` (default), `fragment` (server-rendered) or `route` (whole-route refresh); any other value is left alone with `LP0407`. Without it: inside a fragment boundary → fragment, in `<head>` → route, else patch ([docs/hybrid.md](hybrid.md))                                     | `data-payload-strategy="route"`                    |
| `data-payload-fragment`        | A fragment boundary; the value is a registry id the endpoint renders                                                                                                                                                                                                                | `data-payload-fragment="hero"`                     |
| `data-payload-fragment-key`    | Distinguishes several boundaries of one id on a page                                                                                                                                                                                                                                | `data-payload-fragment-key="a"`                    |
| `data-payload-boundary`        | An empty-field anchor: hidden while the field is empty, shown when it is filled                                                                                                                                                                                                     | `data-payload-boundary hidden`                     |
| `data-payload-island`          | A hydrated framework root: direct patching and morph traversal stop by default. `"patch"` removes that island ownership and its update event, but does not override another morph boundary such as a custom element ([docs/renderers.md](renderers.md))                             | `data-payload-island`                              |
| `data-payload-owned`           | A subtree the site scripts itself: the morph and the head sync leave it alone, and so does `autoBind`                                                                                                                                                                               | `data-payload-owned`                               |
| `data-payload-morph`           | Opts a custom element into the morph: its attributes and light DOM follow the server instead of the element being kept as it is. Set it on the page and the rendered element; shadow DOM stays untouched ([ADR 0008 §10](architecture/0008-keyed-morph-ownership.md))               | `<my-component data-payload-morph>`                |
| `data-payload-no-bind`         | A subtree `autoBind` never guesses into; a declared binding inside it still works (see below)                                                                                                                                                                                       | `data-payload-no-bind`                             |
| `data-payload-guessed`         | Written by the runtime on every binding `autoBind` made, holding the value it matched; never write it yourself                                                                                                                                                                      | —                                                  |

Binding metadata is live for the attributes the mutation observer watches:
`data-payload-field`, `data-payload-owner`, `data-payload-island`,
`data-payload-covers` and `data-payload-depends` anywhere, and on a bound element
`data-payload-type`, `-attribute`, `-href`, `-src`, `-alt`, `-richtext`,
`-html`, `-array`, `-array-template`, `-array-separator`, `-structural`,
`-locale`, `-format`, `-strategy`, `-boundary` and an input's native `type`.
Changing one rebuilds the affected bindings after the mutation debounce, and so
does adding or removing an element that carries `data-payload-covers`.
The next message writes a changed format or locale even when the value is the
same: under `skipUnchanged` a write is unchanged only if the value, the format
and the locale all are, and the locale is the element's own or, without one,
the message's.
Removing `ssr` from an `astro-island` instead replays the retained snapshot
after hydration; it does not rebuild unrelated bindings.
`data-payload-fragment` and `data-payload-fragment-key` are not watched, so
changing one rebuilds nothing by itself.

### Formatting a date or a number

A bound date is written as a localised date and time, a bound number with the
locale's grouping. `data-payload-format` picks something else, from a closed
vocabulary (the examples are for an `en-GB` page):

| Value                                      | Writes                                                        |
| ------------------------------------------ | ------------------------------------------------------------- |
| `date`                                     | `17 Oct 2026`                                                 |
| `date:short` `:medium` `:long` `:full`     | `17/10/2026` … `Saturday, 17 October 2026`                    |
| `time`                                     | `15:05`                                                       |
| `time:short` `:medium` `:long` `:full`     | `15:05` … `15:05:09 Central European Summer Time`             |
| `datetime`                                 | `17 Oct 2026, 15:05` (the default)                            |
| `datetime:short` `:medium` `:long` `:full` | `17/10/2026, 15:05` … `Saturday, 17 October 2026 at 15:05:09` |
| `number`                                   | `1,234.5`                                                     |
| `number:0` … `number:4`                    | fixed fraction digits                                         |
| `currency:EUR` (any ISO 4217)              | `€12.00`                                                      |
| `percent`                                  | `25%` for `0.25`                                              |

```astro
<time data-payload-field="startsAt" data-payload-format="date:long">17 October 2026</time>
<span data-payload-field="price" data-payload-format="currency:EUR">€12.00</span>
```

The locale is the element's `data-payload-locale`, else the message's, else the
document's `lang`, then the browser's language, then `en`. A `<time>` keeps the ISO instant in its `datetime` attribute
whatever the label says.

Leaving the attribute off is not neutral: the renderer still has to pick a
format, and if the template picked a different one the preview stops matching
the page the server would send. The runtime cannot tell which of the two is
right — the element's text is the only evidence it has, and the first message of
a connection may already carry unsaved edits — so it says what it saw instead of
guessing. The first write to a date, number or checkbox binding without this
attribute, or to a select or radio binding that prints its value as text, is held against what the element showed, and a difference is reported
once as [`LP0412`](troubleshooting.md#diagnostic-codes) with both readings in
it. Setting `data-payload-format` to the format the template uses ends it. A
select or radio has no format to set: Payload sends the option's value, not its
label, so print the label from a `data-payload-fragment` boundary or bind it with
`data-payload-strategy="route"`.

Three things it does not do. It formats the amount it is given, so a field
holding minor units renders as minor units — dividing would be data shaping, and
the runtime cannot know which fields are cents. It formats in the visitor's time
zone, which may not be the server's. And there is no relative form ("in 3
days"): choosing the unit and its rounding is policy rather than formatting, and
belongs on the server behind a fragment. An unknown value is reported as
`LP0408` and the default formatting is used instead.

A placeholder whose field is missing from one row renders as nothing, because a
row that has not been filled in yet is normal. A placeholder no row carries at
all is left in the output as written: that is a typo in the template, and the
page is where you will see it.

**Svelte and Vue templates.** The `{{field}}` in `data-payload-array-template`
is read by this package. Svelte reads `{...}` in an attribute as an expression,
so a template written inline there is not the text you wrote: it renders an
object, or fails on a name that is not declared. Bind it as a string. Vue leaves
an attribute value alone, so an inline template works there, and a bound string
only keeps a long one out of the markup:

```svelte
<script lang="ts">
  const template = '<li><a href="{{url}}">{{title}}</a></li>';
</script>
<ul data-payload-field="posts" data-payload-array data-payload-array-template={template}></ul>
```

```vue
<script setup lang="ts">
const template = '<li><a href="{{url}}">{{title}}</a></li>';
</script>
<template>
  <ul data-payload-field="posts" data-payload-array :data-payload-array-template="template"></ul>
</template>
```

## Field types

`text` · `textarea` · `richText` · `html` · `email` · `number` · `checkbox` ·
`date` · `select` · `radio` · `relationship` · `upload` · `image` · `url` ·
`array` · `blocks` · `structural-array`

The type comes from `data-payload-type` when set, else from the element: the marker
attributes (`data-payload-richtext`, `data-payload-html`,
`data-payload-structural`, `data-payload-array`), then `<img>` → `image`,
`<a>` → `url`, `<time>` → `date`, `<input type="checkbox|number">` →
`checkbox`, `number`, `<input type="date|datetime-local">` → `date`. Everything else is `text`.
A `url` binding writes its value into `href` as well as into the text, so a
link label bound on the `<a>` itself turns up in `href`: bind the label on an
element inside the link, or set `data-payload-type="text"` on the `<a>`. Lexical values are
recognized by shape, so `data-payload-field` alone renders rich text, and a
value that holds an upload, a relationship, a block or a link to a document has
the runtime ask Payload to fill those nodes in
([renderers.md](renderers.md#media-urls)). `data-payload-type="text"` writes
the value as plain text and asks nothing.

A `text` or `textarea` value with line breaks is written with a `<br>` for each
break (`\n`, `\r\n` or `\r`), the text around them escaped, into any element
but an `<input>` or `<textarea>`, which take the value as it is. A server that prints
the same value as plain text shows it on one line unless the element has
`white-space: pre-line`, so the preview and the published page differ. Give the
element `pre-line`, or render the breaks as `<br>` on the server too.

Custom renderers register through the plugin system under a namespaced key
such as `acme:money`. What a renderer receives, how it is chosen and what a
plugin owns is in [docs/renderers.md](renderers.md).

## Empty-field anchor

The runtime can only patch elements that exist. A template that renders a
binding only when the field is non-empty gives an edit to a previously empty
field nowhere to land (`LP0201`). Render the anchor unconditionally:

```astro
<div data-payload-field="subtitle">{subtitle ?? ''}</div>
```

The warning reaches one level into a group: a document with an unbound
`admission` group names `admission.priceFrom`, the path a binding would carry,
rather than the object around it. A group with a binding on any path inside it
counts as addressed and is not reported, and arrays are left alone — an array
item without an anchor is a template decision.

A template that renders an element only for a value, `{x && <p>{x}</p>}`, leaves
nothing to patch while the value is empty. Render the anchor unconditionally, as
above. A choice between two fields, `a ?? b`, is a decision the runtime cannot
see, so put it in a `data-payload-fragment` boundary or bind it with
`data-payload-strategy="route"`; the server then decides it again.

In a locale other than the default, Payload sends `null`, or no key, for a field
with no translation. The admin's form state does not apply `fallbackLocale`, so
`null` clears what the server drew from the fallback, and the page shows an empty
element until the next render. Where that matters, render the field from a
`data-payload-fragment` boundary or the route, where your server applies the
fallback.

A binding on an index path such as `items.0.title` follows the position, not the
row. When another row now stands at that position, going by the rows' `id`, the
title still lands, but the image and any other markup without a binding belong
to the row that stood there. The runtime counts that as a patch that fell short
([`LP0411`](troubleshooting.md#diagnostic-codes)) and hands it to the fragment or
route strategy. The route renders what is saved, so the order is right after the
next save. `data-payload-structural` moves the rows themselves.

`PreviewBoundary` renders that anchor with `data-payload-boundary`: as an
empty `hidden` element while the value is empty, so a visitor and a screen
reader see nothing, and the runtime removes `hidden` when an update fills the
field and restores it when the field is emptied again. A Lexical value whose
nodes are all empty paragraphs counts as empty too:

```astro
---
import PreviewBoundary from 'payload-live-preview/astro/PreviewBoundary.astro';
---
<PreviewBoundary field="subtitle" value={page.subtitle} as="p" class="lede">
  {page.subtitle}
</PreviewBoundary>
```

Props: `field`, `value` (decides only whether the anchor starts hidden), `as`
(default `div`), `type` (forwarded as `data-payload-type`); other attributes
are forwarded to the wrapper. The anchor is a patch target; markup a server
renders lives in a `data-payload-fragment` boundary instead. The visibility
gate (`visibilityGateThreshold`) does not hold a write to an anchor that is
hidden or has no size: it never scrolls into view, and the write shows it.

For rich text, `RichText` renders the Lexical value through the same
serializer the runtime uses for live updates and emits the binding with
`data-payload-richtext`, empty anchor included:

```astro
---
import RichText from 'payload-live-preview/astro/RichText.astro';
---
<RichText value={page.body} field="body" class="prose" />
```

Props: `value`, `field` (without it no binding is written), `as` (default
`div`), `class`, and `document` / `requireDocument` for the sanitizer on a
server without a global DOM ([astro.md](astro.md#rich-text)).
Where the Astro middleware decides with `authorizePreview`, a response it did
not authorize keeps both elements and carries none of their `data-payload-*`
attributes, as the gated helpers do. A prerendered page, or a page outside the
middleware, has no request to decide for: there both write their attributes on
every response.

## Letting the runtime find bindings by value

`autoBind: 'unique'` (off by default, on the client, the inline script and
every adapter) is for a page that carries no `data-payload-field` at all. The
connection's first message describes the document the server has just
rendered, so in that one moment the runtime looks each scalar field's value up
in the page. Where the value is the whole content of **exactly one** element —
its only text node, or one attribute the writer may set, an `<img src>` for an
upload — that element is bound to the field as if the attribute stood there.
Where it is found nowhere, more than once, as part of a longer text, or split
across nodes, nothing is bound, and the field is as unbound as it was: LP0203
names it once the page has at least one binding, declared or guessed — a page
left with none gets neither LP0203 nor LP0201 — and `onUnfaithfulPatch`
escalates an edit to it.

A guess is a binding like any other afterwards, with one difference you can
see: the element carries `data-payload-guessed` with the value it was found by,
`inspect().bindings.guessed` lists it apart from the declared ones, and the
[unbound-fields overlay](renderers.md#unbound-fields-what-the-page-is-still-missing) shows it under its own heading with the
attribute to paste. Copy that attribute into the template and the guess
becomes a declaration.

What it never does, so a wrong element is not rewritten on every keystroke:

- It never enters `<script>`, `<style>`, `<template>`, `<title>`, a form
  control, a `contenteditable` region, a shadow tree, an island, a
  `data-payload-owned` subtree, the `<head>`, or anything under
  `data-payload-no-bind` — the attribute to put on a footer, a navigation or
  a sidebar whose text happens to repeat a field.
- A declared `data-payload-field` wins, as an anchor and as a veto: the element
  and its subtree are spoken for. A page that carries one attribute is not
  thereby opted into guessing for the rest; `autoBind` is what opts in.
- It never looks for a value shorter than thirteen characters, one made only
  of digits and the separators a date, a price or a phone number carries
  (spaces and `. , : + / -`), a boolean, a single lower-case token (an enum
  value, a slug) or a locale code — those match by accident. So a `count` of
  `12` is never guessed; neither is a `status` of `published`.
- It searches once. A value that first appears in a later message is never
  bound, because by then the page is what the runtime made it. The one page
  it searches again is one the server rendered again: a route refresh, or a
  fragment in its boundary, morphs toward markup that carries no stamp, so the
  runtime then looks for the guesses it already made — by the value each was
  found by and by the field's current value, since the server may have
  rendered either — and for nothing else. A refresh once took every guess with
  it, and each edit to a guessed field after that fetched the route again;
  that is what closed it. A fragment render took the guesses in its boundary
  until 2.0.1, and because the first message renders a boundary too, a guess
  inside one never outlived that message.

Two things to know before turning it on. A guess inherits no
`data-payload-format`. A number is never guessed — only strings are looked for
— but a date it binds on a `<time>` element is written by the date renderer, so the first write reports
[`LP0412`](troubleshooting.md#diagnostic-codes) where the template formatted
the value differently — the diagnostic is the measure of what the guess could
not know. And a guess rests on the value being unique on the page: a title
that is also the link text in the navigation is not bound, and a city name
that only the footer prints would be, were it not for the length floor. The
trap corpus in `tests/fixtures/auto-bind-traps` is where those cases are
written down and held; [ADR 0014](architecture/0014-auto-binding.md) is where
the rule and the four ways it can fail are decided.

## Pages that preview more than one document

A binding's identity is its field path alone. On a page that renders several
documents — a page global, shared SEO metadata, a list of collection rows — a
field called `title` in any of them matches every `title` on the page.

`data-payload-owner` names the document a subtree belongs to. It is resolved
from the nearest marked ancestor, the element itself included, so a shell
component owns a whole region and a nested document overrides the owner it
would inherit:

```astro
<section data-payload-owner="global:homepage">
  <h1 data-payload-field="title">{page.title}</h1>
  <article data-payload-owner={`collection:services:${service.id}`}>
    <h2 data-payload-field="title">{service.title}</h2>
  </article>
</section>
```

The grammar is `global:<slug>`, `collection:<slug>` or
`collection:<slug>:<id>`. A marker without an id claims every document of that
collection. Enforcement is the `scopeBindingsByOwner` option
([docs/options.md](options.md)), off by default. While it is on:

- an update reaches only bindings owned by the document it names;
- a fragment strategy receives the update's fields only for a boundary owned
  by that document; a foreign or unowned outer boundary is not used even when
  it contains a nested binding that is in scope;
- an island update event is sent only to island roots owned by that document;
- a route marker or a route binding asks for a route refresh only inside that
  document; a custom `RouteStrategy.plan` receives `context.inScope(element)`
  as its third argument to make the same decision;
- a binding without an owner is never updated;
- an exact `collection:<slug>:<id>` marker stays unreachable while the message
  carries no document id;
- a message naming neither a global nor a collection changes nothing and
  warns once (`LP0202`).

## What a page accounts for

The diff that decides what an edit changed names top-level fields, while a
binding usually names a path inside one: `hero.eyebrow` for the group `hero`.
The runtime asks path by path (ADR 0022; `subfieldCoverage: 'declared'`, the
default since 3.0). Inside a group the page reaches only below the top level,
each changed path needs a binding of its own, a binding on the path above it,
or a declaration; an uncovered one is an unbound change: LP0203 and
`inspect().fidelity.fields` name it (`hero.description`), and
`onUnfaithfulPatch` decides whether the route is refreshed for it. An upload or
relationship counts as unchanged when only its population differs: the admin
posts its id, and a merge with the server (`serverURL`) answers with the
document.

The `id` of an array row or of a related document is a path like the others.
When a row moves, or a relationship switches to another document, a page that
binds `rows.0.label` or `author.name` and covers nothing else is told that
`rows.0.id` or `author.id` changed with nothing to show it. That is on
purpose: another row or document stands at the path now, and what the page
drew for the old one without a binding stayed behind. Read off a document
before anything changed, a row's `id` and a block's `blockType` are not
listed: LP0203 and the unbound-fields overlay name fields an editor types
into.

`subfieldCoverage: 'descendant'` is the 2.x rule: one bound path covers the
whole group, so an edit of `hero.description` on a page that binds only
`hero.eyebrow` is neither reported nor sent to a server render.

A page that shows part of a document on purpose says so with
`data-payload-covers`: field paths it accounts for, and everything below them.

```html
<!-- The description is shown on another page; editing it asks for no refresh here. -->
<section data-payload-covers="hero.description">
  <p data-payload-field="hero.eyebrow">…</p>
</section>
```

The declaration works in both modes: a covered field is not reported as
unbound and does not ask for a server render. The fields a fragment boundary
or a route-bound element lists in `data-payload-depends` count the same way
when the page configures the strategy that renders it; a boundary inside an
island does not, since the island renders it. Under `scopeBindingsByOwner` it
covers only the document its closest `data-payload-owner` names.
`createPreviewBindings().covers('hero.description', 'seo')` emits it for an
authorized response only. The comparison stops at depth 8 and after 1 024
nodes per field; what lies beyond counts as one changed path, which errs
towards one refresh too many.

## Keeping binding attributes off public responses

`data-payload-field` names a CMS field and `data-payload-owner` names a
document. Emitted unconditionally they publish the shape of the content model
to every visitor and crawler. `createPreviewBindings()` applies the request's
authorization once, so no call site can forget it:

```astro
---
import { createPreviewBindings } from 'payload-live-preview/server';

const preview = createPreviewBindings({
  authorization: Astro.locals.livePreviewAuthorization ?? null,
  owner: `global:${slug}`,
});
---
<section {...preview.owner()}>
  <h1 {...preview.bind<Homepage>('heroTitle')}>{data.heroTitle}</h1>
  <div {...preview.bind<Homepage>('intro', { richtext: true })} />
</section>
```

While unauthorized every helper returns an empty attribute set, so the
response carries no `data-payload-*` at all. A field travels with its type,
locale, rich-text marker and owner: pass companions through `BindOptions`
(`attribute`, `type`, `richtext`, `html`, `locale`, `alt`, `href`,
`arrayTemplate`) rather than writing the attributes next to a gated field,
where they would stay behind when the gate closes. Where the authorization
comes from is in [docs/authorization.md](authorization.md).

`previewBindingsFromLocals(Astro.locals, { owner })`, from
`payload-live-preview/server`, is the same call. It reads
`livePreviewAuthorization` from whatever the framework calls locals
(`Astro.locals`, SvelteKit's `event.locals`, Nuxt's `event.context`) and takes
`unknown`, so a project needs no `App.Locals` declaration for it. The
build-time annotation ([below](#annotating-at-build-time-instead)) writes this
call into the components it changes. Either way, only a context that
`authorizePreviewRequest()` produced makes a helper emit anything.

`BindOptions` also takes `format`, `text`, `strategy` and `dependsOn`. `anchor: true`
writes `data-payload-boundary`, the gated form of an anchor for a field that may be
empty; set `hidden` yourself while the value is empty.

`preview.boundary()` gates a server-rendered boundary the same way, because a
registry id and the fields it depends on describe the content model as much as a
binding does:

```svelte
<section {...preview.boundary('hero', { dependsOn: ['title', 'subtitle'] })}>
```

It writes `data-payload-fragment`, `data-payload-depends` and — with `key` —
`data-payload-fragment-key`, and nothing at all while unauthorized. An id
that is not lowercase `[a-z][a-z0-9-]*` of at most 64 characters throws here
rather than becoming a boundary that silently never renders. The helper is
stricter than the endpoint, which accepts either case: an id that differs from
its registry key only in case would never render. What the endpoint
does with the id: [hybrid.md](hybrid.md).

Do not key CSS off `data-payload-*`: a selector that reads "no filled
binding" as "empty section" changes the public layout the moment the
attributes are gated. Style on a marker of your own.

## Typed bindings and codegen

Generate interfaces from the Payload config (`ts-morph` must be installed; it
is an optional peer dependency):

```bash
npx pll-codegen --config ../backend/src/payload.config.ts --out src/lib/bind-types.ts
```

Flags: `-c/--config`, `-o/--out` (both required), `--inventory <path>`,
`--tsconfig <path>`, `-q/--quiet`. `livePreviewCodegen({ configPath, outPath })`
from `payload-live-preview/codegen/astro` runs the same generation on start
and, during `astro dev`, whenever the config or a file beside it changes.

The config is read from its source, not run. Identifiers, imports, spreads and
wrappers are followed to the literals they stand for, and so is a field factory
in the project, such as `slugField()`, `linkField()` or `...seoFields()`, when
its body returns one expression; `fields.map(wrapper)` is read as the fields it
wraps. A function whose body decides what it returns, or one from a package, is
reported rather than guessed: every shape that cannot be resolved is a
diagnostic, never a silent gap.

```astro
---
import { bind } from 'payload-live-preview/server';
import type { Homepage } from '../lib/bind-types';
---
<h1 {...bind<Homepage>('heroTitle')}>{data.heroTitle}</h1>
<img {...bind<Homepage>('heroImage', { attribute: 'src' })} />
```

`bind('title')` emits `data-payload-field="title"`; a misspelled field name
fails the build. `bindByPath<T>((d) => d.hero.title)` records the path
through a proxy, so a rename follows; array indices are dropped
(`d.slides[0].title` → `slides.title`). Both take the same `BindOptions` as
`createPreviewBindings().bind`, which is the gated form of the same call.

With `revealEditedField` the preview scrolls to the binding of the field
being edited: [docs/reveal.md](reveal.md).

### Annotating an existing template

`pll-codegen annotate` puts `data-payload-field` where a template already prints
a field, and reports the places it will not guess at:

```bash
npx pll-codegen annotate src/pages --config ../backend/src/payload.config.ts
npx pll-codegen annotate src/pages --config ../backend/src/payload.config.ts --write
```

Without `--write` nothing is touched; the report is the whole output, and the
exit code is 3 when a dry run found work — a pre-commit hook can tell that apart
from "nothing to do". A config that yields no collection and no global stops the
run with exit code 2 before any template is read, and the warnings printed with
it name what the schema extractor could not read. A config that reaches its
collections through a path alias (`@/…`) reads as empty here: `pll-codegen
--tsconfig` follows the alias, and the `annotate` subcommand takes no tsconfig.

It annotates one shape, the one that means the same thing in Astro, JSX,
Svelte and Vue (`.vue` `<template>`): an element whose entire content is a
single field access (`{page.subtitle}` or `{{ page.subtitle }}`), on a variable
the same file already binds a field of by hand. That hand binding is what says
the variable holds the document being previewed. `post` in a card, `settings`
in a footer and `page` in a route look alike, and nothing else in a template
tells them apart. The path must be in a collection or global that also has the
fields bound by hand on that variable.

```astro
<h1 data-payload-field="title">{page.title}</h1>   (bound by hand)
<p>{page.subtitle}</p>         →  <p data-payload-field="subtitle">{page.subtitle}</p>
<p>{page.hero.eyebrow}</p>     →  <p data-payload-field="hero.eyebrow">…</p>
```

The hand binding is the attribute (including `:data-payload-field="'title'"` or
`v-bind:data-payload-field="'title'"` in Vue) or a spread of a binding helper,
as in `<h1 {...preview.bind('title')}>{page.title}</h1>` or
`<h1 v-bind="preview.bind('title')">{{ page.title }}</h1>`. It counts when the
path is a string literal and the element prints exactly that field of the
variable.

These are left alone and listed with a reason:

| Left alone                                                                             | Why                                                                                                                                                                        |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<p>Published {page.date}</p>`                                                         | A binding replaces the element's whole text, label included. Split the markup first.                                                                                       |
| `<p>{formatDate(page.date)}</p>`                                                       | Derived: no single field to name. `data-payload-format` covers dates and numbers ([above](#formatting-a-date-or-a-number)).                                                |
| `<p>{page.internalNote}</p>`                                                           | The schema has no such field, so the binding would name something that never arrives.                                                                                      |
| `{page.slides.map((slide) => <li>{slide.caption}</li>)}`                               | `slide` is a loop item, not the document; bind the array on its container ([attributes](#attribute-reference)).                                                            |
| `<h2>{post.title}</h2>`, the file binding no field of `post`                           | Nothing says `post` is the document being previewed. In a card it is another post, and the binding would write the page's title into it.                                   |
| `<p>{page.excerpt}</p>`, no collection having `excerpt` and the fields bound on `page` | One variable holds one document.                                                                                                                                           |
| `<a href={page.url}>{page.label}</a>`                                                  | An `<a>` binding writes its value into `href` too ([field types](#field-types)). Bind the label on an element inside the link, or add `data-payload-type="text"` yourself. |
| `<title>{page.title}</title>`                                                          | The head belongs to the route strategy, and a title usually carries more than the field.                                                                                   |
| `<p {...rest}>{page.subtitle}</p>`                                                     | The scan cannot read the spread, and it may bind the element already.                                                                                                      |

A loop item is a name bound as the first parameter of a `map`, `flatMap` or
`forEach` callback, as a `for … of` variable, as a Svelte `{#each … as item}`
alias, or as a Vue `v-for="item in …"` alias. A name bound that way anywhere in
a file counts as an item everywhere in that file, so a real field access through
the same name is refused as well; that costs a line in the report, where a wrong
binding would cost the preview. `<template>` wrappers are also refused because
they render no DOM element.

Some places are left alone without a line in the report. The scan reads
lowercase elements only, so a component, `<Hero title={page.title} />` or
`<Hero>{page.title}</Hero>`, is never looked at: its props and children are its
own business. An element that already carries `data-payload-field`, or spreads
a call of `bind()` or `bindByPath()`, is skipped: yours wins, always. A value
printed in an attribute, or in an element that also contains other elements, is
not read at all, and neither are `<script>`, `<style>`, HTML comments and
Astro frontmatter: their braces are code, and markup in them is a string.

A missing binding costs an editor one invisible edit; a wrong one writes a value
into the wrong element on every keystroke. That asymmetry is why the tool reports
rather than guesses.

### Annotating at build time instead

The codemod writes the attribute into the file, where it is part of every
response. `livePreviewAnnotate()` writes the same decision as a call instead,
resolved per request against the authorization the adapter published — so the
template stays as its author wrote it and a public response carries no
`data-payload-*` at all.

```js
// astro.config.mjs
import { livePreviewAnnotate } from 'payload-live-preview/annotate';

export default defineConfig({
  vite: { plugins: [livePreviewAnnotate({ inventory })] },
});
```

```astro
<h1 {...preview.bind('title')}>{page.title}</h1>   (bound by hand, gated)
<p>{page.subtitle}</p>   →   <p {...__lpPreview.bind('subtitle')}>{page.subtitle}</p>
```

The plugin needs the same hand binding per variable as the codemod. Write it
with `createPreviewBindings()` ([above](#keeping-binding-attributes-off-public-responses))
so that it is gated as well.

`inventory` is the `inventory` property of what `generateTypes()` resolves
to, or the file `pll-codegen --inventory` writes; only the field paths are read. The helper is built once per
file, with `previewBindingsFromLocals(Astro.locals)`, which is why this is Astro-only: the rewrite needs a
template whose own scope reaches the request context, and a Svelte or Vue
component's does not — there the verdict would have to travel through `load` or
a serialized payload, where a function cannot go. Both routes decide what is
safe in the same scanner, so they annotate the same places and refuse the same
ones; everything above applies unchanged.

A statically built page has no request to authorize, so it emits nothing.
`allowPublicBindings: true` writes the plain attribute there instead — the same
output as the codemod, and the same disclosure, said out loud rather than
arrived at.
