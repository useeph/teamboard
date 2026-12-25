import { NextResponse } from "next/server";
import { requireUser, route } from "@/lib/api";

export const GET = route(async () => {
  const s = await requireUser();
  return NextResponse.json({ user: { id: s.sub, name: s.name, email: s.email } });
});
