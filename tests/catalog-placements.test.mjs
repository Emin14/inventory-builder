import test from 'node:test';
import assert from 'node:assert/strict';

test('placement 3 and double chevrons are fixed without comparison metadata', async () => {
  const module = await import('../src/catalog-placements.mjs');
  assert.equal(module.CATALOG_PLACEMENT, 3);
  for (const key of ['CATALOG_PLACEMENTS','CATALOG_CLOSE_VARIANTS','CATALOG_TOGGLE_VARIANTS','CATALOG_DEFAULT_VARIANT']) assert.equal(key in module, false);
});

test('double chevrons point left to open and right to close', async () => {
  const { catalogChevronPath } = await import('../src/catalog-placements.mjs');
  assert.equal(catalogChevronPath(false), 'm18 7-5 5 5 5M11 7l-5 5 5 5');
  assert.equal(catalogChevronPath(true), 'm6 7 5 5-5 5m7-10 5 5-5 5');
});

test('only compact screens use a modal catalog, including the 1200px boundary', async () => {
  const { catalogIsModal } = await import('../src/catalog-placements.mjs');
  for (const width of [320, 402, 744, 768, 1024, 1133, 1200]) assert.equal(catalogIsModal(width), true);
  for (const width of [1201, 1280, 1440, 1920]) assert.equal(catalogIsModal(width), false);
});

test('the short edge tab stays anchored without reserving a full-height rail', async () => {
  const { measureCatalogPlacement } = await import('../src/catalog-placements.mjs');
  const workspace = { top: 100, right: 390 };
  const inventory = { top: 100 };
  const viewport = { width: 402, height: 874 };
  const input = { slot: { top: 112, left: 346 }, workspace, inventory, viewport };
  const corner = measureCatalogPlacement(input);
  assert.equal(corner.left, 346);
  assert.equal(corner.top, 112);
  assert.equal(corner.frameTop, 100);
  assert.equal(corner.frameRight, 12);
  assert.equal(corner.frameBottom, 16);
  assert.ok(corner.headerPadding >= workspace.right - corner.left + 12);
  const scrolled = measureCatalogPlacement({ ...input, slot: { top: -50, left: 346 } });
  assert.equal(scrolled.top, -50);
  const docked = measureCatalogPlacement({ ...input, docked: true });
  assert.equal(docked.headerMinHeight, 68);
});
