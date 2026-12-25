import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ZodError, type ZodType, type ZodTypeDef } from "zod";
import { HttpError, assertBoardAccess, assertBoardOwner } from "./authz";
import { prisma } from "./prisma";
import { SESSION_COOKIE, verifySession, type SessionPayload } from "./session";

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

export async function requireUser(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new HttpError(401, "Not authenticated");
  // Make sure the user still exists (e.g. after a DB reset).
  const exists = await prisma.user.findUnique({ where: { id: session.sub }, select: { id: true } });
  if (!exists) throw new HttpError(401, "Not authenticated");
  return session;
}

export async function parseBody<T>(req: Request, schema: ZodType<T, ZodTypeDef, unknown>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
  return schema.parse(json);
}

export function socketIdFrom(req: Request): string | null {
  return req.headers.get("x-socket-id");
}

const boardAccessSelect = { ownerId: true, members: { select: { userId: true } } } as const;

export async function loadBoardForUser(boardId: string, userId: string, opts: { owner?: boolean } = {}) {
  const board = await prisma.board.findUnique({ where: { id: boardId }, select: { id: true, ...boardAccessSelect } });
  if (opts.owner) assertBoardOwner(board, userId);
  else assertBoardAccess(board, userId);
  return board;
}

export async function loadColumnForUser(columnId: string, userId: string) {
  const column = await prisma.column.findUnique({
    where: { id: columnId },
    select: { id: true, boardId: true, position: true, board: { select: boardAccessSelect } },
  });
  if (!column) throw new HttpError(404, "Column not found");
  assertBoardAccess(column.board, userId);
  return column;
}

export async function loadCardForUser(cardId: string, userId: string) {
  const card = await prisma.card.findUnique({
    where: { id: cardId },
    select: {
      id: true,
      columnId: true,
      position: true,
      column: { select: { boardId: true, board: { select: boardAccessSelect } } },
    },
  });
  if (!card) throw new HttpError(404, "Card not found");
  assertBoardAccess(card.column.board, userId);
  return card;
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Wraps a route handler with uniform error -> JSON mapping. */
export function route<C = unknown>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof ZodError) {
        return NextResponse.json(
          { error: err.issues[0]?.message ?? "Invalid input", issues: err.issues },
          { status: 400 },
        );
      }
      if (err instanceof HttpError) {
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
      console.error(err);
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  };
}

export type IdParams = { params: Promise<{ id: string }> };
