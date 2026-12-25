import { NextResponse } from "next/server";
import { loadColumnForUser, parseBody, requireUser, route, socketIdFrom } from "@/lib/api";
import { touchBoard } from "@/lib/boards";
import { prisma } from "@/lib/prisma";
import { emitBoardEvent } from "@/lib/realtime";
import { cardCreateSchema } from "@/lib/validation";

export const POST = route(async (req) => {
  const user = await requireUser();
  const { columnId, title, description } = await parseBody(req, cardCreateSchema);
  const column = await loadColumnForUser(columnId, user.sub);

  const card = await prisma.$transaction(async (tx) => {
    const count = await tx.card.count({ where: { columnId } });
    return tx.card.create({
      data: { columnId, title, description, position: count },
      select: { id: true, title: true, description: true, position: true, columnId: true },
    });
  });
  await touchBoard(column.boardId);
  emitBoardEvent(column.boardId, { type: "card.created", cardId: card.id }, socketIdFrom(req));
  return NextResponse.json({ card }, { status: 201 });
});
