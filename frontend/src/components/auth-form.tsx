"use client";
import { BookOpen, Languages, ShieldCheck, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, tokenStore } from "@/lib/api";
import { Logo, Spinner } from "./brand";
import { Button, ErrorText, Input } from "./ui";
import { t, tr } from "@/lib/i18n";
import { LangSwitch } from "@/components/lang-switch";

const POINTS = [
  { icon: BookOpen, text: "Answers only from your documents, with sources" },
  { icon: Languages, text: "English, Arabic and Persian, RTL included" },
  { icon: ShieldCheck, text: "Hands tricky chats to your team instantly" },
];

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
      setBusy(false);
    }
  }

  return (
    <main className="relative grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <LangSwitch className="absolute end-5 top-5 z-10" />
      <section className="card-navy relative hidden flex-col justify-between rounded-none p-12 lg:flex">
        <div aria-hidden className="absolute -end-20 top-1/4 size-96 animate-float rounded-full bg-brand-500/30 blur-3xl" />
        <Link href="/" className="relative"><Logo light /></Link>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">{t("Your customers get answers.")} <span className="bg-gradient-to-r from-sky-glow to-white bg-clip-text text-transparent">{t("Your team gets leads.")}</span>
          </h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map((p, i) => (
              <motion.li key={p.text} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.1 }} className="flex items-center gap-3 text-white/80">
                <span className="grid size-10 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15"><p.icon size={18} className="text-sky-glow" /></span>
                {tr(p.text)}
              </motion.li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/40">{t("RAYZA CRM · AI support and sales agent")}</p>
      </section>

      <section className="flex items-center justify-center px-4 py-10">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} className="w-full max-w-sm">
          <div className="mb-8 flex justify-center lg:hidden"><Logo /></div>
          <div className="card-3d p-7">
            <span className="icon-chip size-11"><Sparkles size={18} /></span>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-navy-900">
              {mode === "signup" ? t("Create your workspace") : t("Welcome back")}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {mode === "signup" ? t("Set up your AI agent in two minutes.") : t("Sign in to your RAYZA workspace.")}
            </p>
            <form onSubmit={onSubmit} className="mt-6 space-y-3">
              {mode === "signup" && <Input name="business" placeholder={t("Business name")} required minLength={2} />}
              <Input name="email" type="email" placeholder={t("Email")} required autoComplete="email" />
              <Input name="password" type="password" placeholder={mode === "signup" ? t("Password (10+ characters)") : t("Password")} required
                minLength={mode === "signup" ? 10 : 1} autoComplete={mode === "signup" ? "new-password" : "current-password"} />
              <ErrorText error={error} />
              <Button size="lg" className="w-full" disabled={busy}>
                {busy && <Spinner />} {busy ? t("Please wait…") : mode === "signup" ? t("Create workspace") : t("Sign in")}
              </Button>
            </form>
          </div>
          <p className="mt-5 text-center text-sm text-slate-500">
            {mode === "signup" ? (
              <>{t("Have an account?")} <Link className="font-semibold text-brand-600" href="/login">{t("Sign in")}</Link></>
            ) : (
              <>{t("New here?")} <Link className="font-semibold text-brand-600" href="/signup">{t("Create a workspace")}</Link></>
            )}
          </p>
        </motion.div>
      </section>
    </main>
  );
}
