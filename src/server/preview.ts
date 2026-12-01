/**
 * `definePreview()`: origin, route and depth bound once, so the initial draft
 * read and the runtime's `mergeDepth` cannot drift apart. Every read takes an
 * explicit authorization verdict; only a real context reads the draft.
 */

import {
  isAuthorizedPreviewContext,
  type AuthorizedPreviewContext,
} from '@/runtime/types/authorized-preview';
import {
  isPayloadScopeCurrent,
  isPreviewDocumentID,
  matchesPreviewDocument,
  matchesPreviewDocumentData,
  payloadAPIBase,
} from '@security/preview-scope';

/**
 * A `fetch`-compatible function. The read forwards a session cookie, so it is
 * `cache: 'no-store'` (never a framework data cache) and `redirect: 'manual'`:
 * a redirect comes back as its own 3xx answer and fails the read as `'http'`.
 */
export type PreviewFetchFunction = (
  input: string,
  init: {
    readonly headers: Record<string, string>;
    readonly signal: AbortSignal;
    readonly cache: 'no-store';
    readonly redirect: 'manual';
  },
) => Promise<{
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
}>;

/** What a read or a failure looked like, for logs and metrics. Never carries a header value. */
export type PreviewFetchDiagnostic =
  | {
      readonly kind: 'response';
      readonly url: string;
      readonly status: number;
      readonly draft: boolean;
      readonly durationMs: number;
    }
  | {
      readonly kind: 'failure';
      readonly url: string;
      readonly reason: PreviewFetchFailureReason;
      readonly status: number | undefined;
      readonly draft: boolean;
      readonly durationMs: number;
    };

/** The one configuration the initial read and the runtime merge share. */
export interface PreviewServerConfig {
  /** Payload origin, e.g. `https://cms.example.com`. */
  readonly serverURL: string;
  /** REST route prefix. Default `/api`. */
  readonly apiRoute?: string;
  /** Population depth for the read and for the runtime's `mergeDepth`. Required so the two cannot drift. */
  readonly depth: number;
  /** Upper bound for one read. Default 5000 ms. */
  readonly timeoutMs?: number;
  readonly fetch?: PreviewFetchFunction;
  /** Observe every read and failure — for logs and metrics, not for control flow. */
  readonly onDiagnostic?: (diagnostic: PreviewFetchDiagnostic) => void;
}

/** Why a read did not produce a document. */
export type PreviewFetchFailureReason =
  'http' | 'network' | 'timeout' | 'aborted' | 'invalid-json' | 'no-fetch' | 'scope';

export type PreviewFetchResult<T> =
  | {
      readonly ok: true;
      /** The document, or `null` when the query matched nothing. */
      readonly data: T | null;
      /** Whether the draft was requested — `true` exactly when `authorization` was a real context. */
      readonly draft: boolean;
      readonly status: number;
    }
  | {
      readonly ok: false;
      readonly reason: PreviewFetchFailureReason;
      readonly status: number | undefined;
      readonly draft: boolean;
      /** The underlying error for `network`, `invalid-json` and `aborted`. */
      readonly cause: unknown;
    };

/** Thrown in `errorMode: 'throw'` instead of returning the failed result. */
export class PreviewFetchError extends Error {
  readonly reason: PreviewFetchFailureReason;
  readonly status: number | undefined;
  readonly url: string;
  constructor(
    reason: PreviewFetchFailureReason,
    url: string,
    status: number | undefined,
    cause: unknown,
  ) {
    super(
      `payload-live-preview: preview read failed (${reason}${status === undefined ? '' : ` ${String(status)}`}) for ${url}`,
      { cause },
    );
    this.name = 'PreviewFetchError';
    this.reason = reason;
    this.status = status;
    this.url = url;
  }
}

/** A scalar operand of a `where` operator; `null` is sent as the literal `null`. */
export type PreviewWhereValue = string | number | boolean | null | readonly (string | number)[];

/**
 * A `where` tree in Payload's REST query shape: `{ slug: { equals: 'about' } }`,
 * `{ or: [{ … }, { … }] }`. Arrays of trees are indexed (`where[or][0][…]`).
 */
export interface PreviewWhere {
  readonly [key: string]: PreviewWhere | readonly PreviewWhere[] | PreviewWhereValue;
}

/** Options every read shares; `fetchDocument` and `fetchGlobal` add their target. */
export interface PreviewReadOptions {
  /**
   * The verdict from `authorizePreviewRequest()`. Only a context that passes
   * `isAuthorizedPreviewContext()` reads the draft; `null`, an unfrozen copy or a
   * JSON round trip reads the published document.
   */
  readonly authorization: AuthorizedPreviewContext | null;
  readonly locale?: string;
  /** Extra headers for this read; the context's headers win on conflict. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Abort the read from the outside, e.g. with the request's own signal. */
  readonly signal?: AbortSignal;
  /** `'result'` (default) returns the failed result; `'throw'` throws `PreviewFetchError`. */
  readonly errorMode?: 'result' | 'throw';
}

export interface ReadDocumentOptions extends PreviewReadOptions {
  readonly collection: string;
  /** Direct REST document read. Required with `scope.payload`; cannot be combined with `where`. */
  readonly id?: string | number;
  readonly where?: PreviewWhere;
}

export interface ReadGlobalOptions extends PreviewReadOptions {
  readonly global: string;
}

/** The runtime/adapter options this configuration implies — spread them into the adapter or client options. */
export interface PreviewRuntimeOptions {
  readonly serverURL: string;
  readonly apiRoute: string;
  readonly mergeDepth: number;
}

export interface PreviewServer {
  readonly config: Readonly<
    Required<Pick<PreviewServerConfig, 'serverURL' | 'apiRoute' | 'depth' | 'timeoutMs'>>
  >;
  /** `{ serverURL, apiRoute, mergeDepth }` — the same depth the reads use. */
  readonly runtimeOptions: PreviewRuntimeOptions;
  fetchDocument<T = Record<string, unknown>>(
    options: ReadDocumentOptions,
  ): Promise<PreviewFetchResult<T>>;
  fetchGlobal<T = Record<string, unknown>>(
    options: ReadGlobalOptions,
  ): Promise<PreviewFetchResult<T>>;
}

const DEFAULT_TIMEOUT_MS = 5_000;
const MIN_TIMEOUT_MS = 250;

/** Bind origin, route and depth once; read documents and globals with an explicit authorization verdict. */
export function definePreview(config: PreviewServerConfig): PreviewServer {
  const serverURL = normalizeServerURL(config.serverURL);
  const route = config.apiRoute ?? '/api';
  const apiRoute = route.startsWith('/') ? route : `/${route}`;
  if (!Number.isInteger(config.depth) || config.depth < 0) {
    throw new Error(
      `payload-live-preview: depth must be a non-negative integer, got ${String(config.depth)}`,
    );
  }
  const timeoutMs = Math.max(MIN_TIMEOUT_MS, config.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const resolved = Object.freeze({ serverURL, apiRoute, depth: config.depth, timeoutMs });
  const runtimeOptions = Object.freeze({ serverURL, apiRoute, mergeDepth: config.depth });
  const base = `${serverURL}${apiRoute}`;
  const settings: ReadSettings = { config: Object.freeze({ ...config, ...resolved }), timeoutMs };

  return Object.freeze({
    config: resolved,
    runtimeOptions,
    async fetchDocument<T = Record<string, unknown>>(
      options: ReadDocumentOptions,
    ): Promise<PreviewFetchResult<T>> {
      const draft = draftFor(options);
      const direct = options.id !== undefined;
      const allowed =
        (!direct || (isPreviewDocumentID(options.id) && options.where === undefined)) &&
        readScopeAllows(settings.config, options, {
          kind: 'collection',
          slug: options.collection,
          id: options.id,
        });
      // Reject before traversing a query or encoding its target. In particular,
      // a scoped caller cannot turn a refused filter into unbounded work.
      if (!allowed) return read<T>(settings, base, options, draft, false);
      const query = params(resolved.depth, options, draft);
      if (!direct) {
        query.set('limit', '1');
        if (options.where !== undefined) appendWhere(query, options.where, ['where']);
      }
      const id = isPreviewDocumentID(options.id)
        ? `/${encodeURIComponent(String(options.id))}`
        : '';
      const url = `${base}/${encodeURIComponent(options.collection)}${id}?${query.toString()}`;
      if (direct) return read<T>(settings, url, options, draft, allowed);
      const result = await read<{ docs?: T[] }>(settings, url, options, draft, allowed);
      if (!result.ok) return result;
      const first = result.data?.docs?.[0];
      return { ok: true, data: first ?? null, draft, status: result.status };
    },
    async fetchGlobal<T = Record<string, unknown>>(
      options: ReadGlobalOptions,
    ): Promise<PreviewFetchResult<T>> {
      const draft = draftFor(options);
      const query = params(resolved.depth, options, draft);
      const url = `${base}/globals/${encodeURIComponent(options.global)}?${query.toString()}`;
      return read<T>(
        settings,
        url,
        options,
        draft,
        readScopeAllows(settings.config, options, { kind: 'global', slug: options.global }),
      );
    },
  });
}

/** What every read takes from the bound configuration. */
interface ReadSettings {
  readonly config: PreviewServerConfig;
  readonly timeoutMs: number;
}

/** One read in flight: what the diagnostic and a thrown failure need to say. */
interface ReadAttempt {
  readonly config: PreviewServerConfig;
  readonly url: string;
  readonly draft: boolean;
  readonly errorMode: 'result' | 'throw';
  readonly startedAt: number;
}

function readScopeAllows(
  config: PreviewServerConfig,
  options: PreviewReadOptions,
  target: Parameters<typeof matchesPreviewDocument>[1],
): boolean {
  const context = isAuthorizedPreviewContext(options.authorization) ? options.authorization : null;
  const payload = context?.scope.payload;
  if (payload === undefined || context === null) return true;
  return (
    isPayloadScopeCurrent(context) &&
    (context.scope.locale === undefined || context.scope.locale === options.locale) &&
    payloadAPIBase(config.serverURL, config.apiRoute) ===
      payloadAPIBase(payload.serverURL, payload.apiRoute) &&
    config.depth <= payload.maxDepth &&
    matchesPreviewDocument(payload.document, target)
  );
}

function refuseScope<T>(attempt: ReadAttempt): PreviewFetchResult<T> {
  return settle(attempt, {
    ok: false,
    reason: 'scope',
    status: undefined,
    draft: attempt.draft,
    cause: undefined,
  });
}

function draftFor(options: PreviewReadOptions): boolean {
  return isAuthorizedPreviewContext(options.authorization);
}

function params(depth: number, options: PreviewReadOptions, draft: boolean): URLSearchParams {
  const query = new URLSearchParams();
  query.set('depth', String(depth));
  if (draft) query.set('draft', 'true');
  if (options.locale !== undefined) query.set('locale', options.locale);
  return query;
}

/** One GET against the REST API; every exit reports to `onDiagnostic` and is shaped as a result. */
async function read<T>(
  { config, timeoutMs }: ReadSettings,
  url: string,
  options: PreviewReadOptions,
  draft: boolean,
  allowed: boolean,
): Promise<PreviewFetchResult<T>> {
  const fetchImpl: PreviewFetchFunction | undefined =
    config.fetch ?? (typeof fetch === 'function' ? fetch : undefined);
  const attempt: ReadAttempt = {
    config,
    url,
    draft,
    errorMode: options.errorMode ?? 'result',
    startedAt: Date.now(),
  };
  if (!allowed) return refuseScope(attempt);
  if (fetchImpl === undefined) {
    return settle(attempt, {
      ok: false,
      reason: 'no-fetch',
      status: undefined,
      draft,
      cause: undefined,
    });
  }
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal =
    options.signal === undefined ? timeout : AbortSignal.any([timeout, options.signal]);
  const context = isAuthorizedPreviewContext(options.authorization) ? options.authorization : null;
  let response: Awaited<ReturnType<PreviewFetchFunction>>;
  try {
    // HTTP names are case-insensitive: object spread would keep both Cookie
    // and cookie, which fetch combines instead of choosing the verified one.
    const headers = new Headers({ accept: 'application/json', ...options.headers });
    for (const [name, value] of Object.entries(context?.payloadHeaders ?? {})) {
      headers.set(name, value);
    }
    response = await fetchImpl(url, {
      headers: Object.fromEntries(headers),
      signal,
      cache: 'no-store',
      // 'manual' as the session check asks: workerd rejects 'error' before sending,
      // and the 3xx that comes back instead fails the read just below.
      redirect: 'manual',
    });
  } catch (cause) {
    return settle(attempt, {
      ok: false,
      reason: failureReason(cause, options.signal),
      status: undefined,
      draft,
      cause,
    });
  }
  if (context?.scope.payload !== undefined && !isPayloadScopeCurrent(context)) {
    return refuseScope(attempt);
  }
  if (!response.ok) {
    return settle(attempt, {
      ok: false,
      reason: 'http',
      status: response.status,
      draft,
      cause: undefined,
    });
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch (cause) {
    return settle(attempt, {
      ok: false,
      reason: 'invalid-json',
      status: response.status,
      draft,
      cause,
    });
  }
  if (context?.scope.payload !== undefined && !isPayloadScopeCurrent(context)) {
    return refuseScope(attempt);
  }
  if (
    context?.scope.payload !== undefined &&
    !matchesPreviewDocumentData(context.scope.payload.document, body)
  ) {
    return refuseScope(attempt);
  }
  return settle(attempt, { ok: true, data: body as T, draft, status: response.status });
}

/** Report the outcome, then hand it back — or throw it, in `errorMode: 'throw'`. */
function settle<T>(attempt: ReadAttempt, result: PreviewFetchResult<T>): PreviewFetchResult<T> {
  const { config, url, draft } = attempt;
  const durationMs = Date.now() - attempt.startedAt;
  if (result.ok) {
    config.onDiagnostic?.({ kind: 'response', url, status: result.status, draft, durationMs });
    return result;
  }
  config.onDiagnostic?.({
    kind: 'failure',
    url,
    reason: result.reason,
    status: result.status,
    draft,
    durationMs,
  });
  if (attempt.errorMode === 'throw') {
    throw new PreviewFetchError(result.reason, url, result.status, result.cause);
  }
  return result;
}

function withoutTrailingSlashes(value: string): string {
  let end = value.length;
  while (value.endsWith('/', end)) end -= 1;
  return value.slice(0, end);
}

function normalizeServerURL(serverURL: string): string {
  let url: URL;
  try {
    url = new URL(serverURL);
  } catch {
    throw new Error(`payload-live-preview: serverURL "${serverURL}" is not an absolute URL`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`payload-live-preview: serverURL must be http(s), got "${url.protocol}"`);
  }
  return `${url.origin}${withoutTrailingSlashes(url.pathname)}`;
}

function failureReason(
  cause: unknown,
  external: AbortSignal | undefined,
): PreviewFetchFailureReason {
  if (external?.aborted === true) return 'aborted';
  const name =
    typeof cause === 'object' && cause !== null ? (cause as { name?: unknown }).name : undefined;
  if (name === 'TimeoutError') return 'timeout';
  if (name === 'AbortError') return 'aborted';
  return 'network';
}

function isWhereTree(value: unknown): value is PreviewWhere {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function queryName(path: readonly string[]): string {
  return path.map((segment, index) => (index === 0 ? segment : `[${segment}]`)).join('');
}

function appendWhere(query: URLSearchParams, node: PreviewWhere, path: readonly string[]): void {
  for (const [key, value] of Object.entries(node)) {
    const nextPath = [...path, key];
    if (isWhereTree(value)) {
      appendWhere(query, value, nextPath);
    } else if (Array.isArray(value) && value.some(isWhereTree)) {
      // `or` / `and`: Payload's query parser turns bracketed indices back into an array.
      (value as readonly PreviewWhere[]).forEach((branch, index) => {
        appendWhere(query, branch, [...nextPath, String(index)]);
      });
    } else if (Array.isArray(value)) {
      query.set(queryName(nextPath), (value as readonly (string | number)[]).map(String).join(','));
    } else {
      // Only `null` is still an object here; Payload's query sanitizers read the literal back.
      query.set(queryName(nextPath), typeof value === 'object' ? 'null' : String(value));
    }
  }
}
