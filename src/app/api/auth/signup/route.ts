import { NextResponse } from "next/server";
import { parseBody, route } from "@/lib/api";
import { HttpError } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, hashPassword, sessionCookieOptions, signSession } from "@/lib/session";
import { signupSchema } from "@/lib/validation";

export const POST = route(async (req) => {
  const { name, email, password } = await parseBody(req, signupSchema);

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) throw new HttpError(409, "An account with that email already exists");

  const user = await prisma.user.create({
    data: { name, email, passwordHash: await hashPassword(password) },
    select: { id: true, name: true, email: true },
  });

  const res = NextResponse.json({ user }, { status: 201 });
  res.cookies.set(SESSION_COOKIE, signSession({ sub: user.id, email: user.email, name: user.name }), sessionCookieOptions());
  return res;
});
