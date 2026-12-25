import { arrayMove, clamp, dropIndexFromPointer, moveItem, normalizePositions, type PositionedItem } from "@/lib/reorder";

const items = (spec: Record<string, string[]>): PositionedItem[] =>
  Object.entries(spec).flatMap(([containerId, ids]) => ids.map((id, position) => ({ id, containerId, position })));

/** Apply updates and return the resulting ordering per container. */
function layout(all: PositionedItem[], updates: ReturnType<typeof moveItem>) {
  const byId = new Map(updates.map((u) => [u.id, u]));
  const next = all.map((i) => byId.get(i.id) ?? i);
  const out: Record<string, string[]> = {};
  for (const i of [...next].sort((a, b) => a.position - b.position)) (out[i.containerId] ??= []).push(i.id);
  return out;
}

describe("clamp", () => {
  it("bounds a number", () => {
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(2, 0, 3)).toBe(2);
  });
});

describe("arrayMove", () => {
  it("moves forward and backward without mutating input", () => {
    const list = ["a", "b", "c", "d"];
    expect(arrayMove(list, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(arrayMove(list, 3, 0)).toEqual(["d", "a", "b", "c"]);
    expect(list).toEqual(["a", "b", "c", "d"]);
  });

  it("clamps out-of-range targets and ignores bad sources", () => {
    expect(arrayMove(["a", "b"], 0, 99)).toEqual(["b", "a"]);
    expect(arrayMove(["a", "b"], 5, 0)).toEqual(["a", "b"]);
  });
});

describe("moveItem", () => {
  const all = items({ todo: ["a", "b", "c"], done: ["x", "y"] });

  it("reorders within the same column", () => {
    const updates = moveItem(all, "a", "todo", 2);
    expect(layout(all, updates)).toEqual({ todo: ["b", "c", "a"], done: ["x", "y"] });
    // every card in the column shifted
    expect(updates.map((u) => u.id).sort()).toEqual(["a", "b", "c"]);
  });

  it("moves across columns and renumbers both columns densely", () => {
    const updates = moveItem(all, "b", "done", 1);
    expect(layout(all, updates)).toEqual({ todo: ["a", "c"], done: ["x", "b", "y"] });
    const c = updates.find((u) => u.id === "c");
    expect(c).toEqual({ id: "c", containerId: "todo", position: 1 });
  });

  it("appends when the index is past the end", () => {
    const updates = moveItem(all, "a", "done", 999);
    expect(layout(all, updates)).toEqual({ todo: ["b", "c"], done: ["x", "y", "a"] });
  });

  it("moves into an empty column", () => {
    const updates = moveItem(all, "c", "empty", 0);
    expect(updates).toEqual([{ id: "c", containerId: "empty", position: 0 }]);
  });

  it("returns no updates for a no-op move", () => {
    expect(moveItem(all, "b", "todo", 1)).toEqual([]);
  });

  it("only returns changed items", () => {
    const updates = moveItem(all, "c", "done", 2);
    expect(updates).toEqual([{ id: "c", containerId: "done", position: 2 }]);
  });

  it("is robust to sparse/unsorted positions", () => {
    const sparse: PositionedItem[] = [
      { id: "b", containerId: "todo", position: 10 },
      { id: "a", containerId: "todo", position: 3 },
      { id: "c", containerId: "todo", position: 42 },
    ];
    const updates = moveItem(sparse, "c", "todo", 0);
    expect(layout(sparse, updates)).toEqual({ todo: ["c", "a", "b"] });
  });

  it("throws for an unknown item", () => {
    expect(() => moveItem(all, "nope", "todo", 0)).toThrow(/not found/);
  });
});

describe("normalizePositions", () => {
  it("compacts positions in order", () => {
    expect(
      normalizePositions([
        { id: "a", position: 5 },
        { id: "b", position: 1 },
        { id: "c", position: 9 },
      ]),
    ).toEqual([
      { id: "b", position: 0 },
      { id: "a", position: 1 },
      { id: "c", position: 2 },
    ]);
  });
});

describe("dropIndexFromPointer", () => {
  const mids = [100, 200, 300];
  it("finds the slot above the first card whose midpoint is below the pointer", () => {
    expect(dropIndexFromPointer(mids, 50)).toBe(0);
    expect(dropIndexFromPointer(mids, 150)).toBe(1);
    expect(dropIndexFromPointer(mids, 250)).toBe(2);
  });
  it("returns the end slot below the last card or for empty columns", () => {
    expect(dropIndexFromPointer(mids, 350)).toBe(3);
    expect(dropIndexFromPointer([], 10)).toBe(0);
  });
});
