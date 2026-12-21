const locks = new WeakMap();

// Catalog drawers and their child dialogs can overlap and close in either order.
export function lockBodyScroll(body) {
  let entry = locks.get(body);
  if (!entry) {
    entry = { count: 0, overflow: body.style.overflow };
    locks.set(body, entry);
  }
  entry.count += 1;
  body.style.overflow = 'hidden';
  let released = false;
  return () => {
    if (released) return;
    released = true;
    entry.count -= 1;
    if (!entry.count) {
      body.style.overflow = entry.overflow;
      locks.delete(body);
    }
  };
}
