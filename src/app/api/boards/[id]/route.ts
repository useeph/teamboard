import { NextResponse } from "next/server";
import { type IdParams, loadBoardForUser, parseBody, requireUser, route, socketIdFrom } from "@/lib/api";
import { getBoardDetail } from "@/lib/boards";
import { prisma } from "@/lib/prisma";
import { emitBoardEvent } from "@/lib/realtime";
import { boardUpdateSchema } from "@/lib/validation";

export const GET = route<IdParams>(async (_req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  await loadBoardForUser(id, user.sub);
  return NextResponse.json({ board: await getBoardDetail(id) });
});

export const PATCH = route<IdParams>(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  await loadBoardForUser(id, user.sub, { owner: true });
  const { title } = await parseBody(req, boardUpdateSchema);
  const board = await prisma.board.update({ where: { id }, data: { title }, select: { id: true, title: true } });
  emitBoardEvent(id, { type: "board.updated" }, socketIdFrom(req));
  return NextResponse.json({ board });
});

export const DELETE = route<IdParams>(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  await loadBoardForUser(id, user.sub, { owner: true });
  await prisma.board.delete({ where: { id } });
  emitBoardEvent(id, { type: "board.deleted" }, socketIdFrom(req));
  return new NextResponse(null, { status: 204 });
});
