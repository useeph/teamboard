export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export interface BoardAccessInfo {
  ownerId: string;
  members: { userId: string }[];
}

export type BoardRole = "owner" | "member" | null;

export function boardRole(
  board: BoardAccessInfo | null | undefined,
  userId: string | null | undefined,
): BoardRole {
  if (!board || !userId) return null;
  if (board.ownerId === userId) return "owner";
  if (board.members.some((m) => m.userId === userId)) return "member";
  return null;
}

export function canAccessBoard(board: BoardAccessInfo | null | undefined, userId: string | null | undefined): boolean {
  return boardRole(board, userId) !== null;
}

/** Only the owner may rename/delete a board or manage its members. */
export function canManageBoard(board: BoardAccessInfo | null | undefined, userId: string | null | undefined): boolean {
  return boardRole(board, userId) === "owner";
}

/**
 * Throws 404 (not 403) when the user cannot see the board, so the API does not
 * leak whether a board id exists.
 */
export function assertBoardAccess<T extends BoardAccessInfo>(
  board: T | null | undefined,
  userId: string,
): asserts board is T {
  if (!canAccessBoard(board, userId)) throw new HttpError(404, "Board not found");
}

export function assertBoardOwner<T extends BoardAccessInfo>(
  board: T | null | undefined,
  userId: string,
): asserts board is T {
  assertBoardAccess(board, userId);
  if (!canManageBoard(board, userId)) throw new HttpError(403, "Only the board owner can do that");
}
