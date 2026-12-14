import { createServer, type Server } from 'node:http';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, test, type Frame } from '@playwright/test';
import { detailFor, run } from '../../../scripts/package-smoke-support';
import { post, saved, waitForPreviewFrame, waitForStarted } from '../helpers/preview';
import {
  ask,
  closeServer,
  EDITOR_COOKIE,
  freePort,
  quickstartProject,
  startProjectServer,
  writeQuickstart,
  type QuickstartProject,
} from '../helpers/quickstart';

/**
 * The README's Astro quickstart, rebuilt word for word: a fresh project with
 * Astro, its Node adapter and the packed archive, and the three files of the
 * page. No template carries a `data-payload-*` attribute, so the preview can
 * only follow the admin by asking the server again after a save. Payload and
 * its admin are one mock: it knows one editor, one published post and its draft.
 */

const PUBLISHED = 'Published title';
let draft = 'First draft';
let fixture: QuickstartProject | undefined;
let payload: Server | undefined;
let admin = '';
let stop: (() => Promise<void>) | undefined;
/** What the project's server printed, for the message of a failed status. */
let output: () => string = () => '';
let origin = '';
let preview = '';

/** The session, the two states of the post, and an admin page that frames the preview. */
function mockPayloadWithPost(): Server {
  return createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const editor = (request.headers.cookie ?? '').split(/;\s*/u).includes(EDITOR_COOKIE);
    if (url.pathname === '/admin') {
      response
        .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
        .end(
          `<!doctype html><iframe data-testid="preview-frame" title="Live preview" src="${preview}"></iframe>`,
        );
      return;
    }
    const wantsDraft = url.searchParams.get('draft') === 'true';
    const body =
      url.pathname === '/api/users/me'
        ? { user: editor ? { id: 'editor-1', collection: 'users' } : null, collection: 'users' }
        : { docs: [{ id: 'post-1', title: editor && wantsDraft ? draft : PUBLISHED }] };
    response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  });
}

/** What the runtime says the latest edit still lacks; `route-saved` is the wait for a save. */
async function shortfalls(frame: Frame): Promise<unknown> {
  return frame.evaluate(
    () =>
      (
        window as Window & {
          __livePreview?: { inspect: () => { revisions: { display?: { shortfalls: unknown } } } };
        }
      ).__livePreview?.inspect().revisions.display?.shortfalls,
  );
}

test.beforeAll(async () => {
  test.setTimeout(600_000);
  fixture = await quickstartProject('astro-server', 'astro-middleware');
  const { project } = fixture;
  expect(await writeQuickstart(project, 'Astro')).toEqual([
    'astro.config.mjs',
    'src/live-preview.ts',
    'src/pages/blog/[slug].astro',
  ]);
  const adminPort = await freePort();
  admin = `http://127.0.0.1:${String(adminPort)}`;
  origin = `http://127.0.0.1:${String(await freePort())}`;
  preview = `${origin}/blog/hello?preview=true`;
  const server = mockPayloadWithPost();
  payload = server;
  await new Promise<void>((done) => server.listen(adminPort, '127.0.0.1', done));

  const environment = {
    ...fixture.environment,
    ASTRO_TELEMETRY_DISABLED: '1',
    PUBLIC_PAYLOAD_ADMIN_ORIGIN: admin,
    PAYLOAD_URL: admin,
  };
  const build = run(resolve(project, 'node_modules/.bin/astro'), ['build'], project, environment);
  if (build.status !== 0) throw new Error(`astro build failed:\n${detailFor(build)}`);
  ({ stop, output } = await startProjectServer(
    project,
    process.execPath,
    ['dist/server/entry.mjs'],
    // An `http:` admin passes only where NODE_ENV says that this is no production server.
    { ...environment, NODE_ENV: 'test', HOST: '127.0.0.1', PORT: new URL(origin).port },
    origin,
  ));
});

test.afterAll(async () => {
  await stop?.();
  await closeServer(payload);
  if (fixture !== undefined) await rm(fixture.root, { recursive: true, force: true });
});

test('a visitor who asks for a preview gets the published post and no runtime', async () => {
  const visitor = await ask(preview, false);
  expect(visitor.status, output()).toBe(200);
  expect(visitor.html).toContain(PUBLISHED);
  expect(visitor.html).not.toContain('__livePreview');
  expect(visitor.csp).not.toContain(admin);
});

test('the preview follows the save on a page without any markup', async ({ context, page }) => {
  const [name = '', value = ''] = EDITOR_COOKIE.split('=');
  await context.addCookies([{ name, value, domain: '127.0.0.1', path: '/' }]);
  await page.goto(`${admin}/admin`);
  const frame = await waitForPreviewFrame(page, 'preview=true');
  await waitForStarted(frame);
  const title = frame.locator('h1');
  await expect(title).toHaveText('First draft');
  await expect(frame.locator('[data-payload-field], [data-payload-fragment]')).toHaveCount(0);
  await frame.evaluate(() => Reflect.set(globalThis, 'sameDocument', true));

  // The first message is the baseline; the second is the edit, which the page has nowhere to put.
  await post(page, { id: 'post-1', title: 'First draft' }, { targetOrigin: origin });
  await post(page, { id: 'post-1', title: 'Second draft' }, { targetOrigin: origin });
  await expect.poll(() => shortfalls(frame)).toEqual([{ kind: 'route-saved' }]);
  await expect(title).toHaveText('First draft');
  draft = 'Second draft';
  await saved(page, origin);

  await expect(title).toHaveText('Second draft');
  expect(await frame.evaluate(() => Reflect.has(globalThis, 'sameDocument'))).toBe(true);
});
