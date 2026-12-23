/**
 * The request that has the real admin compile its API before the first test. It has to reach the
 * admin server the config starts, and to last until the API has answered: a request that is only
 * sent leaves the compile to the test again.
 */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';

let server: Server | undefined;

/** An admin that takes a moment, as `next dev` does while it compiles; `log` is what it saw and did. */
async function warmAgainst(status: number, log: string[]): Promise<void> {
  const admin = createServer((request, response) => {
    log.push(`${request.method ?? ''} ${request.url ?? ''}`);
    setTimeout(() => {
      log.push('answered');
      response.writeHead(status).end('{}');
    }, 50);
  });
  server = admin;
  await new Promise<void>((done) => admin.listen(0, '127.0.0.1', done));
  const { port } = admin.address() as AddressInfo;
  vi.resetModules();
  vi.stubEnv('PLP_REAL_PAYLOAD_ADMIN_SERVER', `http://127.0.0.1:${String(port)}`);
  const { default: warmAdminApi } = await import('../../real-payload/warm-admin-api');
  await warmAdminApi();
  log.push('tests start');
}

afterEach(() => {
  vi.unstubAllEnvs();
  server?.closeAllConnections();
  server?.close();
});

describe('the request before the real-admin tests', () => {
  it('lasts until the admin API has answered', async () => {
    const log: string[] = [];
    await warmAgainst(200, log);
    expect(log).toEqual(['GET /api/users/me', 'answered', 'tests start']);
  });

  it('stops the run when the admin API fails', async () => {
    const log: string[] = [];
    await expect(warmAgainst(500, log)).rejects.toThrow("The admin's API answered 500");
    expect(log).not.toContain('tests start');
  });
});
