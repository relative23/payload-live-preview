/**
 * Where a surface's preview verifies the editor's session (`payload-session`),
 * the real admin is what supplies it: the editor signs in through the real login
 * form, Payload issues `payload-token`, and the cookie reaches the preview site
 * with the iframe request. The runtime is part of the response only for that
 * request. `surface-smoke.spec.ts` holds what every surface shares.
 */
import { expect, test, type FrameLocator, type Page, type TestInfo } from '@playwright/test';
import {
  SEEDED_MEDIA,
  chooseSeededMedia,
  expectImageLoaded,
  waitForPopulation,
} from './upload-media';
import { openLivePreviewPanel, reloadPreviewFrame } from './live-preview-panel';
import { ADMIN_ORIGIN, PREVIEW_ORIGIN } from './origins';

const PORT = process.env['PLP_REAL_PAYLOAD_PORT'] ?? '4474';
const SURFACE = process.env['PLP_REAL_PAYLOAD_SURFACE'] ?? 'nextjs';
const PREVIEW_IFRAME = `iframe[src*="localhost:${PORT}"]`;
/** The admin's own requests carry its origin; with Payload's CSRF list on, one without it is not the editor's. */
const FROM_ADMIN = { origin: ADMIN_ORIGIN };

/** The editor signs in through the real login form: Payload issues `payload-token`. */
async function signIn(page: Page): Promise<void> {
  await page.goto('/admin/login');
  await page.locator('#field-email').fill('e2e@example.com');
  await page.locator('#field-password').fill('test1234');
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/admin(?!\/login)/u);
}

/** The homepage global with its Live Preview panel open and the preview's frame in it. */
async function openPreview(page: Page): Promise<void> {
  await page.goto('/admin/globals/homepage');
  await expect(page.locator('#field-title')).toBeVisible();
  // Not networkidle: WebKit can keep a form-state POST the admin aborted in Playwright's
  // in-flight count, and the page then never idles (CI run 40096404670). Wait for the toggler.
  await expect(page.locator('.live-preview-toggler')).toBeVisible({ timeout: 15_000 });
  await openLivePreviewPanel(page);
  await expect(page.locator(PREVIEW_IFRAME)).toBeVisible({ timeout: 60_000 });
}

/** The runtime in the preview has started: the admin's next message is one it hears. */
async function runtimeStarted(preview: FrameLocator): Promise<void> {
  await preview
    .locator('body')
    .waitForFunction(
      () =>
        (
          window as Window & { __livePreview?: { inspect(): { started: boolean } } }
        ).__livePreview?.inspect().started === true,
      undefined,
      { timeout: 30_000 },
    );
}

/** The runtime's own debug lines in the preview, kept so a failing case can show what the runtime said. */
function watchRuntime(page: Page): string[] {
  const lines: string[] = [];
  page.on('console', (message) => {
    const text = message.text();
    if (text.includes('[live-preview]') && lines.length < 60) lines.push(text.slice(0, 240));
  });
  return lines;
}

/**
 * Runs what a case expects after its cut request was let through again. The recovery has failed on a CI runner in
 * WebKit without a local reproduction (2026-10-18: the second request answered 200 with the populated document and the
 * frame kept the old text), so a failure attaches what the frame says about itself and then fails as before: whether it
 * is given animation frames (the runtime writes on one), whether it counts as visible, the runtime's own inspection,
 * its debug lines and what the bound element shows by then.
 */
async function expectRecovery(
  page: Page,
  info: TestInfo,
  runtimeLog: readonly string[],
  expectations: () => Promise<void>,
): Promise<void> {
  try {
    await expectations();
  } catch (error) {
    const frame = page.frames().find((candidate) => candidate.url().startsWith(PREVIEW_ORIGIN));
    const state = await frame
      ?.evaluate(
        () =>
          new Promise<Record<string, unknown>>((resolve) => {
            let ticks = 0;
            const started = performance.now();
            const tick = (): void => {
              ticks += 1;
              if (performance.now() - started < 600) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
            setTimeout(() => {
              const api = (window as Window & { __livePreview?: { inspect?: () => unknown } })
                .__livePreview;
              let inspection: unknown;
              try {
                inspection = api?.inspect?.() ?? null;
              } catch (inspectError) {
                inspection = String(inspectError);
              }
              resolve({
                visibilityState: document.visibilityState,
                hasFocus: document.hasFocus(),
                readyState: document.readyState,
                animationFramesIn600ms: ticks,
                subtitleNow:
                  document.querySelector('[data-payload-field="subtitle"]')?.textContent ?? null,
                inspection,
              });
            }, 700);
          }),
      )
      .catch((evaluateError: unknown) => ({ evaluateError: String(evaluateError) }));
    await info.attach('preview-state-after-failed-recovery.json', {
      body: JSON.stringify({ state: state ?? 'no preview frame', runtimeLog }, null, 2),
      contentType: 'application/json',
    });
    throw error;
  }
}

/**
 * One document the preview's origin served to a frame, and whether it carried the runtime; `cookie` says whether the
 * frame's request carried `payload-token` (never its value) and `serverMs` how long the site took to its first byte.
 */
interface PreviewDocument {
  readonly atMs: number;
  readonly status: number;
  readonly cookie: boolean | null;
  readonly serverMs: number | null;
  readonly bytes: number | null;
  readonly runtime: boolean | null;
}

/**
 * What the editor's frames were given, and what the preview's frames printed as errors or warnings. Once in about a
 * hundred CI runs (2026-12-14, astro-session in Chromium) the first frame after the sign-in stayed without a runtime
 * for the rest of the test; local runs against a cold admin, on one core too, answered the session check in 6 to 97
 * ms. The record of the next one (2026-12-15, CI run 49623148793) showed the site had refused: the frame's only
 * document was the public page, while a request with the same cookie 30 s later got the runtime and the admin knew
 * the user. The cookie and the site's time tell the three refusals apart: no cookie on the frame's request, a session
 * check that ran into its 3 s limit, or a quick refusal by the admin.
 */
function watchPreview(page: Page): {
  readonly documents: PreviewDocument[];
  readonly console: string[];
} {
  const started = Date.now();
  const documents: PreviewDocument[] = [];
  const lines: string[] = [];
  page.on('response', (response) => {
    if (!response.url().startsWith(`${PREVIEW_ORIGIN}/`)) return;
    if (response.request().resourceType() !== 'document') return;
    const atMs = Date.now() - started;
    const request = response.request();
    const timing = request.timing();
    const serverMs =
      timing.requestStart >= 0 && timing.responseStart >= timing.requestStart
        ? Math.round(timing.responseStart - timing.requestStart)
        : null;
    const cookie = request.headerValue('cookie').then(
      (value) => (value ?? '').split(/;\s*/u).some((pair) => pair.startsWith('payload-token=')),
      () => null,
    );
    const body = response.body().then(
      (bytes) => bytes,
      () => null,
    );
    void Promise.all([cookie, body]).then(([sent, bytes]) => {
      documents.push({
        atMs,
        status: response.status(),
        cookie: sent,
        serverMs,
        bytes: bytes?.length ?? null,
        runtime: bytes === null ? null : bytes.includes('__livePreview'),
      });
    });
  });
  page.on('console', (message) => {
    if (!message.location().url.startsWith(PREVIEW_ORIGIN)) return;
    if (message.type() !== 'error' && message.type() !== 'warning') return;
    if (lines.length < 40) lines.push(`${message.type()}: ${message.text().slice(0, 240)}`);
  });
  return { documents, console: lines };
}

/**
 * The editor's frame carries the runtime. A failure attaches what tells the two causes apart and then fails as before:
 * the documents the frame was given, a request with the editor's cookie made now, the admin's own answer for that
 * cookie and the frame's errors and warnings.
 */
async function expectEditorRuntime(
  page: Page,
  info: TestInfo,
  runtime: () => Promise<string>,
  watched: ReturnType<typeof watchPreview>,
): Promise<void> {
  try {
    await expect.poll(runtime, { timeout: 30_000 }).toBe('object');
  } catch (error) {
    // Short limits keep both requests inside the test's own time, so the record is attached even when one stalls; a
    // body that cannot be read or parsed is recorded as null beside its status instead of replacing the failure.
    const request = page.context().request;
    const now = await request.get(`${PREVIEW_ORIGIN}/?preview=true`, { timeout: 5_000 }).then(
      async (response) => ({
        status: response.status(),
        runtime: await response.text().then(
          (text) => text.includes('__livePreview'),
          () => null,
        ),
      }),
      (requestError: unknown) => ({ error: String(requestError) }),
    );
    const admin = await request.get('/api/users/me', { headers: FROM_ADMIN, timeout: 5_000 }).then(
      async (response) => ({
        status: response.status(),
        user: await response.json().then(
          (body: unknown) => (body as { user?: { id?: unknown } | null } | null)?.user?.id ?? null,
          () => null,
        ),
      }),
      (requestError: unknown) => ({ error: String(requestError) }),
    );
    await info.attach('editor-frame-without-runtime.json', {
      body: JSON.stringify(
        { documents: watched.documents, now, admin, console: watched.console },
        null,
        2,
      ),
      contentType: 'application/json',
    });
    throw error;
  }
}

/**
 * Cuts the preview's population request that carries `field`'s chosen value, on the network: the
 * admin's own calls to its API go through, and so does the request the page makes at load, which
 * carries no value yet. `cuts()` counts the requests that were cut, `restore()` lets the next one through.
 */
async function cutPopulation(
  page: Page,
  field: string,
): Promise<{ cuts: () => number; restore: () => void }> {
  let failing = true;
  let cut = 0;
  await page.route(`${ADMIN_ORIGIN}/api/globals/homepage**`, async (route) => {
    const request = route.request();
    const fromPreview = request.frame().url().startsWith(PREVIEW_ORIGIN);
    if (failing && fromPreview && request.headers()['x-payload-http-method-override'] === 'GET') {
      const body = request.postDataJSON() as { data?: Record<string, unknown> } | null;
      if (body?.data?.[field] != null) {
        cut += 1;
        await route.abort('failed');
        return;
      }
    }
    await route.continue();
  });
  return {
    cuts: () => cut,
    restore: () => {
      failing = false;
    },
  };
}

test.describe(`real Payload session → ${SURFACE} preview`, () => {
  test('a request without the session gets no runtime, the editor’s gets it', async ({
    browser,
    page,
  }) => {
    await signIn(page);

    // Read the HTML from the server. A new browser context has no editor cookie.
    const previewHtml = async (visitor: Page): Promise<string> => {
      const response = await visitor.goto(`${PREVIEW_ORIGIN}/?preview=true`, {
        waitUntil: 'commit',
      });
      if (!response) throw new Error('The preview navigation returned no response.');
      expect(response.status()).toBe(200);
      return response.text();
    };
    const anonymous = await browser.newPage();
    try {
      expect(await previewHtml(anonymous)).not.toContain('__livePreview');
    } finally {
      await anonymous.close();
    }
    expect(await previewHtml(page)).toContain('__livePreview');
  });

  test('a frame reloaded after the editor signs out is the public page, and signing in again brings the runtime back', async ({
    page,
  }, info) => {
    const watched = watchPreview(page);
    await signIn(page);
    await openPreview(page);
    const body = page.frameLocator(PREVIEW_IFRAME).locator('body');
    // A read that lands while the frame navigates loses its execution context: that is "not yet".
    const runtime = (): Promise<string> =>
      body
        .evaluate(() => typeof (window as Window & { __livePreview?: unknown }).__livePreview)
        .catch(() => 'navigating');
    const reload = (): Promise<void> => reloadPreviewFrame(page, PREVIEW_IFRAME);

    await expectEditorRuntime(page, info, runtime, watched);

    // Use the open admin's browser for both POSTs so Payload sees its real Origin and cookies.
    // The page stays in place. Only the frame reloads to check the new session state.
    expect(new URL(page.url()).origin).toBe(ADMIN_ORIGIN);
    const loggedOut = await page.evaluate(async () => {
      const response = await fetch('/api/users/logout', { method: 'POST', redirect: 'error' });
      return response.ok;
    });
    expect(loggedOut).toBe(true);
    await reload();
    await expect.poll(runtime, { timeout: 30_000 }).toBe('undefined');

    const loggedIn = await page.evaluate(async () => {
      const response = await fetch('/api/users/login', {
        method: 'POST',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'e2e@example.com', password: 'test1234' }),
      });
      return response.ok;
    });
    expect(loggedIn).toBe(true);
    await reload();
    await expect.poll(runtime, { timeout: 30_000 }).toBe('object');
  });

  test('a relationship chosen in the real admin is populated as the editor and shown by a binding on the populated path', async ({
    page,
  }) => {
    await signIn(page);
    await openPreview(page);
    const preview = page.frameLocator(PREVIEW_IFRAME);
    const author = preview.locator('[data-payload-field="author.email"]');
    await expect(author).toBeAttached({ timeout: 60_000 });
    await runtimeStarted(preview);
    await expect(author).toHaveText('');

    // The admin posts the relationship as an id; the runtime asks Payload's REST API for the document
    // with the editor's session (a credentialed POST that Payload reads as a GET), and the binding on
    // `author.email` shows the populated value.
    const asked = waitForPopulation(page);
    await page.locator('#field-author').click();
    await page.getByRole('option', { name: 'e2e@example.com' }).click();
    expect((await asked).status()).toBe(200);
    await expect(author).toHaveText('e2e@example.com');
  });

  test('a population request that fails on the network leaves the page as it was, and the next change populates', async ({
    page,
  }, info) => {
    const runtimeLog = watchRuntime(page);
    await signIn(page);
    await openPreview(page);
    const preview = page.frameLocator(PREVIEW_IFRAME);
    const author = preview.locator('[data-payload-field="author.email"]');
    const subtitle = preview.locator('[data-payload-field="subtitle"]');
    await expect(author).toBeAttached({ timeout: 60_000 });
    await runtimeStarted(preview);

    const network = await cutPopulation(page, 'author');
    await page.locator('#field-author').click();
    await page.getByRole('option', { name: 'e2e@example.com' }).click();
    await expect.poll(network.cuts, { timeout: 15_000 }).toBeGreaterThan(0);
    await expect(author).toHaveText('');

    network.restore();
    await page.locator('#field-subtitle').fill('Typed once the network is back');
    await expectRecovery(page, info, runtimeLog, async () => {
      await expect(subtitle).toHaveText('Typed once the network is back');
      await expect(author).toHaveText('e2e@example.com');
    });
  });

  test('an upload chosen in the real admin is populated as the editor and shown by bindings on the media', async ({
    page,
  }) => {
    await signIn(page);
    await openPreview(page);
    const preview = page.frameLocator(PREVIEW_IFRAME);
    const filename = preview.locator('[data-payload-field="image.filename"]');
    const image = preview.locator('[data-payload-field="image"]');
    await expect(filename).toBeAttached({ timeout: 60_000 });
    await runtimeStarted(preview);
    await expect(filename).toHaveText('');
    await expect(image).not.toHaveAttribute('src');

    // The admin posts the upload as the media's id, like a relationship; the runtime asks Payload for the
    // document, and the `upload` renderer writes what it finds. The backend sets no `serverURL`, so Payload
    // returns a path on its own origin; the preview is on another one, and the file loads only because the
    // runtime resolves the path against the `serverURL` it was given.
    const asked = waitForPopulation(page);
    await chooseSeededMedia(page);
    expect((await asked).status()).toBe(200);
    await expect(filename).toHaveText(SEEDED_MEDIA.filename);
    await expect(image).toHaveAttribute('alt', SEEDED_MEDIA.alt);
    await expect(image).toHaveAttribute('src', SEEDED_MEDIA.src);
    await expectImageLoaded(image);
  });

  test('an upload population that fails on the network leaves the page as it was, and the next change populates', async ({
    page,
  }, info) => {
    const runtimeLog = watchRuntime(page);
    await signIn(page);
    await openPreview(page);
    const preview = page.frameLocator(PREVIEW_IFRAME);
    const filename = preview.locator('[data-payload-field="image.filename"]');
    const image = preview.locator('[data-payload-field="image"]');
    const subtitle = preview.locator('[data-payload-field="subtitle"]');
    await expect(filename).toBeAttached({ timeout: 60_000 });
    await runtimeStarted(preview);

    const network = await cutPopulation(page, 'image');
    await chooseSeededMedia(page);
    await expect.poll(network.cuts, { timeout: 15_000 }).toBeGreaterThan(0);
    await expect(filename).toHaveText('');
    await expect(image).not.toHaveAttribute('src');

    network.restore();
    await page.locator('#field-subtitle').fill('Typed once the network is back');
    await expectRecovery(page, info, runtimeLog, async () => {
      await expect(subtitle).toHaveText('Typed once the network is back');
      await expect(filename).toHaveText(SEEDED_MEDIA.filename);
      await expect(image).toHaveAttribute('src', SEEDED_MEDIA.src);
    });
  });
});
