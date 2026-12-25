"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "./Logo";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isSignup = mode === "signup";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const form = new FormData(e.currentTarget);
    const body = Object.fromEntries(form.entries());
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Something went wrong");
        return;
      }
      router.replace("/boards");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="mb-1 text-xl font-semibold">{isSignup ? "Create your account" : "Welcome back"}</h1>
          <p className="mb-6 text-sm text-slate-500">
            {isSignup ? "Start organizing your team's work." : "Log in to see your boards."}
          </p>
          <form onSubmit={onSubmit} className="space-y-4">
            {isSignup && (
              <div>
                <label htmlFor="name" className="label">
                  Name
                </label>
                <input id="name" name="name" required className="input" autoComplete="name" />
              </div>
            )}
            <div>
              <label htmlFor="email" className="label">
                Email
              </label>
              <input id="email" name="email" type="email" required className="input" autoComplete="email" />
            </div>
            <div>
              <label htmlFor="password" className="label">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={isSignup ? 8 : undefined}
                className="input"
                autoComplete={isSignup ? "new-password" : "current-password"}
              />
            </div>
            {error && (
              <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </p>
            )}
            <button type="submit" className="btn-primary w-full" disabled={pending}>
              {pending ? "Please wait..." : isSignup ? "Sign up" : "Log in"}
            </button>
          </form>
        </div>
        <p className="mt-6 text-center text-sm text-slate-500">
          {isSignup ? "Already have an account? " : "New to TeamBoard? "}
          <Link href={isSignup ? "/login" : "/signup"} className="font-medium text-indigo-600 hover:text-indigo-500">
            {isSignup ? "Log in" : "Create an account"}
          </Link>
        </p>
      </div>
    </main>
  );
}
