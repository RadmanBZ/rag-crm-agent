"use client";

import clsx from "clsx";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Inbox, KanbanSquare, LayoutDashboard, LogOut, MessageSquare } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { api, tokenStore } from "@/lib/api";

const NAV = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/crm", label: "CRM", icon: KanbanSquare },
  { href: "/knowledge", label: "Knowledge", icon: BookOpen },
  { href: "/playground", label: "Playground", icon: MessageSquare },
];

const subscribe = () => () => {};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const token = useSyncExternalStore(subscribe, tokenStore.get, () => null);
  const me = useQuery({ queryKey: ["me"], queryFn: api.me, enabled: !!token });
  const queue = useQuery({
    queryKey: ["inbox", "human"],
    queryFn: () => api.inbox("human"),
    enabled: !!token,
    refetchInterval: 5_000,
  });

  useEffect(() => {
    if (!tokenStore.get()) router.replace("/login");
  }, [router]);

  if (!token) return null;

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col border-r border-slate-200 bg-white p-3">
        <div className="px-2 py-3">
          <p className="text-xs uppercase tracking-wide text-slate-400">Workspace</p>
          <p className="truncate font-semibold">{me.data?.tenant_name ?? "…"}</p>
        </div>
        <nav className="mt-2 flex-1 space-y-0.5">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={clsx(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm",
                pathname.startsWith(href)
                  ? "bg-brand-50 font-medium text-brand-700"
                  : "text-slate-600 hover:bg-slate-100",
              )}
            >
              <Icon size={16} />
              {label}
              {href === "/inbox" && !!queue.data?.length && (
                <span className="ml-auto rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-white">
                  {queue.data.length}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <button
          onClick={() => {
            tokenStore.clear();
            router.replace("/login");
          }}
          className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-slate-500 hover:bg-slate-100"
        >
          <LogOut size={16} /> Log out
        </button>
      </aside>
      <main className="min-w-0 flex-1 p-8">{children}</main>
    </div>
  );
}
