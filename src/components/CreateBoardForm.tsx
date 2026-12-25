"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function CreateBoardForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/boards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error ?? "Could not create board");
      router.push(`/boards/${data.board.id}`);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-1">
      <div className="flex gap-2">
        <input
          aria-label="New board title"
          placeholder="New board title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="input w-64"
          maxLength={100}
          required
        />
        <button type="submit" className="btn-primary whitespace-nowrap" disabled={pending}>
          Create board
        </button>
      </div>
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </form>
  );
}
