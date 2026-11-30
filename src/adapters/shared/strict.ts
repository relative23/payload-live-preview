/**
 * What an adapter refuses at startup, so a misconfiguration fails the process
 * rather than a public response (ADR 0006). 2.x called it `strict` and could
 * switch it off; 3.0 has no other mode (ADR 0007, row 36), so a message names
 * the option at fault and no mode.
 */

import { resolvePolicyOptions, type PreviewPolicyOptions } from './policy-options';

/** The configuration errors raised at startup rather than on a public response. */
export function assertStrictConfiguration(options: PreviewPolicyOptions): void {
  if (typeof options.authorizePreview !== 'function') {
    throw new Error(
      'payload-live-preview: `authorizePreview` is required — response changes ' +
        'must be gated on a verified context, not on intent (ADR 0006). Pass a hook that returns ' +
        '`authorizePreviewRequest(request, strategy)` from `payload-live-preview/server` ' +
        '(docs/authorization.md).',
    );
  }
  const origins = options.allowedOrigins ?? [];
  if (origins.length === 0) {
    throw new Error(
      'payload-live-preview: `allowedOrigins` is required and may not be empty. Name the ' +
        "origin of the Payload admin, as in `allowedOrigins: ['https://cms.example.com']`.",
    );
  }
  const plain = origins.filter((origin) => !isHttpsOrigin(origin));
  if (plain.length > 0) {
    // An http origin is a development setup, and only a process that says so gets one: a
    // server started without `NODE_ENV`, such as `node build`, is a production server more
    // often than not (ADR 0007, row 50).
    const nodeEnv = readNodeEnv();
    if (nodeEnv !== 'development' && nodeEnv !== 'test') {
      throw new Error(
        `payload-live-preview: \`allowedOrigins\` takes https origins; got "${plain[0]}". ` +
          'Name the https origin of the admin. An http origin passes only where `NODE_ENV` is ' +
          `\`development\` or \`test\`, and it is ${nodeEnv === undefined ? 'not set' : `\`${nodeEnv}\``} here.`,
      );
    }
  }
  if (resolvePolicyOptions(options).previewSignals.includes('referer')) {
    throw new Error(
      "payload-live-preview: `previewSignals` may not hold 'referer': the referrer is not " +
        'trusted as a preview signal. Remove it.',
    );
  }
}

/** `NODE_ENV` as the process holds it; `undefined` where it is not set or there is no `process`. */
function readNodeEnv(): string | undefined {
  try {
    return (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
      ?.env?.['NODE_ENV'];
  } catch {
    return undefined;
  }
}

/** Unparseable is not https: the check may not fall through to "fine". */
function isHttpsOrigin(origin: string): boolean {
  try {
    return new URL(origin).protocol === 'https:';
  } catch {
    return false;
  }
}
