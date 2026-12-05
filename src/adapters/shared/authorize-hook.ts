/**
 * Running an `authorizePreview` hook. What the hook may resolve to is
 * normalised here once, so the page policy and the fragment endpoint read the
 * same verdict from the same callback. See ADR 0006.
 */

import {
  isPreviewConfigurationError,
  refused,
  type PreviewAuthorization,
} from '@security/preview-verdict';
// From the leaf `types` domain on purpose: the security module would pull the
// HMAC and session code into every adapter bundle for a ten-line brand check.
import { isAuthorizedPreviewContext } from '@/runtime/types/authorized-preview';
import { warnOnce } from '@/runtime/types/dev-warning';
import type { PreviewAuthorizationHookResult } from './options';

/** A bound hook: the adapter option with the request already applied. */
export type BoundAuthorizeHook = () =>
  PreviewAuthorizationHookResult | Promise<PreviewAuthorizationHookResult>;

const SECOND_COPY =
  '`authorizePreview` answered with a context that another copy of payload-live-preview made, ' +
  "and this copy refused it as 'invalid': a context counts only where it was verified. Call " +
  '`authorizePreviewRequest()` in a module the app bundles itself, not through a package its ' +
  'bundler leaves outside (docs/authorization.md).';

/** The property `createAuthorizedPreviewContext()` writes hidden, and nothing else does. */
const HIDDEN = 'payloadHeaders';

/**
 * The `'invalid'` refusal of what is no context of this copy, and one warning where it is a
 * context of another copy: it has `payloadHeaders` as a hidden property, which no copy, spread
 * or JSON round trip keeps. The warning names the cause and authorizes nothing; without it a
 * credential that verified reads like one that failed (ADR 0006).
 *
 * The look is the one read of the object the refusal did not need, so it must not be able to
 * change the outcome. `new Object()` hands back an object for anything, `null` and `undefined`
 * included, which leaves a proxy whose trap throws as what can fail it; then it is no look and
 * the refusal stands.
 */
function invalid(candidate: unknown): PreviewAuthorization {
  const looked = new Object(candidate);
  try {
    if (Object.hasOwn(looked, HIDDEN) && !Object.keys(looked).includes(HIDDEN)) {
      warnOnce('preview-context-of-another-copy', SECOND_COPY);
    }
  } catch {
    // Refused below, as an object without the property is.
  }
  return refused('invalid');
}

/**
 * The hook's result as a verdict. Only a context `authorizePreviewRequest()`
 * produced authorizes, bare or inside its verdict; a `{ authorized: true }`
 * literal, a copy, a boolean or nothing refuses as `'invalid'`.
 */
export function verdictFrom(result: PreviewAuthorizationHookResult): PreviewAuthorization {
  if (isAuthorizedPreviewContext(result)) {
    return { authorized: true, outcome: 'authorized', context: result };
  }
  if (typeof result === 'object' && result !== null && 'authorized' in result) {
    if (!result.authorized) return refused(result.outcome);
    if (isAuthorizedPreviewContext(result.context)) {
      return { authorized: true, outcome: 'authorized', context: result.context };
    }
    return invalid(result.context);
  }
  // `null`, `undefined`, a boolean, a look-alike literal: refused.
  return invalid(result);
}

/**
 * Run a bound hook: a `PreviewConfigurationError` is re-thrown so a
 * misconfigured strategy is loud, any other failure is the `'unavailable'`
 * refusal — an identity provider being down must never authorize.
 */
export async function runAuthorizeHook(hook: BoundAuthorizeHook): Promise<PreviewAuthorization> {
  let result: PreviewAuthorizationHookResult;
  try {
    result = await hook();
  } catch (error) {
    if (isPreviewConfigurationError(error)) throw error;
    return refused('unavailable');
  }
  return verdictFrom(result);
}
