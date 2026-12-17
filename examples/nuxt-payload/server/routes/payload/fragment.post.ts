/**
 * The fragment endpoint as a Nitro route (docs/hybrid.md). The binding returns
 * a `Request` → `Response` function, and a `nuxt/server` handler finds that
 * request on `event.req`, on Nitro 2 (Nuxt 4) and Nitro 3 (Nuxt 5) alike.
 *
 * The page is authorized by the session cookie of this fixture's mock admin;
 * the endpoint verifies the signed token in the framed URL, which is bound to
 * the route it renders for (ADR 0006).
 */
import { defineEventHandler, useRuntimeConfig } from 'nuxt/server';
import { createFragmentEndpoint } from 'payload-live-preview/nuxt';
import Hero from '../../../app/components/Hero.vue';
import Notice from '../../../app/components/Notice.vue';
import { heroProps } from '../../../lib/hero';
import { PREVIEW_AUDIENCE, PREVIEW_TOKEN_SECRET } from '../../../lib/preview';

const site = process.env['ORIGIN'];

const endpoint = createFragmentEndpoint({
  // `event.req.url` does not follow `X-Forwarded-Proto`: behind the production gate's TLS front it
  // says `http:` while the browser sends the public origin, so the endpoint is told that one.
  allowedOrigins: site === undefined ? [] : [site],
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

export default defineEventHandler((event) => endpoint(event.req, event));
