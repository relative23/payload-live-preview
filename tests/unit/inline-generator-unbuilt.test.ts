/**
 * A checkout that bundles before `npm run build:runtime` has empty generated
 * sources. The generator names the one that is missing and the command that
 * writes it, rather than handing a page a script with no runtime in it. Each
 * case empties one module, so the guard ahead of it has run and passed.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

async function generatorWithout(module: string, name: string) {
  vi.resetModules();
  vi.doMock(module, async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    [name]: '',
  }));
  return import('@inline/generator');
}

const unbuilt = (artifact: string): Error =>
  new Error(`[live-preview] ${artifact} is empty. Run \`npm run build:runtime\` before bundling.`);

afterEach(() => {
  vi.doUnmock('@inline/runtime.generated');
  vi.doUnmock('@inline/fragment.generated');
  vi.doUnmock('@inline/route.generated');
  vi.doUnmock('@inline/loader.generated');
  vi.doUnmock('@inline/loader-react.generated');
  vi.doUnmock('@inline/auto-bind.generated');
  vi.doUnmock('@inline/hydration-react.generated');
  vi.doUnmock('@inline/hydration-vue.generated');
  vi.doUnmock('@inline/hydration-sveltekit.generated');
  vi.doUnmock('@inline/hydration-manual.generated');
});

describe('a generator whose sources were never built', () => {
  it('names the runtime', async () => {
    const { generateInlineScript } = await generatorWithout(
      '@inline/runtime.generated',
      'RUNTIME_SOURCE',
    );
    expect(() => generateInlineScript()).toThrow(unbuilt('runtime.generated.ts'));
  });

  it('names the fragment prelude', async () => {
    const { generateInlineScript } = await generatorWithout(
      '@inline/fragment.generated',
      'FRAGMENT_SOURCE',
    );
    expect(() => generateInlineScript({ fragmentEndpoint: '/payload/fragment' })).toThrow(
      unbuilt('fragment.generated.ts'),
    );
  });

  it('names the route prelude', async () => {
    const { generateInlineScript } = await generatorWithout(
      '@inline/route.generated',
      'ROUTE_SOURCE',
    );
    expect(() => generateInlineScript({ routeStrategy: true })).toThrow(
      unbuilt('route.generated.ts'),
    );
  });

  it('names the loader, and the one armed for React', async () => {
    const target = { runtimeSrc: '/_lp/runtime.js' };
    const plain = await generatorWithout('@inline/loader.generated', 'LOADER_SOURCE');
    expect(() => plain.generateLoaderScript({}, target)).toThrow(unbuilt('loader.generated.ts'));
    const react = await generatorWithout('@inline/loader-react.generated', 'LOADER_REACT_SOURCE');
    expect(() => react.generateLoaderScript({ hydration: 'react' }, target)).toThrow(
      unbuilt('loader-react.generated.ts'),
    );
  });

  it('names the auto-bind and hydration preludes', async () => {
    const autoBind = await generatorWithout('@inline/auto-bind.generated', 'AUTO_BIND_SOURCE');
    expect(() => autoBind.generateInlineScript({ autoBind: 'unique' })).toThrow(
      unbuilt('auto-bind.generated.ts'),
    );
    const reactHydration = await generatorWithout(
      '@inline/hydration-react.generated',
      'HYDRATION_REACT_SOURCE',
    );
    expect(() => reactHydration.generateInlineScript({ hydration: 'react' })).toThrow(
      unbuilt('hydration-react.generated.ts'),
    );
    const vueHydration = await generatorWithout(
      '@inline/hydration-vue.generated',
      'HYDRATION_VUE_SOURCE',
    );
    expect(() => vueHydration.generateInlineScript({ hydration: 'vue' })).toThrow(
      unbuilt('hydration-vue.generated.ts'),
    );
    const svelteHydration = await generatorWithout(
      '@inline/hydration-sveltekit.generated',
      'HYDRATION_SVELTEKIT_SOURCE',
    );
    expect(() => svelteHydration.generateInlineScript({ hydration: 'sveltekit' })).toThrow(
      unbuilt('hydration-sveltekit.generated.ts'),
    );
    const manualHydration = await generatorWithout(
      '@inline/hydration-manual.generated',
      'HYDRATION_MANUAL_SOURCE',
    );
    expect(() => manualHydration.generateInlineScript({ hydration: 'manual' })).toThrow(
      unbuilt('hydration-manual.generated.ts'),
    );
  });
});
