"use client";

import { DemoBanner } from "@/components/layout/demo-banner";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Splash } from "@/components/brand";
import { CommandPalette } from "@/components/layout/command-palette";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { api, tokenStore } from "@/lib/api";

const subscribe = () => () => {};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const token = useSyncExternalStore(subscribe, tokenStore.get, () => null);
  const [palette, setPalette] = useState(false);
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

  const logout = () => {
    tokenStore.clear();
    router.replace("/login");
  };
  const q = queue.data?.length ?? 0;

  return (
    <>
      <AnimatePresence>{(!token || me.isPending) && <Splash key="splash" />}</AnimatePresence>
      {token && (
        <div className="flex min-h-dvh">
          <Sidebar tenant={me.data?.tenant_name} queue={q} onLogout={logout} />
          <div className="flex min-w-0 flex-1 flex-col">
            <DemoBanner />
            <Topbar tenant={me.data?.tenant_name} queue={q} onSearch={() => setPalette(true)} />
            <AnimatePresence mode="wait">
              <motion.main
                key={pathname}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="min-w-0 flex-1 px-3 pb-28 pt-5 sm:px-5 lg:px-6 lg:pb-10"
              >
                {children}
              </motion.main>
            </AnimatePresence>
          </div>
          <MobileNav queue={q} onLogout={logout} />
          <CommandPalette open={palette} setOpen={setPalette} />
        </div>
      )}
    </>
  );
}
