/**
 * The runtime as a cached asset (docs/nuxt.md). A `nuxt/server` handler finds
 * the web request on `event.req`, on Nitro 2 (Nuxt 4) and Nitro 3 (Nuxt 5)
 * alike, and this package needs no `h3` dependency of its own — the same shape
 * the fragment route uses.
 */
import { defineEventHandler } from 'nuxt/server';
import { createRuntimeAssetRoute } from 'payload-live-preview/nuxt';
import { livePreviewOptions } from '../../../lib/live-preview';

const asset = createRuntimeAssetRoute(livePreviewOptions);

export default defineEventHandler((event) => asset(event.req));
