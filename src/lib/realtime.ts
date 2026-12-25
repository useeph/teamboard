import type { Server } from "socket.io";

/**
 * The custom server (server.ts) stores the Socket.IO instance on globalThis.
 * Route handlers run in the same Node process, so they can broadcast directly.
 */
const g = globalThis as unknown as { __io?: Server };

export function setIo(io: Server) {
  g.__io = io;
}

export function boardRoom(boardId: string) {
  return `board:${boardId}`;
}

export type BoardEvent =
  | { type: "board.updated" }
  | { type: "board.deleted" }
  | { type: "column.created" | "column.updated" | "column.deleted"; columnId: string }
  | { type: "card.created" | "card.updated" | "card.deleted" | "card.moved"; cardId: string };

export function emitBoardEvent(boardId: string, event: BoardEvent, originSocketId?: string | null) {
  const io = g.__io;
  if (!io) return; // e.g. plain `next dev` without the custom server
  const room = io.to(boardRoom(boardId));
  (originSocketId ? room.except(originSocketId) : room).emit("board:event", { boardId, ...event });
}
