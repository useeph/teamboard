import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { CreateBoardForm } from "@/components/CreateBoardForm";
import { getSession } from "@/lib/api";
import { listBoardsForUser } from "@/lib/boards";

export const dynamic = "force-dynamic";
export const metadata = { title: "Boards · TeamBoard" };

export default async function BoardsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const boards = await listBoardsForUser(session.sub);

  return (
    <>
      <AppHeader userName={session.name} />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Your boards</h1>
            <p className="text-sm text-slate-500">Boards you own or that were shared with you.</p>
          </div>
          <CreateBoardForm />
        </div>

        {boards.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center text-slate-500">
            No boards yet. Create your first one above.
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {boards.map((b) => (
              <li key={b.id}>
                <Link
                  href={`/boards/${b.id}`}
                  className="group block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
                >
                  <div className="mb-3 h-1.5 w-12 rounded-full bg-indigo-500 transition group-hover:w-20" />
                  <h2 className="truncate text-lg font-semibold">{b.title}</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {b._count.columns} columns · {b.cardCount} cards
                    {b.ownerId !== session.sub && <> · shared by {b.owner.name}</>}
                    {b.ownerId === session.sub && b._count.members > 0 && <> · {b._count.members} collaborator(s)</>}
                  </p>
                  <p className="mt-3 text-xs text-slate-400">Updated {b.updatedAt.toISOString().slice(0, 10)}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
