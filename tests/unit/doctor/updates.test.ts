import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import pkg from '../../../package.json' with { type: 'json' };
import { run } from '@doctor/cli';
import type { DoctorFetch } from '@doctor/index';
import { formatUpdates, readUpdates } from '@doctor/updates';

const TAGS_URL = 'https://registry.npmjs.org/-/package/payload-live-preview/dist-tags';

/** A registry that answers every request with the given dist-tags, or with the given text. */
function registry(
  answer: unknown,
  status = 200,
): { fetchImpl: DoctorFetch; calls: { url: string; headers: Record<string, string> }[] } {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const fetchImpl: DoctorFetch = (url, init) => {
    calls.push({ url, headers: { ...init.headers } });
    return Promise.resolve({
      status,
      headers: {},
      body: typeof answer === 'string' ? answer : JSON.stringify(answer),
    });
  };
  return { fetchImpl, calls };
}

const read = (installed: string, tags: unknown) =>
  readUpdates({ installed, fetchImpl: registry(tags).fetchImpl });

let out: string;
let err: string;
beforeEach(() => {
  out = '';
  err = '';
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
    out += String(chunk);
    return true;
  });
  vi.spyOn(process.stderr, 'write').mockImplementation((chunk: string | Uint8Array) => {
    err += String(chunk);
    return true;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('readUpdates: the request', () => {
  it('asks the registry once, for the dist-tags, and sends nothing of the project', async () => {
    const { fetchImpl, calls } = registry({ latest: '3.0.0' });
    await readUpdates({ installed: '3.0.0', fetchImpl });
    expect(calls).toEqual([{ url: TAGS_URL, headers: { Accept: 'application/json' } }]);
  });

  it.each(['https://mirror.example.com/npm', 'https://mirror.example.com/npm/'])(
    'asks a mirror under its own path (%s)',
    async (mirror) => {
      const { fetchImpl, calls } = registry({ latest: '3.0.0' });
      const report = await readUpdates({ installed: '3.0.0', registry: mirror, fetchImpl });
      expect(calls.map((call) => call.url)).toEqual([
        'https://mirror.example.com/npm/-/package/payload-live-preview/dist-tags',
      ]);
      expect(report.registry).toBe(mirror);
    },
  );

  it('asks through fetch when no other is given, and refuses an answer that is no list of tags', async () => {
    const fetchFn = vi.fn((_url: string | URL | Request, _init?: RequestInit) =>
      Promise.resolve(new Response(JSON.stringify({ latest: '3.0.1' }))),
    );
    vi.stubGlobal('fetch', fetchFn);
    const report = await readUpdates({ installed: '3.0.0' });
    expect(report.newer.map((version) => version.version)).toEqual(['3.0.1']);
    expect(fetchFn.mock.calls[0]?.[0]).toBe(TAGS_URL);
    expect(fetchFn.mock.calls[0]?.[1]?.redirect).toBe('manual');

    fetchFn.mockImplementation(() => Promise.resolve(new Response('x'.repeat(65_537))));
    await expect(readUpdates({ installed: '3.0.0' })).rejects.toThrow(
      'the response body exceeds 65536 bytes',
    );
  });
});

describe('readUpdates: where the installed version stands', () => {
  it("a release that is the registry's latest is not behind", async () => {
    expect(await read('3.0.0', { latest: '3.0.0', legacy: '1.8.2' })).toEqual({
      package: 'payload-live-preview',
      installed: '3.0.0',
      registry: 'https://registry.npmjs.org/',
      current: ['latest'],
      newer: [],
      outdated: false,
    });
  });

  it('a newer release under latest puts it behind, and an older candidate is not named', async () => {
    const report = await read('3.0.0', { latest: '3.0.2', rc: '3.0.0-rc.1' });
    expect(report.current).toEqual([]);
    expect(report.newer).toEqual([
      { tag: 'latest', version: '3.0.2', major: false, prerelease: false },
    ]);
    expect(report.outdated).toBe(true);
  });

  it('a higher major is marked, and the candidate it overtook is left out', async () => {
    const report = await read('2.5.1', { latest: '3.0.0', rc: '3.0.0-rc.1', legacy: '1.8.2' });
    expect(report.newer).toEqual([
      { tag: 'latest', version: '3.0.0', major: true, prerelease: false },
    ]);
    expect(report.outdated).toBe(true);
  });

  it('a candidate ahead of latest is named and does not put a release behind', async () => {
    const report = await read('3.0.0', { latest: '3.0.0', rc: '3.1.0-rc.0' });
    expect(report.current).toEqual(['latest']);
    expect(report.newer).toEqual([
      { tag: 'rc', version: '3.1.0-rc.0', major: false, prerelease: true },
    ]);
    expect(report.outdated).toBe(false);
  });

  it('a pre-release follows the candidates, and is behind its own release', async () => {
    const candidates = { latest: '2.5.1', rc: '3.0.0-rc.1', legacy: '1.8.2' };
    const behind = await read('3.0.0-rc.0', candidates);
    expect(behind.newer).toEqual([
      { tag: 'rc', version: '3.0.0-rc.1', major: false, prerelease: true },
    ]);
    expect(behind.outdated).toBe(true);

    const level = await read('3.0.0-rc.1', candidates);
    expect(level.current).toEqual(['rc']);
    expect(level.newer).toEqual([]);
    expect(level.outdated).toBe(false);

    const released = await read('3.0.0-rc.1', { latest: '3.0.0', rc: '3.0.0-rc.1' });
    expect(released.current).toEqual(['rc']);
    expect(released.newer).toEqual([
      { tag: 'latest', version: '3.0.0', major: false, prerelease: false },
    ]);
    expect(released.outdated).toBe(true);
  });

  it.each([
    ['2.9.9', '2.10.0'],
    ['2.99.99', '3.0.0'],
    ['3.0.9', '3.1.0'],
    ['3.0.0-rc.1', '3.0.0'],
    ['3.0.0-rc.2', '3.0.0-rc.10'],
    ['3.0.0-alpha.1', '3.0.0-beta.1'],
    ['3.0.0-1', '3.0.0-rc'],
    ['3.0.0-rc', '3.0.0-rc.1'],
    ['3.0.0-rc.1.2', '3.0.0-rc.1.10'],
    ['3.0.0-rc.99', '3.0.0-rc.100'],
    ['3.0.0-rc1', '3.0.0-rc2'],
    // A number sorts before a word whatever its digits: by the characters alone "1a" came first.
    ['3.0.0-2', '3.0.0-1a'],
  ])('orders %s before %s', async (older, newer) => {
    expect((await read(older, { next: newer })).newer.map((version) => version.version)).toEqual([
      newer,
    ]);
    const reversed = await read(newer, { next: older });
    expect(reversed.newer).toEqual([]);
    expect(reversed.current).toEqual([]);
  });

  it('takes build metadata out of the comparison', async () => {
    const report = await read('3.0.0', { latest: '3.0.0+build.7' });
    expect(report.current).toEqual(['latest']);
    expect(report.newer).toEqual([]);
  });

  it('names a version once, under latest, when a second tag points at it too', async () => {
    const report = await read('3.0.0', { next: '3.0.2', latest: '3.0.2' });
    expect(report.newer).toEqual([
      { tag: 'latest', version: '3.0.2', major: false, prerelease: false },
    ]);
  });

  it('names the newest first', async () => {
    const report = await read('3.0.0-rc.0', {
      rc: '3.0.0-rc.3',
      latest: '2.5.1',
      next: '3.1.0-beta.0',
    });
    expect(report.newer.map((version) => version.version)).toEqual(['3.1.0-beta.0', '3.0.0-rc.3']);
  });

  it('leaves out what is not a tag or not a version, so nothing else reaches the terminal', async () => {
    const report = await read('3.0.0', {
      latest: '3.0.1',
      'bad\u001b[31mtag': '9.9.9',
      odd: '9.9',
      spaced: ' 9.0.0',
      escape: '9.0.0-\u001b[31m',
      number: 9,
      list: ['9.0.0'],
      nested: { version: '9.0.0' },
    });
    expect(report.newer).toEqual([
      { tag: 'latest', version: '3.0.1', major: false, prerelease: false },
    ]);
  });
});

describe('readUpdates: an answer it cannot use', () => {
  it('says which address answered with which status', async () => {
    await expect(
      readUpdates({ installed: '3.0.0', fetchImpl: registry({}, 404).fetchImpl }),
    ).rejects.toThrow(`${TAGS_URL} answered 404`);
  });

  it('refuses text that is not JSON', async () => {
    await expect(read('3.0.0', '<html>')).rejects.toThrow(`${TAGS_URL} did not answer with JSON`);
  });

  it.each(['[]', 'null', '"3.0.0"', '7'])(
    'refuses JSON that is no object of tags (%s)',
    async (body) => {
      await expect(read('3.0.0', body)).rejects.toThrow(
        `${TAGS_URL} did not answer with the package's dist-tags`,
      );
    },
  );

  it('refuses an installed version it cannot compare before it asks anything', async () => {
    const { fetchImpl, calls } = registry({ latest: '3.0.0' });
    await expect(readUpdates({ installed: 'next', fetchImpl })).rejects.toThrow(
      '"next" is not a version this check can compare',
    );
    expect(calls).toEqual([]);
  });
});

describe('formatUpdates', () => {
  const base = { package: 'payload-live-preview', registry: 'https://registry.npmjs.org/' };

  it('says so when nothing newer is published', () => {
    expect(
      formatUpdates({
        ...base,
        installed: '3.0.0',
        current: ['latest'],
        newer: [],
        outdated: false,
      }),
    ).toBe(
      "payload-live-preview 3.0.0 is installed, the registry's `latest`.\n" +
        'https://registry.npmjs.org/ holds nothing newer under a dist-tag.\n',
    );
  });

  it('names every tag the installed version stands under, or none', () => {
    expect(
      formatUpdates({
        ...base,
        installed: '3.0.0',
        current: ['latest', 'next'],
        newer: [],
        outdated: false,
      }),
    ).toContain("is installed, the registry's `latest` and `next`.\n");
    expect(
      formatUpdates({ ...base, installed: '3.0.1', current: [], newer: [], outdated: false }),
    ).toBe(
      'payload-live-preview 3.0.1 is installed.\n' +
        'https://registry.npmjs.org/ holds nothing newer under a dist-tag.\n',
    );
  });

  it('gives the command for a newer release', () => {
    expect(
      formatUpdates({
        ...base,
        installed: '3.0.0',
        current: [],
        newer: [{ tag: 'latest', version: '3.0.2', major: false, prerelease: false }],
        outdated: true,
      }),
    ).toBe(
      'payload-live-preview 3.0.0 is installed.\n' +
        'https://registry.npmjs.org/ holds:\n' +
        '  3.0.2  under `latest`\n' +
        'Install it with `npm install payload-live-preview@3.0.2`.\n',
    );
  });

  it('points a new major at its upgrade guide', () => {
    expect(
      formatUpdates({
        ...base,
        installed: '3.2.0',
        current: [],
        newer: [{ tag: 'latest', version: '4.0.0', major: true, prerelease: false }],
        outdated: true,
      }),
    ).toBe(
      'payload-live-preview 3.2.0 is installed.\n' +
        'https://registry.npmjs.org/ holds:\n' +
        '  4.0.0  under `latest`, a new major\n' +
        'Install it with `npm install payload-live-preview@4.0.0`.\n' +
        'A new major changes or removes things: read its upgrade guide in docs/migration.md first.\n',
    );
  });

  it('names a candidate ahead of a release without telling anyone to install it', () => {
    expect(
      formatUpdates({
        ...base,
        installed: '3.0.0',
        current: ['latest'],
        newer: [{ tag: 'rc', version: '3.1.0-rc.0', major: false, prerelease: true }],
        outdated: false,
      }),
    ).toBe(
      "payload-live-preview 3.0.0 is installed, the registry's `latest`.\n" +
        'https://registry.npmjs.org/ holds:\n' +
        '  3.1.0-rc.0  under `rc`, a pre-release\n',
    );
  });

  it('gives a pre-release install the release before a newer candidate', () => {
    expect(
      formatUpdates({
        ...base,
        installed: '3.0.0-rc.1',
        current: [],
        newer: [
          { tag: 'next', version: '3.1.0-beta.0', major: false, prerelease: true },
          { tag: 'latest', version: '3.0.0', major: false, prerelease: false },
        ],
        outdated: true,
      }),
    ).toContain('Install it with `npm install payload-live-preview@3.0.0`.\n');
    expect(
      formatUpdates({
        ...base,
        installed: '3.0.0-rc.0',
        current: [],
        newer: [{ tag: 'rc', version: '3.0.0-rc.1', major: false, prerelease: true }],
        outdated: true,
      }),
    ).toBe(
      'payload-live-preview 3.0.0-rc.0 is installed.\n' +
        'https://registry.npmjs.org/ holds:\n' +
        '  3.0.0-rc.1  under `rc`, a pre-release\n' +
        'Install it with `npm install payload-live-preview@3.0.0-rc.1`.\n',
    );
  });
});

describe('pll doctor --updates on the command line', () => {
  it("exits 0 and says so when the package's own version is the registry's latest", async () => {
    const { fetchImpl, calls } = registry({ latest: pkg.version });
    await expect(run(['doctor', '--updates'], fetchImpl)).resolves.toBe(0);
    expect(out).toBe(
      `payload-live-preview ${pkg.version} is installed, the registry's \`latest\`.\n` +
        'https://registry.npmjs.org/ holds nothing newer under a dist-tag.\n',
    );
    expect(err).toBe('');
    expect(calls.map((call) => call.url)).toEqual([TAGS_URL]);
  });

  it('exits 4 when the registry holds a newer version', async () => {
    await expect(
      run(['doctor', '--updates'], registry({ latest: '999.0.0' }).fetchImpl),
    ).resolves.toBe(4);
    expect(out).toBe(
      `payload-live-preview ${pkg.version} is installed.\n` +
        'https://registry.npmjs.org/ holds:\n' +
        '  999.0.0  under `latest`, a new major\n' +
        'Install it with `npm install payload-live-preview@999.0.0`.\n' +
        'A new major changes or removes things: read its upgrade guide in docs/migration.md first.\n',
    );
  });

  it('prints the report as JSON with --json', async () => {
    await expect(
      run(['doctor', '--updates', '--json'], registry({ latest: '999.0.0' }).fetchImpl),
    ).resolves.toBe(4);
    expect(JSON.parse(out)).toEqual({
      package: 'payload-live-preview',
      installed: pkg.version,
      registry: 'https://registry.npmjs.org/',
      current: [],
      newer: [{ tag: 'latest', version: '999.0.0', major: true, prerelease: false }],
      outdated: true,
    });
  });

  it.each([
    [['doctor', '--updates', '--registry', 'https://mirror.example.com/npm/']],
    [['doctor', '--registry=https://mirror.example.com/npm/', '--updates']],
  ])('asks the registry --registry names (%j)', async (argv) => {
    const { fetchImpl, calls } = registry({ latest: pkg.version });
    await expect(run(argv, fetchImpl)).resolves.toBe(0);
    expect(calls.map((call) => call.url)).toEqual([
      'https://mirror.example.com/npm/-/package/payload-live-preview/dist-tags',
    ]);
    expect(out).toContain(
      'https://mirror.example.com/npm/ holds nothing newer under a dist-tag.\n',
    );
  });

  it('exits 1 and says why when the registry cannot be asked', async () => {
    const offline: DoctorFetch = () =>
      Promise.reject(
        new TypeError('fetch failed', {
          cause: new Error('getaddrinfo ENOTFOUND registry.npmjs.org'),
        }),
      );
    await expect(run(['doctor', '--updates'], offline)).resolves.toBe(1);
    expect(err).toBe(
      'pll doctor: could not ask the registry: fetch failed (getaddrinfo ENOTFOUND registry.npmjs.org)\n',
    );
    expect(out).toBe('');

    err = '';
    await expect(run(['doctor', '--updates'], registry({}, 503).fetchImpl)).resolves.toBe(1);
    expect(err).toBe(`pll doctor: could not ask the registry: ${TAGS_URL} answered 503\n`);
  });

  it.each([
    [['doctor', '--updates', 'https://example.com/']],
    [['doctor', '--updates', '--v3', './src']],
  ])('refuses %j: the check reads neither a URL nor source', async (argv) => {
    const { fetchImpl, calls } = registry({ latest: pkg.version });
    await expect(run(argv, fetchImpl)).resolves.toBe(1);
    expect(err).toBe(
      'pll doctor: --updates asks the registry and reads neither a URL nor source; run the checks one after the other\n',
    );
    expect(calls).toEqual([]);
  });

  it.each([
    [['doctor', '--updates', '--registry']],
    [['doctor', '--updates', '--registry', 'registry.npmjs.org']],
    [['doctor', '--updates', '--registry=file:///etc/npmrc']],
    [['doctor', '--updates', '--registry', '--json']],
  ])('refuses %j: --registry takes an http or https URL', async (argv) => {
    const { fetchImpl, calls } = registry({ latest: pkg.version });
    await expect(run(argv, fetchImpl)).resolves.toBe(1);
    expect(err).toBe(
      'pll doctor: --registry takes the URL of an npm registry, such as --registry https://registry.npmjs.org/\n',
    );
    expect(calls).toEqual([]);
  });

  it('refuses --registry without --updates, since nothing else asks a registry', async () => {
    const { fetchImpl, calls } = registry({ latest: pkg.version });
    await expect(
      run(
        ['doctor', 'https://example.com/', '--registry', 'https://mirror.example.com/'],
        fetchImpl,
      ),
    ).resolves.toBe(1);
    expect(err).toBe('pll doctor: --registry names the registry for --updates; add --updates\n');
    expect(calls).toEqual([]);
  });

  it('names the flag, what it sends, its exit code and an example in the help', async () => {
    await expect(run(['doctor', '--help'])).resolves.toBe(0);
    expect(out).toContain('  pll doctor --updates [--registry <url>] [--json]\n');
    expect(out).toContain(
      '                        One request that names the package and nothing of the\n' +
        '                        project. The package asks for this nowhere else: no\n' +
        '                        build, server or page of it looks for updates.\n',
    );
    expect(out).toContain(
      '  4  with --updates, the registry holds a newer version than the installed one\n',
    );
    expect(out).toContain('  pll doctor --updates\n');
  });
});
