import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('header omits the Warehouse Tool eyebrow while preserving inventory title and date', async () => {
  const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');
  assert.ok(!main.includes('WAREHOUSE TOOL'));
  assert.ok(main.includes('<h1>Инвентаризация</h1>'));
  assert.ok(main.includes('<span className="today-label">{TODAY_LABEL}</span>'));
});

test('removes the local-work footer without leaving an empty footer element', async () => {
  const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');
  assert.ok(!main.includes('Локальная работа · ассортимент и инвентаризация остаются в браузере'));
  assert.ok(!main.includes('<footer className="privacy-note">'));
});
