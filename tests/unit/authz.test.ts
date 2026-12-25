import {
  HttpError,
  assertBoardAccess,
  assertBoardOwner,
  boardRole,
  canAccessBoard,
  canManageBoard,
} from "@/lib/authz";

const board = { ownerId: "owner", members: [{ userId: "member" }] };

describe("board authorization helpers", () => {
  it("derives roles", () => {
    expect(boardRole(board, "owner")).toBe("owner");
    expect(boardRole(board, "member")).toBe("member");
    expect(boardRole(board, "stranger")).toBeNull();
    expect(boardRole(null, "owner")).toBeNull();
    expect(boardRole(board, undefined)).toBeNull();
  });

  it("lets owners and members access, but only owners manage", () => {
    expect(canAccessBoard(board, "owner")).toBe(true);
    expect(canAccessBoard(board, "member")).toBe(true);
    expect(canAccessBoard(board, "stranger")).toBe(false);
    expect(canManageBoard(board, "owner")).toBe(true);
    expect(canManageBoard(board, "member")).toBe(false);
  });

  it("hides boards from strangers with a 404", () => {
    expect(() => assertBoardAccess(board, "stranger")).toThrow(HttpError);
    try {
      assertBoardAccess(board, "stranger");
    } catch (e) {
      expect((e as HttpError).status).toBe(404);
    }
    expect(() => assertBoardAccess(null, "owner")).toThrow("Board not found");
    expect(() => assertBoardAccess(board, "member")).not.toThrow();
  });

  it("rejects non-owner management with 403 and strangers with 404", () => {
    const status = (fn: () => void) => {
      try {
        fn();
        return 200;
      } catch (e) {
        return (e as HttpError).status;
      }
    };
    expect(status(() => assertBoardOwner(board, "owner"))).toBe(200);
    expect(status(() => assertBoardOwner(board, "member"))).toBe(403);
    expect(status(() => assertBoardOwner(board, "stranger"))).toBe(404);
  });
});
