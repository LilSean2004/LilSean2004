"use client";

import { useState } from "react";

type Mode = "login" | "register";

export function AuthForm({ mode, next = "/account" }: { mode: Mode; next?: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const body =
      mode === "login"
        ? { identifier: f.get("identifier"), password: f.get("password") }
        : {
            fullName: f.get("fullName"),
            ...(f.get("email") ? { email: f.get("email") } : {}),
            ...(f.get("phone") ? { phone: f.get("phone") } : {}),
            password: f.get("password"),
          };
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (res.ok) {
      window.location.href = next.startsWith("/") && !next.startsWith("//") ? next : "/account";
      return;
    }
    const data = await res.json().catch(() => ({}));
    setError(data.error ?? "Something went wrong, please try again");
  }

  const input = "w-full rounded border border-line bg-white px-3 py-2";
  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-sm space-y-4">
      {mode === "register" && (
        <label className="block text-sm">Full name
          <input name="fullName" required minLength={2} autoComplete="name" className={input} />
        </label>
      )}
      {mode === "login" ? (
        <label className="block text-sm">Email or phone number
          <input name="identifier" required autoComplete="username" className={input} />
        </label>
      ) : (
        <>
          <label className="block text-sm">Email
            <input name="email" type="email" autoComplete="email" className={input} />
          </label>
          <label className="block text-sm">Phone number (with country code, e.g. +263…)
            <input name="phone" type="tel" autoComplete="tel" className={input} />
          </label>
          <p className="text-xs text-ink/70">Provide at least one of email or phone.</p>
        </>
      )}
      <label className="block text-sm">Password
        <input name="password" type="password" required minLength={mode === "register" ? 10 : 1}
          autoComplete={mode === "login" ? "current-password" : "new-password"} className={input} />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="w-full rounded bg-field px-3 py-2 text-white disabled:opacity-60">
        {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
      </button>
    </form>
  );
}
