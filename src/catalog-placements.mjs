// Selected placement: a short edge tab, with no full-height collapsed rail.
export const CATALOG_PLACEMENT = 3;

export function catalogChevronPath(open) {
  return open ? 'm6 7 5 5-5 5m7-10 5 5-5 5' : 'm18 7-5 5 5 5M11 7l-5 5 5 5';
}

export function catalogIsModal(viewportWidth) {
  return viewportWidth <= 1200;
}

export function measureCatalogPlacement({ slot, workspace, inventory, viewport, docked = false }) {
  const left = Math.max(8, Math.min(slot.left, viewport.width - 52));
  const top = slot.top;
  const headerPadding = Math.max(64, workspace.right - left + 12);
  const headerMinHeight = docked ? Math.max(68, top - inventory.top + 56) : 68;
  return { left, top, frameTop: Math.max(4, top - 12), frameRight: Math.max(8, viewport.width - workspace.right), frameBottom: 16, headerPadding, headerMinHeight };
}
