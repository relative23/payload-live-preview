/**
 * Disabled-by-default Nitro transport fixture. The public endpoint receives
 * the H3 event for cancellation; the probe only observes the socket independently.
 */
import { defineEventHandler } from 'nuxt/server';
import { createFragmentEndpoint } from 'payload-live-preview/nuxt';
import { createLifetimeProbe } from '../../../../shared/fragment-lifetime-probe';

const probe = createLifetimeProbe(createFragmentEndpoint);
export default defineEventHandler((event) => {
  // `nuxt/server` types the portable part of the event; the Node request is there on both Nitro 2 and 3.
  const { node } = event as unknown as { node: { req: { socket: unknown } } };
  return probe(event.req, event, node.req.socket);
});
