---
'payload-live-preview': patch
---

Between an Astro view transition's swap and its page load, a save in the admin no longer starts route work the page that was left had asked for. With `routeStrategy: 'after-save'` or `true`, the render a save owed to an edit made on that page, including the one more render 3.0.2 arms for an edit made while Payload saved, ran against the next page before the runtime had read it, and so did a render the route strategy's one-second window held back, while a render already in flight went on. The swap now drops that work and aborts that render; the page load reads the new page and replays the current state as before.
