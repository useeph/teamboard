import { NextResponse } from "next/server";
import { type IdParams, loadBoardForUser, parseBody, requireUser, route, socketIdFrom } from "@/lib/api";
import { HttpError } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { emitBoardEvent } from "@/lib/realtime";
import { memberAddSchema } from "@/lib/validation";

/** Share a board with another registered user (owner only). */
export const POST = route<IdParams>(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const board = await loadBoardForUser(id, user.sub, { owner: true });
  const { email } = await parseBody(req, memberAddSchema);

  const invitee = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true } });
  if (!invitee) throw new HttpError(404, "No user with that email");
  if (invitee.id === board.ownerId) throw new HttpError(400, "You already own this board");

  await prisma.boardMember.upsert({
    where: { boardId_userId: { boardId: id, userId: invitee.id } },
    create: { boardId: id, userId: invitee.id },
    update: {},
  });
  emitBoardEvent(id, { type: "board.updated" }, socketIdFrom(req));
  return NextResponse.json({ member: invitee }, { status: 201 });
});
