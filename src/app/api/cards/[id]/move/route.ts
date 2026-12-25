import { NextResponse } from "next/server";
import { type IdParams, loadCardForUser, parseBody, requireUser, route, socketIdFrom } from "@/lib/api";
import { HttpError } from "@/lib/authz";
import { touchBoard } from "@/lib/boards";
import { prisma } from "@/lib/prisma";
import { emitBoardEvent } from "@/lib/realtime";
import { moveItem } from "@/lib/reorder";
import { cardMoveSchema } from "@/lib/validation";

/** Move a card to another column and/or position (drag & drop). */
export const POST = route<IdParams>(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const card = await loadCardForUser(id, user.sub);
  const { toColumnId, toIndex } = await parseBody(req, cardMoveSchema);
  const boardId = card.column.boardId;

  const target = await prisma.column.findUnique({ where: { id: toColumnId }, select: { boardId: true } });
  // Cards can only move within the same board.
  if (!target || target.boardId !== boardId) throw new HttpError(400, "Target column is not on this board");

  const updates = await prisma.$transaction(async (tx) => {
    const cards = await tx.card.findMany({
      where: { columnId: { in: [card.columnId, toColumnId] } },
      select: { id: true, columnId: true, position: true },
    });
    const changes = moveItem(
      cards.map((c) => ({ id: c.id, containerId: c.columnId, position: c.position })),
      id,
      toColumnId,
      toIndex,
    );
    for (const u of changes) {
      await tx.card.update({ where: { id: u.id }, data: { columnId: u.containerId, position: u.position } });
    }
    return changes;
  });

  await touchBoard(boardId);
  emitBoardEvent(boardId, { type: "card.moved", cardId: id }, socketIdFrom(req));
  return NextResponse.json({ updates });
});
