import type { ReactNode } from "react";
import { Capacitor } from "@capacitor/core";
import { Outlet, useLocation } from "react-router";
import { BottomNav } from "./BottomNav";
import { ScopeDataGate } from "./auth/ScopeDataGate";

/** Keep native layouts independent of the Android window size. */
export function AppShell({ children, standalone = false }: { children: ReactNode; standalone?: boolean }) {
  const { pathname } = useLocation();
  const native = Capacitor.isNativePlatform();
  if (native && standalone) return children;

  return (
    <div className={`${native ? "" : "web-layout"} ${standalone ? "standalone" : ""} h-screen w-full max-w-[480px] mx-auto bg-[#FAFAF8] flex flex-col overflow-hidden`}>
      <main key={pathname} className="flex-1 overflow-y-auto">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}

export function Root({ standalone }: { standalone?: boolean }) {
  return (
    <AppShell standalone={standalone}>
      <ScopeDataGate><Outlet /></ScopeDataGate>
    </AppShell>
  );
}
