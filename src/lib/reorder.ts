/**
 * Pure ordering helpers. Positions are dense integers (0..n-1) per container.
 * These functions never touch the database, which makes them easy to unit-test;
 * API routes apply the returned updates inside a transaction.
 */

export interface PositionedItem {
  id: string;
  containerId: string;
  position: number;
}

export interface PositionUpdate {
  id: string;
  containerId: string;
  position: number;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}

/** Move an element of an array from one index to another (returns a new array). */
export function arrayMove<T>(list: readonly T[], from: number, to: number): T[] {
  const copy = list.slice();
  if (from < 0 || from >= copy.length) return copy;
  const [item] = copy.splice(from, 1);
  copy.splice(clamp(to, 0, copy.length), 0, item);
  return copy;
}

function sortByPosition<T extends PositionedItem>(items: T[]): T[] {
  return items.slice().sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
}

/**
 * Move `itemId` to `toContainerId` at `toIndex` (index within the destination
 * list *after* the item has been removed from its source). Returns only the
 * items whose container or position actually changed.
 */
export function moveItem(
  items: readonly PositionedItem[],
  itemId: string,
  toContainerId: string,
  toIndex: number,
): PositionUpdate[] {
  const moving = items.find((i) => i.id === itemId);
  if (!moving) throw new Error(`Item ${itemId} not found`);

  const fromContainerId = moving.containerId;
  const source = sortByPosition(items.filter((i) => i.containerId === fromContainerId && i.id !== itemId));
  const target =
    fromContainerId === toContainerId
      ? source
      : sortByPosition(items.filter((i) => i.containerId === toContainerId));

  const index = clamp(toIndex, 0, target.length);
  const newTarget = target.slice();
  newTarget.splice(index, 0, { ...moving, containerId: toContainerId });

  const next = new Map<string, PositionUpdate>();
  if (fromContainerId !== toContainerId) {
    source.forEach((i, position) => next.set(i.id, { id: i.id, containerId: fromContainerId, position }));
  }
  newTarget.forEach((i, position) => next.set(i.id, { id: i.id, containerId: toContainerId, position }));

  const original = new Map(items.map((i) => [i.id, i]));
  return [...next.values()].filter((u) => {
    const o = original.get(u.id)!;
    return o.position !== u.position || o.containerId !== u.containerId;
  });
}

/** Renumber a list to dense positions 0..n-1 following its current order. */
export function normalizePositions<T extends { id: string; position: number }>(
  items: readonly T[],
): { id: string; position: number }[] {
  return items
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((i, position) => ({ id: i.id, position }));
}

/**
 * Client-side helper: given the vertical midpoints of the cards currently in a
 * column (excluding the dragged card) and the pointer Y, return the drop index.
 */
export function dropIndexFromPointer(midpoints: readonly number[], pointerY: number): number {
  const idx = midpoints.findIndex((mid) => pointerY < mid);
  return idx === -1 ? midpoints.length : idx;
}
