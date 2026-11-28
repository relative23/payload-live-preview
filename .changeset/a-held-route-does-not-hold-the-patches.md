---
'payload-live-preview': patch
---

An edit that changes a bound field together with one no element shows is patched at once where the route waits for the save. With `routeStrategy: 'after-save'`, and with `'router'`, which the Next.js, SvelteKit and Nuxt adapters set since 3.0, such an update handed itself to the route and stopped there: the held route rendered nothing, so the bound field kept its old text until the next message. A moved row is such an edit, because the `id` of its rows changes with their fields, and so is a field a hook fills beside the one being typed. Payload usually posts the document a second time once its own server has answered, which hid the gap; where that message was late or missing, the preview stayed behind until the next edit. The bound fields are now written from the first message and the route still renders once after the save. The same holds for elements that stream in after a navigation when one of them asks for the route.
