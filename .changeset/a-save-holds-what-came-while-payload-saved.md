---
'payload-live-preview': patch
---

With `routeStrategy: 'after-save'` or `true`, an edit that reached the admin's form while Payload was saving now reaches the preview. Payload saves what the form holds when the save starts, and saves again for what came in meanwhile, which happens most often at the end of a sentence typed into a rich-text field. The route rendered the first save, and the second save rendered nothing, so the preview kept the older text until the next edit. The save after a save with an unbound edit before it now renders the route once more. A render that a save asks for and that the route strategy's one-second window holds back now also runs when the window closes, even where a newer revision came in the meantime, and runs for that revision unless a later render of the route replaced it. Before, it waited for a save that had already been reported.
