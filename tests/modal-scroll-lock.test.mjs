import test from 'node:test';
import assert from 'node:assert/strict';
import { lockBodyScroll } from '../src/modal-scroll-lock.mjs';

test('nested catalog and creator release independently and restore original overflow', () => {
  const body = { style: { overflow: 'auto' } };
  const catalog = lockBodyScroll(body);
  const creator = lockBodyScroll(body);
  assert.equal(body.style.overflow, 'hidden');
  catalog(); // Rotation from compact catalog to desktop while the creator is open.
  assert.equal(body.style.overflow, 'hidden');
  creator();
  assert.equal(body.style.overflow, 'auto');
  creator(); // Cleanup is idempotent.
  assert.equal(body.style.overflow, 'auto');
  const next = lockBodyScroll(body);
  next();
  assert.equal(body.style.overflow, 'auto');
});
