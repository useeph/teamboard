import jwt from "jsonwebtoken";
import { hashPassword, parseCookies, signSession, verifyPassword, verifySession } from "@/lib/session";

beforeAll(() => {
  process.env.JWT_SECRET = "test-secret";
});

describe("password hashing", () => {
  it("hashes with bcrypt and verifies", async () => {
    const hash = await hashPassword("correct horse");
    expect(hash).toMatch(/^\$2[aby]\$10\$/);
    expect(await verifyPassword("correct horse", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });
});

describe("session tokens", () => {
  const payload = { sub: "user_1", email: "a@b.co", name: "Ada" };

  it("round-trips a signed session", () => {
    expect(verifySession(signSession(payload))).toEqual(payload);
  });

  it("rejects tampered, foreign and missing tokens", () => {
    const token = signSession(payload);
    expect(verifySession(token.slice(0, -2) + "xx")).toBeNull();
    expect(verifySession(jwt.sign({ sub: "user_1" }, "another-secret"))).toBeNull();
    expect(verifySession(undefined)).toBeNull();
    expect(verifySession("garbage")).toBeNull();
  });

  it("rejects expired tokens", () => {
    const expired = jwt.sign({ email: "a@b.co" }, "test-secret", { subject: "u", expiresIn: -10 });
    expect(verifySession(expired)).toBeNull();
  });
});

describe("parseCookies", () => {
  it("parses a cookie header", () => {
    expect(parseCookies("a=1; tb_session=abc.def; empty=; enc=hello%20world")).toEqual({
      a: "1",
      tb_session: "abc.def",
      empty: "",
      enc: "hello world",
    });
    expect(parseCookies(undefined)).toEqual({});
    expect(parseCookies("bad%E0=x; =nokey")).toEqual({ "bad%E0": "x" });
  });
});
