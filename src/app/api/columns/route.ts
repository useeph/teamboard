import { NextResponse } from "next/server";
import { loadBoardForUser, parseBody, requireUser, route, socketIdFrom } from "@/lib/api";
import { touchBoard } from "@/lib/boards";
import { prisma } from "@/lib/prisma";
import { emitBoardEvent } from "@/lib/realtime";
import { columnCreateSchema } from "@/lib/validation";

export const POST = route(async (req) => {
  const user = await requireUser();
  const { boardId, title } = await parseBody(req, columnCreateSchema);
  await loadBoardForUser(boardId, user.sub);

  const column = await prisma.$transaction(async (tx) => {
    const count = await tx.column.count({ where: { boardId } });
    return tx.column.create({ data: { boardId, title, position: count }, select: { id: true, title: true, position: true } });
  });
  await touchBoard(boardId);
  emitBoardEvent(boardId, { type: "column.created", columnId: column.id }, socketIdFrom(req));
  return NextResponse.json({ column: { ...column, cards: [] } }, { status: 201 });
});
