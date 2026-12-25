import { NextResponse } from "next/server";
import { type IdParams, loadCardForUser, parseBody, requireUser, route, socketIdFrom } from "@/lib/api";
import { touchBoard } from "@/lib/boards";
import { prisma } from "@/lib/prisma";
import { emitBoardEvent } from "@/lib/realtime";
import { normalizePositions } from "@/lib/reorder";
import { cardUpdateSchema } from "@/lib/validation";

export const PATCH = route<IdParams>(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const existing = await loadCardForUser(id, user.sub);
  const data = await parseBody(req, cardUpdateSchema);

  const card = await prisma.card.update({
    where: { id },
    data,
    select: { id: true, title: true, description: true, position: true, columnId: true },
  });
  await touchBoard(existing.column.boardId);
  emitBoardEvent(existing.column.boardId, { type: "card.updated", cardId: id }, socketIdFrom(req));
  return NextResponse.json({ card });
});

export const DELETE = route<IdParams>(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const existing = await loadCardForUser(id, user.sub);

  await prisma.$transaction(async (tx) => {
    await tx.card.delete({ where: { id } });
    const rest = await tx.card.findMany({ where: { columnId: existing.columnId }, select: { id: true, position: true } });
    for (const u of normalizePositions(rest)) {
      await tx.card.update({ where: { id: u.id }, data: { position: u.position } });
    }
  });
  await touchBoard(existing.column.boardId);
  emitBoardEvent(existing.column.boardId, { type: "card.deleted", cardId: id }, socketIdFrom(req));
  return new NextResponse(null, { status: 204 });
});
