"use client";

import { useEffect, useState } from "react";

interface Props {
  card: { id: string; title: string; description: string; columnId: string };
  columns: { id: string; title: string }[];
  onClose: () => void;
  onSave: (patch: { title: string; description: string; columnId: string }) => void;
  onDelete: () => void;
}

export function CardModal({ card, columns, onClose, onSave, onDelete }: Props) {
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description);
  const [columnId, setColumnId] = useState(card.columnId);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-modal-title"
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 id="card-modal-title" className="mb-4 text-lg font-semibold">
          Edit card
        </h2>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            onSave({ title: title.trim(), description: description.trim(), columnId });
          }}
        >
          <div>
            <label className="label" htmlFor="card-title">
              Title
            </label>
            <input id="card-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required />
          </div>
          <div>
            <label className="label" htmlFor="card-description">
              Description
            </label>
            <textarea
              id="card-description"
              className="input"
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              placeholder="Add more detail..."
            />
          </div>
          <div>
            <label className="label" htmlFor="card-column">
              Column
            </label>
            <select id="card-column" className="input" value={columnId} onChange={(e) => setColumnId(e.target.value)}>
              {columns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-between pt-2">
            <button type="button" className="btn-danger" onClick={onDelete}>
              Delete card
            </button>
            <div className="flex gap-2">
              <button type="button" className="btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Save
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
