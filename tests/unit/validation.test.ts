import {
  boardCreateSchema,
  cardCreateSchema,
  cardMoveSchema,
  cardUpdateSchema,
  columnUpdateSchema,
  loginSchema,
  signupSchema,
} from "@/lib/validation";

describe("signupSchema", () => {
  it("normalizes email and trims name", () => {
    const out = signupSchema.parse({ name: "  Ada ", email: " ADA@Example.COM ", password: "longenough" });
    expect(out).toEqual({ name: "Ada", email: "ada@example.com", password: "longenough" });
  });

  it("rejects short passwords, bad emails and blank names", () => {
    expect(signupSchema.safeParse({ name: "A", email: "a@b.co", password: "short" }).success).toBe(false);
    expect(signupSchema.safeParse({ name: "A", email: "not-an-email", password: "longenough" }).success).toBe(false);
    expect(signupSchema.safeParse({ name: "   ", email: "a@b.co", password: "longenough" }).success).toBe(false);
  });

  it("reports a readable message", () => {
    const res = signupSchema.safeParse({ name: "A", email: "a@b.co", password: "short" });
    expect(!res.success && res.error.issues[0].message).toBe("Password must be at least 8 characters");
  });
});

describe("loginSchema", () => {
  it("requires a password", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
});

describe("board/column/card schemas", () => {
  it("defaults withDefaultColumns to true", () => {
    expect(boardCreateSchema.parse({ title: "Sprint" })).toEqual({ title: "Sprint", withDefaultColumns: true });
  });

  it("enforces title length limits", () => {
    expect(boardCreateSchema.safeParse({ title: "x".repeat(101) }).success).toBe(false);
    expect(cardCreateSchema.safeParse({ columnId: "c1", title: "x".repeat(201) }).success).toBe(false);
  });

  it("defaults card description to empty string", () => {
    expect(cardCreateSchema.parse({ columnId: "c1", title: "Task" })).toEqual({
      columnId: "c1",
      title: "Task",
      description: "",
    });
  });

  it("rejects empty updates", () => {
    expect(cardUpdateSchema.safeParse({}).success).toBe(false);
    expect(columnUpdateSchema.safeParse({}).success).toBe(false);
    expect(cardUpdateSchema.safeParse({ description: "" }).success).toBe(true);
  });

  it("validates move payloads", () => {
    expect(cardMoveSchema.safeParse({ toColumnId: "c2", toIndex: 0 }).success).toBe(true);
    expect(cardMoveSchema.safeParse({ toColumnId: "c2", toIndex: -1 }).success).toBe(false);
    expect(cardMoveSchema.safeParse({ toColumnId: "c2", toIndex: 1.5 }).success).toBe(false);
    expect(cardMoveSchema.safeParse({ toColumnId: "", toIndex: 0 }).success).toBe(false);
  });
});
