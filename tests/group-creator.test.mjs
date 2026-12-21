import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = (name) => readFile(new URL(`../src/${name}`, import.meta.url), 'utf8');

test('group creation has no comparison registry or selector after choosing action right', async () => {
  const helpers = await import('../src/group-creator.mjs');
  assert.deepEqual(Object.keys(helpers), ['normalizeGroupName']);
  const main = await source('main.jsx');
  assert.ok(!main.includes('group-variant-picker'));
  assert.ok(!main.includes('groupCreateVariant'));
  assert.ok(main.includes('<GroupCreator onCreate={addGroup} />'));
});

test('the chosen right action opens the shared native modal instead of an anchored popover', async () => {
  const component = await source('GroupCreator.jsx');
  const css = await source('group-creator.css');
  assert.ok(component.includes('className="group-creator group-creator--right"'));
  assert.ok(component.includes('Добавить группу'));
  assert.ok(!component.includes('presentation'));
  assert.ok(!component.includes('variant'));
  assert.ok(component.includes('<CreatorDialog'));
  assert.ok(component.includes('aria-haspopup="dialog"'));
  assert.ok(!component.includes('group-create-popover'));
  assert.ok(!component.includes('ResizeObserver'));
  assert.ok(!css.includes('group-create-popover'));
  assert.ok(!css.includes('group-variant-picker'));
  assert.deepEqual([...css.matchAll(/\.group-creator--([a-z-]+)/g)].map(m=>m[1]), ['right']);
});

test('group names reject blank values without changing meaningful characters', async () => {
  const { normalizeGroupName } = await import('../src/group-creator.mjs');
  for (const value of ['', '   ', null, undefined, {}]) assert.equal(normalizeGroupName(value), '');
  assert.equal(normalizeGroupName('  Овощи <свежие> & ягоды  '), 'Овощи <свежие> & ягоды');
  assert.equal(normalizeGroupName('Овощи  1'), 'Овощи  1');
});
