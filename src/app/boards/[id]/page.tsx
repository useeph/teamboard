import { notFound, redirect } from "next/navigation";
import { BoardView } from "@/components/BoardView";
import { getSession } from "@/lib/api";
import { canAccessBoard } from "@/lib/authz";
import { getBoardDetail } from "@/lib/boards";

export const dynamic = "force-dynamic";

export default async function BoardPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { id } = await params;
  const board = await getBoardDetail(id);
  if (!board || !canAccessBoard(board, session.sub)) notFound();

  return <BoardView initialBoard={board} user={{ id: session.sub, name: session.name }} />;
}
