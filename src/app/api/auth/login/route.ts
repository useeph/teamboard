import { NextResponse } from "next/server";
import { parseBody, route } from "@/lib/api";
import { HttpError } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, sessionCookieOptions, signSession, verifyPassword } from "@/lib/session";
import { loginSchema } from "@/lib/validation";

export const POST = route(async (req) => {
  const { email, password } = await parseBody(req, loginSchema);

  const user = await prisma.user.findUnique({ where: { email } });
  // Same error for unknown email and wrong password (no account enumeration).
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new HttpError(401, "Invalid email or password");
  }

  const res = NextResponse.json({ user: { id: user.id, name: user.name, email: user.email } });
  res.cookies.set(SESSION_COOKIE, signSession({ sub: user.id, email: user.email, name: user.name }), sessionCookieOptions());
  return res;
});
