---
'payload-live-preview': major
---

An adapter takes an `http:` admin origin only where `NODE_ENV` is `development` or `test` (ADR 0007, row 50). Through 2.x and the 3.0 candidates the rule was "not `production`", and an unset `NODE_ENV` is not `production`: a server started without it, such as `node build` from SvelteKit's Node adapter or Astro's standalone entry, accepted `allowedOrigins: ['http://…']` and warned once. Such a server is a production server more often than not, so it now refuses to start, and the error names the origin and the value it read:

```
payload-live-preview: `allowedOrigins` takes https origins; got "http://admin.local". Name the https origin of the admin. An http origin passes only where `NODE_ENV` is `development` or `test`, and it is not set here.
```

`astro dev`, `next dev` and `vite dev` set `NODE_ENV` to `development` themselves, so a development server is not affected. A built server that is run locally against an `http:` admin needs `NODE_ENV=development` or `NODE_ENV=test`; every other server names the admin's `https:` origin. Any other value, `staging` for one, counts like `production`. The warning `strict-http-without-node-env` is gone with the case it reported.
