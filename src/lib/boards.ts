import { prisma } from "./prisma";

export async function getBoardDetail(boardId: string) {
  return prisma.board.findUnique({
    where: { id: boardId },
    select: {
      id: true,
      title: true,
      ownerId: true,
      owner: { select: { id: true, name: true, email: true } },
      members: { select: { userId: true, user: { select: { id: true, name: true, email: true } } } },
      columns: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          title: true,
          position: true,
          cards: {
            orderBy: { position: "asc" },
            select: { id: true, title: true, description: true, position: true, columnId: true },
          },
        },
      },
    },
  });
}

export type BoardDetail = NonNullable<Awaited<ReturnType<typeof getBoardDetail>>>;

export async function listBoardsForUser(userId: string) {
  const boards = await prisma.board.findMany({
    where: { OR: [{ ownerId: userId }, { members: { some: { userId } } }] },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      ownerId: true,
      updatedAt: true,
      owner: { select: { name: true } },
      _count: { select: { columns: true, members: true } },
      columns: { select: { _count: { select: { cards: true } } } },
    },
  });
  return boards.map(({ columns, ...b }) => ({
    ...b,
    cardCount: columns.reduce((sum, c) => sum + c._count.cards, 0),
  }));
}

export type BoardSummary = Awaited<ReturnType<typeof listBoardsForUser>>[number];

export const DEFAULT_COLUMNS = ["To Do", "In Progress", "Done"];

/** Touch the board so it floats to the top of the list. */
export function touchBoard(boardId: string) {
  return prisma.board.update({ where: { id: boardId }, data: { updatedAt: new Date() }, select: { id: true } });
}
