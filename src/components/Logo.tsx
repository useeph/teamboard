import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-semibold text-slate-900">
      <span className="grid h-8 w-8 grid-cols-3 gap-0.5 rounded-lg bg-indigo-600 p-1.5" aria-hidden>
        <span className="rounded-sm bg-white/90" />
        <span className="rounded-sm bg-white/60" />
        <span className="rounded-sm bg-white/30" />
      </span>
      TeamBoard
    </Link>
  );
}
