---
'payload-live-preview': patch
---

The adapters' startup refusals name the option at fault and no longer a "strict mode", which 3.0 does not have: `authorizePreview` is required, `allowedOrigins` is required and takes https origins in production, and `previewSignals` may not hold `'referer'`. Astro's `mode: 'middleware'` names `authorizePreviewModule` when it is handed the hook itself, and its refusal on an Astro without the middleware hooks no longer calls inline the default mode. The option comments an editor shows say the same.
