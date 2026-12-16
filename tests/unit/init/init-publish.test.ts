/**
 * `pll init` publishes a file only whole: a write that fails halfway leaves
 * nothing at the file's path, so a second run does not take the part for the
 * project's own file and writes it in full.
 */
import * as fs from 'node:fs';
import type * as Fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { applyInit, planInit } from '@/tools/init/init';

vi.mock('node:fs', async (importOriginal) => {
  const real = await importOriginal<typeof Fs>();
  const writeFileSync = vi.fn(real.writeFileSync);
  const rmSync = vi.fn(real.rmSync);
  return { ...real, writeFileSync, rmSync, default: { ...real, writeFileSync, rmSync } };
});

const README = fs.readFileSync('README.md', 'utf8');
let root = '';
afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

it('leaves no part of a file whose write failed, and writes it whole on the next run', () => {
  root = fs.mkdtempSync(join(tmpdir(), 'pll-init-'));
  fs.writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ dependencies: { astro: '^7.2.8', '@astrojs/node': '^10.0.0' } }),
  );
  const real = vi.mocked(fs.writeFileSync).getMockImplementation()!;
  vi.mocked(fs.writeFileSync).mockImplementationOnce((path, data, options) => {
    // The disk fills up after the first bytes.
    real(path, typeof data === 'string' ? data.slice(0, 12) : data, options);
    throw Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' });
  });
  expect(() => applyInit(root, planInit(root, 'astro', README))).toThrow('ENOSPC');
  expect(fs.readdirSync(root, { recursive: true }).sort()).toEqual(['package.json', 'src']);

  const plan = planInit(root, 'astro', README);
  expect(applyInit(root, plan)).toEqual(['src/live-preview.ts', 'astro.config.mjs']);
  for (const { file } of plan.files.filter((action) => action.kind === 'write')) {
    expect(fs.readFileSync(join(root, file.path), 'utf8')).toBe(file.content);
  }
});

it('names a file it placed whose draft beside it stays', () => {
  root = fs.mkdtempSync(join(tmpdir(), 'pll-init-'));
  fs.writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ dependencies: { astro: '^7.2.8', '@astrojs/node': '^10.0.0' } }),
  );
  const plan = planInit(root, 'astro', README);
  vi.mocked(fs.rmSync).mockImplementationOnce(() => {
    throw Object.assign(new Error('EBUSY: resource busy or locked, unlink'), { code: 'EBUSY' });
  });
  expect(() => applyInit(root, plan)).toThrow(
    /^EBUSY: resource busy or locked, unlink; written before it: src\/live-preview\.ts$/u,
  );
  const placed = plan.files.find((action) => action.file.path === 'src/live-preview.ts');
  expect(fs.readFileSync(join(root, 'src/live-preview.ts'), 'utf8')).toBe(placed!.file.content);
});
