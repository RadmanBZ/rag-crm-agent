"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, tokenStore } from "@/lib/api";
import { Button, Card, ErrorText, Input } from "./ui";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const email = String(f.get("email"));
      const password = String(f.get("password"));
      const { access_token } =
        mode === "signup"
          ? await api.signup({ business_name: String(f.get("business")), email, password })
          : await api.login({ email, password });
      tokenStore.set(access_token);
      router.replace(mode === "signup" ? "/knowledge" : "/overview");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-sm p-6">
        <h1 className="text-lg font-semibold">
          {mode === "signup" ? "Create your workspace" : "Welcome back"}
        </h1>
        <form onSubmit={onSubmit} className="mt-5 space-y-3">
          {mode === "signup" && (
            <Input name="business" placeholder="Business name" required minLength={2} />
          )}
          <Input name="email" type="email" placeholder="Email" required autoComplete="email" />
          <Input
            name="password"
            type="password"
            placeholder="Password (10+ characters)"
            required
            minLength={mode === "signup" ? 10 : 1}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
          />
          <ErrorText error={error} />
          <Button className="w-full" disabled={busy}>
            {busy ? "Please wait…" : mode === "signup" ? "Create workspace" : "Log in"}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          {mode === "signup" ? (
            <>Have an account? <Link className="text-brand-600" href="/login">Log in</Link></>
          ) : (
            <>New here? <Link className="text-brand-600" href="/signup">Create a workspace</Link></>
          )}
        </p>
      </Card>
    </main>
  );
}
