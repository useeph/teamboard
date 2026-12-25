"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { BoardDetail } from "@/lib/boards";
import { dropIndexFromPointer, moveItem } from "@/lib/reorder";
import { AppHeader } from "./AppHeader";
import { CardModal } from "./CardModal";

type Column = BoardDetail["columns"][number];
type Card = Column["cards"][number];

interface DropTarget {
  columnId: string;
  index: number;
}

/** Apply a card move locally (optimistic update) using the same pure helper as the server. */
function applyMove(board: BoardDetail, cardId: string, toColumnId: string, toIndex: number): BoardDetail {
  const all = board.columns.flatMap((c) => c.cards);
  const updates = moveItem(
    all.map((c) => ({ id: c.id, containerId: c.columnId, position: c.position })),
    cardId,
    toColumnId,
    toIndex,
  );
  const byId = new Map(updates.map((u) => [u.id, u]));
  const moved = all.map((c) => {
    const u = byId.get(c.id);
    return u ? { ...c, columnId: u.containerId, position: u.position } : c;
  });
  return {
    ...board,
    columns: board.columns.map((col) => ({
      ...col,
      cards: moved.filter((c) => c.columnId === col.id).sort((a, b) => a.position - b.position),
    })),
  };
}

export function BoardView({ initialBoard, user }: { initialBoard: BoardDetail; user: { id: string; name: string } }) {
  const router = useRouter();
  const [board, setBoard] = useState(initialBoard);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const [editing, setEditing] = useState<Card | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const isOwner = board.ownerId === user.id;

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/boards/${initialBoard.id}`, { cache: "no-store" });
    if (res.status === 404) {
      router.replace("/boards");
      return;
    }
    if (res.ok) setBoard((await res.json()).board);
  }, [initialBoard.id, router]);

  const api = useCallback(
    async (url: string, method: string, body?: unknown) => {
      setError(null);
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(socketRef.current?.id ? { "x-socket-id": socketRef.current.id } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? `Request failed (${res.status})`);
        await refresh();
        return null;
      }
      return res.status === 204 ? {} : res.json();
    },
    [refresh],
  );

  // Live updates: join the board room and refetch whenever someone else changes it.
  useEffect(() => {
    const socket = io({ path: "/socket.io", withCredentials: true });
    socketRef.current = socket;
    socket.on("connect", () => {
      setConnected(true);
      socket.emit("board:join", initialBoard.id);
      void refresh(); // catch up on anything missed while disconnected
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("board:event", (evt: { type: string }) => {
      if (evt.type === "board.deleted") router.replace("/boards");
      else void refresh();
    });
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [initialBoard.id, refresh, router]);

  async function addColumn(title: string) {
    const data = await api("/api/columns", "POST", { boardId: board.id, title });
    if (data) setBoard((b) => ({ ...b, columns: [...b.columns, data.column] }));
  }

  async function renameColumn(id: string, title: string) {
    setBoard((b) => ({ ...b, columns: b.columns.map((c) => (c.id === id ? { ...c, title } : c)) }));
    await api(`/api/columns/${id}`, "PATCH", { title });
  }

  async function deleteColumn(col: Column) {
    if (col.cards.length > 0 && !confirm(`Delete "${col.title}" and its ${col.cards.length} card(s)?`)) return;
    setBoard((b) => ({ ...b, columns: b.columns.filter((c) => c.id !== col.id) }));
    await api(`/api/columns/${col.id}`, "DELETE");
  }

  async function addCard(columnId: string, title: string) {
    const data = await api("/api/cards", "POST", { columnId, title });
    if (data)
      setBoard((b) => ({
        ...b,
        columns: b.columns.map((c) => (c.id === columnId ? { ...c, cards: [...c.cards, data.card] } : c)),
      }));
  }

  async function updateCard(card: Card, patch: { title: string; description: string; columnId: string }) {
    if (patch.title !== card.title || patch.description !== card.description) {
      const data = await api(`/api/cards/${card.id}`, "PATCH", { title: patch.title, description: patch.description });
      if (!data) return;
      setBoard((b) => ({
        ...b,
        columns: b.columns.map((c) => ({
          ...c,
          cards: c.cards.map((x) => (x.id === card.id ? { ...x, ...data.card } : x)),
        })),
      }));
    }
    if (patch.columnId !== card.columnId) {
      const target = board.columns.find((c) => c.id === patch.columnId);
      await moveCard(card.id, patch.columnId, target?.cards.length ?? 0);
    }
  }

  async function deleteCard(card: Card) {
    setBoard((b) => ({
      ...b,
      columns: b.columns.map((c) => ({ ...c, cards: c.cards.filter((x) => x.id !== card.id) })),
    }));
    await api(`/api/cards/${card.id}`, "DELETE");
  }

  async function moveCard(cardId: string, toColumnId: string, toIndex: number) {
    setBoard((b) => applyMove(b, cardId, toColumnId, toIndex));
    await api(`/api/cards/${cardId}/move`, "POST", { toColumnId, toIndex });
  }

  async function renameBoard() {
    const title = prompt("Rename board", board.title)?.trim();
    if (!title || title === board.title) return;
    setBoard((b) => ({ ...b, title }));
    await api(`/api/boards/${board.id}`, "PATCH", { title });
  }

  async function deleteBoard() {
    if (!confirm(`Delete board "${board.title}"? This cannot be undone.`)) return;
    const ok = await api(`/api/boards/${board.id}`, "DELETE");
    if (ok) router.replace("/boards");
  }

  async function share() {
    const email = prompt("Share with (email of a registered user)")?.trim();
    if (!email) return;
    const data = await api(`/api/boards/${board.id}/members`, "POST", { email });
    if (data) await refresh();
  }

  function onColumnDragOver(e: React.DragEvent<HTMLElement>, columnId: string) {
    if (!dragging) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const cards = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("[data-card-id]")).filter(
      (el) => el.dataset.cardId !== dragging,
    );
    const midpoints = cards.map((el) => {
      const r = el.getBoundingClientRect();
      return r.top + r.height / 2;
    });
    const index = dropIndexFromPointer(midpoints, e.clientY);
    if (dropTarget?.columnId !== columnId || dropTarget.index !== index) setDropTarget({ columnId, index });
  }

  function onColumnDrop(e: React.DragEvent<HTMLElement>, columnId: string) {
    e.preventDefault();
    const cardId = dragging ?? e.dataTransfer.getData("text/plain");
    const index = dropTarget?.columnId === columnId ? dropTarget.index : Number.MAX_SAFE_INTEGER;
    setDragging(null);
    setDropTarget(null);
    if (cardId) void moveCard(cardId, columnId, index);
  }

  const collaborators = [board.owner, ...board.members.map((m) => m.user)];

  return (
    <div className="flex h-screen flex-col">
      <AppHeader userName={user.name}>
        <Link href="/boards" className="btn-ghost hidden px-2 sm:inline-flex" aria-label="Back to boards">
          ← Boards
        </Link>
        <h1 className="truncate text-lg font-semibold" data-testid="board-title">
          {board.title}
        </h1>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${
            connected ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
          }`}
          data-testid="live-status"
        >
          <span className={`h-1.5 w-1.5 rounded-full ${connected ? "bg-emerald-500" : "bg-slate-400"}`} />
          {connected ? "Live" : "Offline"}
        </span>
        <div className="ml-auto hidden -space-x-2 md:flex">
          {collaborators.map((u) => (
            <span
              key={u.id}
              title={`${u.name} (${u.email})`}
              className="grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-slate-200 text-xs font-semibold text-slate-700"
            >
              {u.name.slice(0, 1).toUpperCase()}
            </span>
          ))}
        </div>
        {isOwner && (
          <div className="flex gap-1">
            <button className="btn-ghost" onClick={share}>
              Share
            </button>
            <button className="btn-ghost" onClick={renameBoard}>
              Rename
            </button>
            <button className="btn-danger" onClick={deleteBoard}>
              Delete
            </button>
          </div>
        )}
      </AppHeader>

      {error && (
        <div role="alert" className="mx-4 mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:mx-6">
          {error}
        </div>
      )}

      <main className="flex flex-1 items-start gap-4 overflow-x-auto p-4 sm:p-6">
        {board.columns.map((col) => (
          <section
            key={col.id}
            data-testid="column"
            data-column-title={col.title}
            onDragOver={(e) => onColumnDragOver(e, col.id)}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropTarget(null);
            }}
            onDrop={(e) => onColumnDrop(e, col.id)}
            className={`flex max-h-full w-72 shrink-0 flex-col rounded-2xl border bg-slate-100/80 transition ${
              dropTarget?.columnId === col.id ? "border-indigo-300 bg-indigo-50/60" : "border-slate-200"
            }`}
          >
            <ColumnHeader col={col} onRename={renameColumn} onDelete={() => deleteColumn(col)} />
            <ol className="flex min-h-12 flex-col gap-2 overflow-y-auto px-3 pb-2">
              {col.cards.map((card, i) => (
                <li key={card.id} className="flex flex-col gap-2">
                  {dropTarget?.columnId === col.id && dropTarget.index === indexExcluding(col.cards, i, dragging) && card.id !== dragging && (
                    <DropLine />
                  )}
                  <article
                    data-testid="card"
                    data-card-id={card.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", card.id);
                      e.dataTransfer.effectAllowed = "move";
                      setDragging(card.id);
                    }}
                    onDragEnd={() => {
                      setDragging(null);
                      setDropTarget(null);
                    }}
                    onClick={() => setEditing(card)}
                    className={`cursor-grab rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-sm transition hover:border-indigo-300 hover:shadow active:cursor-grabbing ${
                      dragging === card.id ? "opacity-40" : ""
                    }`}
                  >
                    <p className="font-medium text-slate-800">{card.title}</p>
                    {card.description && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{card.description}</p>}
                  </article>
                </li>
              ))}
              {dropTarget?.columnId === col.id &&
                dropTarget.index >= col.cards.filter((c) => c.id !== dragging).length && <DropLine />}
            </ol>
            <AddCardForm onAdd={(title) => addCard(col.id, title)} />
          </section>
        ))}
        <AddColumnForm onAdd={addColumn} />
      </main>

      {editing && (
        <CardModal
          card={editing}
          columns={board.columns.map((c) => ({ id: c.id, title: c.title }))}
          onClose={() => setEditing(null)}
          onSave={async (patch) => {
            setEditing(null);
            await updateCard(editing, patch);
          }}
          onDelete={async () => {
            setEditing(null);
            await deleteCard(editing);
          }}
        />
      )}
    </div>
  );
}

/** Index of cards[i] in the list once the dragged card is removed. */
function indexExcluding(cards: Card[], i: number, draggingId: string | null): number {
  let idx = 0;
  for (let k = 0; k < i; k++) if (cards[k].id !== draggingId) idx++;
  return idx;
}

function DropLine() {
  return <div className="h-1 rounded-full bg-indigo-400" aria-hidden />;
}

function ColumnHeader({
  col,
  onRename,
  onDelete,
}: {
  col: Column;
  onRename: (id: string, title: string) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(col.title);

  return (
    <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-3">
      {editing ? (
        <form
          className="flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            setEditing(false);
            if (title.trim() && title.trim() !== col.title) onRename(col.id, title.trim());
          }}
        >
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => setEditing(false)}
            className="input py-1"
            maxLength={60}
          />
        </form>
      ) : (
        <button
          className="flex items-center gap-2 truncate text-left text-sm font-semibold text-slate-700"
          onClick={() => {
            setTitle(col.title);
            setEditing(true);
          }}
          title="Rename column"
        >
          {col.title}
          <span className="rounded-full bg-slate-200 px-2 text-xs font-medium text-slate-600">{col.cards.length}</span>
        </button>
      )}
      <button onClick={onDelete} className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-600" aria-label={`Delete column ${col.title}`}>
        ✕
      </button>
    </div>
  );
}

function AddCardForm({ onAdd }: { onAdd: (title: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="m-2 rounded-lg px-2 py-1.5 text-left text-sm text-slate-500 hover:bg-slate-200 hover:text-slate-800">
        + Add card
      </button>
    );

  return (
    <form
      className="space-y-2 p-3 pt-1"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim()) return;
        const t = title.trim();
        setTitle("");
        await onAdd(t);
      }}
    >
      <textarea
        autoFocus
        aria-label="Card title"
        placeholder="What needs to be done?"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
          if (e.key === "Escape") setOpen(false);
        }}
        className="input resize-none"
        rows={2}
        maxLength={200}
      />
      <div className="flex gap-2">
        <button type="submit" className="btn-primary py-1.5">
          Add card
        </button>
        <button type="button" className="btn-ghost py-1.5" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function AddColumnForm({ onAdd }: { onAdd: (title: string) => Promise<void> }) {
  const [title, setTitle] = useState("");
  return (
    <form
      className="w-72 shrink-0 rounded-2xl border-2 border-dashed border-slate-200 p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim()) return;
        const t = title.trim();
        setTitle("");
        await onAdd(t);
      }}
    >
      <input
        aria-label="New column title"
        placeholder="+ Add column"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="input border-transparent bg-transparent shadow-none focus:bg-white"
        maxLength={60}
      />
    </form>
  );
}
