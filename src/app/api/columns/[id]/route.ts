import { NextResponse } from "next/server";
import { type IdParams, loadColumnForUser, parseBody, requireUser, route, socketIdFrom } from "@/lib/api";
import { touchBoard } from "@/lib/boards";
import { prisma } from "@/lib/prisma";
import { emitBoardEvent } from "@/lib/realtime";
import { arrayMove, normalizePositions } from "@/lib/reorder";
import { columnUpdateSchema } from "@/lib/validation";

export const PATCH = route<IdParams>(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const column = await loadColumnForUser(id, user.sub);
  const { title, position } = await parseBody(req, columnUpdateSchema);

  await prisma.$transaction(async (tx) => {
    if (title !== undefined) await tx.column.update({ where: { id }, data: { title } });
    if (position !== undefined) {
      const siblings = await tx.column.findMany({
        where: { boardId: column.boardId },
        orderBy: { position: "asc" },
        select: { id: true, position: true },
      });
      const from = siblings.findIndex((c) => c.id === id);
      const ordered = arrayMove(siblings, from, position).map((c, i) => ({ ...c, position: i }));
      const changed = normalizePositions(ordered).filter(
        (u) => siblings.find((s) => s.id === u.id)!.position !== u.position,
      );
      for (const u of changed) await tx.column.update({ where: { id: u.id }, data: { position: u.position } });
    }
  });

  await touchBoard(column.boardId);
  emitBoardEvent(column.boardId, { type: "column.updated", columnId: id }, socketIdFrom(req));
  return NextResponse.json({ ok: true });
});

export const DELETE = route<IdParams>(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const column = await loadColumnForUser(id, user.sub);

  await prisma.$transaction(async (tx) => {
    await tx.column.delete({ where: { id } });
    const rest = await tx.column.findMany({ where: { boardId: column.boardId }, select: { id: true, position: true } });
    for (const u of normalizePositions(rest)) {
      await tx.column.update({ where: { id: u.id }, data: { position: u.position } });
    }
  });

  await touchBoard(column.boardId);
  emitBoardEvent(column.boardId, { type: "column.deleted", columnId: id }, socketIdFrom(req));
  return new NextResponse(null, { status: 204 });
});
