import { stand } from './app-imports.ts';
import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

/** What the stand-ins answer, and how many times the database was asked. */
const world = { on: 'true' as string | null, down: false, draft: null as object | null, asked: 0 };
(globalThis as unknown as { world: typeof world }).world = world;

stand(
  '@/lib/db',
  `const w = globalThis.world;
   export const schema = { siteContent: { data: 'data', id: 'id' } };
   const where = async () => { w.asked++; const on = w.on; await new Promise((r) => setImmediate(r)); if (w.down) throw new Error('down'); return [{ on }]; };
   export const getDb = async () => ({ select: () => ({ from: () => ({ where }) }) });`,
);
stand('drizzle-orm', 'export const eq = () => 0; export const sql = () => 0;');
stand('@/lib/site-draft', 'export const draftContent = async () => globalThis.world.draft;');

const { NextRequest } = await import('next/server.js');
const { isExpressive, interfaceSaved } = await import('../src/lib/site-interface.ts');
const { default: proxy, config } = await import('../src/proxy.ts');

const store = globalThis as unknown as { __mgInterface?: unknown };
beforeEach(() => {
  store.__mgInterface = undefined;
  Object.assign(world, { on: 'true', down: false, draft: null, asked: 0 });
});

const go = async (path: string) => {
  const res = await proxy(new NextRequest(`http://site.test${path}`));
  const to = res.headers.get('x-middleware-rewrite');
  return { to: to && to.replace('http://site.test', ''), location: res.headers.get('location'), next: res.headers.get('x-middleware-next') };
};

test('visits that come together ask once, and a moment later it is asked again', async () => {
  mock.timers.enable({ apis: ['Date'], now: 1e6 });
  try {
    assert.deepEqual(await Promise.all([isExpressive(), isExpressive(), isExpressive()]), [true, true, true]);
    assert.equal(world.asked, 1);
    world.on = null;
    assert.equal(await isExpressive(), true);
    mock.timers.tick(3001);
    assert.equal(await isExpressive(), false);
    assert.equal(world.asked, 2);
  } finally {
    mock.timers.reset();
  }
});

test('publishing counts from the next visit, even with an older question on its way', async () => {
  const before = isExpressive();
  interfaceSaved(false);
  assert.equal(await isExpressive(), false);
  await before;
  assert.equal(await isExpressive(), false);
  interfaceSaved(true);
  assert.equal(await isExpressive(), true);
});

test('without a database it is the original, and it is asked again when it comes back', async () => {
  const quiet = mock.method(console, 'error', () => {});
  world.down = true;
  assert.equal(await isExpressive(), false);
  world.down = false;
  assert.equal(await isExpressive(), true);
  quiet.mock.restore();
});

test('the preview goes by what is being edited, and changes nothing for the rest', async () => {
  world.draft = { ui: {} };
  assert.equal(await isExpressive(), false);
  world.draft = null;
  assert.equal(await isExpressive(), true);
  world.on = null;
  store.__mgInterface = undefined;
  world.draft = { ui: { expressive: true } };
  assert.equal(await isExpressive(), true);
  world.draft = null;
  assert.equal(await isExpressive(), false);
});

test('the same address goes to one tree of pages or the other', async () => {
  assert.equal((await go('/')).to, '/expressive/es');
  assert.equal((await go('/en/about?x=1')).to, '/expressive/en/about?x=1');
  assert.deepEqual(await go('/services/weddings'), { to: '/expressive/es/services/weddings', location: null, next: null });
  interfaceSaved(false);
  assert.equal((await go('/')).to, '/es');
  assert.doesNotMatch((await go('/en/about')).to ?? '', /expressive/);
});

test('the folder of the second interface is not an address', async () => {
  const pages = /^\/expressive\/(es|en)(\/(about|access|gallery|portfolio|quote|services|terms).*)?$/;
  for (const on of [true, false]) {
    interfaceSaved(on);
    for (const path of ['/expressive', '/expressive/es', '/expressive/en/about', '/en/expressive/es', '/es/expressive/es', '/expressive/es/gallery/x', '/%65xpressive/es']) {
      const r = await go(path);
      // without a rewrite it stays at its own address
      if (!r.location) assert.doesNotMatch(r.to ?? path, pages);
      else assert.doesNotMatch(new URL(r.location).pathname, /^\/(es|en)?\/?$/);
    }
  }
  // it can't go around this either: an address with a dot skips the first matcher
  assert.ok(config.matcher.includes('/expressive/:path*'));
});
