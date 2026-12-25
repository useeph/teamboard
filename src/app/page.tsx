import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { getSession } from "@/lib/api";

export default async function Home() {
  if (await getSession()) redirect("/boards");

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6">
      <header className="flex items-center justify-between py-6">
        <Logo />
        <nav className="flex gap-2">
          <Link href="/login" className="btn-ghost">
            Log in
          </Link>
          <Link href="/signup" className="btn-primary">
            Sign up
          </Link>
        </nav>
      </header>
      <section className="flex flex-1 flex-col items-center justify-center py-20 text-center">
        <span className="mb-4 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          Next.js · Socket.IO · PostgreSQL
        </span>
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Plan work together, <span className="text-indigo-600">in real time</span>.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-slate-600">
          TeamBoard is a Kanban board where every card you create, edit or drag shows up instantly for everyone on the
          board.
        </p>
        <div className="mt-8 flex gap-3">
          <Link href="/signup" className="btn-primary px-5 py-2.5 text-base">
            Create a free board
          </Link>
          <Link href="/login" className="btn-ghost px-5 py-2.5 text-base">
            I have an account
          </Link>
        </div>
      </section>
    </main>
  );
}
