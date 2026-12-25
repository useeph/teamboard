import { NextResponse } from "next/server";
import { parseBody, requireUser, route } from "@/lib/api";
import { DEFAULT_COLUMNS, listBoardsForUser } from "@/lib/boards";
import { prisma } from "@/lib/prisma";
import { boardCreateSchema } from "@/lib/validation";

export const GET = route(async () => {
  const user = await requireUser();
  return NextResponse.json({ boards: await listBoardsForUser(user.sub) });
});

export const POST = route(async (req) => {
  const user = await requireUser();
  const { title, withDefaultColumns } = await parseBody(req, boardCreateSchema);

  const board = await prisma.board.create({
    data: {
      title,
      ownerId: user.sub,
      columns: withDefaultColumns
        ? { create: DEFAULT_COLUMNS.map((t, position) => ({ title: t, position })) }
        : undefined,
    },
    select: { id: true, title: true },
  });
  return NextResponse.json({ board }, { status: 201 });
});
