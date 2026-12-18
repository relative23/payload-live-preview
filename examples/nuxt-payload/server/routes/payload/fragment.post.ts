/**
 * The fragment endpoint as a Nitro route (docs/hybrid.md). The binding returns
 * a `Request` → `Response` function, and a `nuxt/server` handler finds that
 * request on `event.req`, on Nitro 2 (Nuxt 4) and Nitro 3 (Nuxt 5) alike.
 *
 * The page is authorized by the session cookie of this fixture's mock admin;
 * the endpoint verifies the signed token in the framed URL, which is bound to
 * the route it renders for (ADR 0006).
 */
import { defineEventHandler, getRequestURL, useRuntimeConfig } from 'nuxt/server';
import { createFragmentEndpoint } from 'payload-live-preview/nuxt';
import Hero from '../../../app/components/Hero.vue';
import Notice from '../../../app/components/Notice.vue';
import { heroProps } from '../../../lib/hero';
import { PREVIEW_AUDIENCE, PREVIEW_TOKEN_SECRET } from '../../../lib/preview';

const endpoint = createFragmentEndpoint({
  registry: {
    hero: { component: Hero, props: ({ fields }) => heroProps(fields) },
    // A fragment is a standalone Vue app (ADR 0030): what the component would
    // read from Nuxt — the request's context, the runtime config — reaches it
    // as props, read here on the server.
    notice: {
      component: Notice,
      props: ({ fields, locals }) => ({
        text: typeof fields['notice'] === 'string' ? fields['notice'] : '',
        edition: (locals as { edition?: string } | undefined)?.edition ?? '',
        site: useRuntimeConfig().public.siteName,
      }),
    },
  },
  authorize: {
    type: 'signed-token',
    secret: PREVIEW_TOKEN_SECRET,
    audience: PREVIEW_AUDIENCE,
  },
});

// `event.req.url` is the URL this server was asked on: behind the production gate's TLS front it says
// `http:`. The endpoint reads the page's origin from the request's URL, for the browser's `Origin` and
// for a scope's audience, so the request is made again on the URL the front forwards.
export default defineEventHandler((event) =>
  endpoint(new Request(getRequestURL(event, { xForwardedProto: true }), event.req), event),
);
