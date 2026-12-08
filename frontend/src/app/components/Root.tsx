import { Outlet } from "react-router";
import { BottomNav } from "./BottomNav";
import { ScopeDataGate } from "./auth/ScopeDataGate";

/** Renders the mobile app shell with routed content above bottom navigation. */
export function Root() {
  return (
    <div className="h-screen w-full max-w-[480px] mx-auto bg-[#FAFAF8] flex flex-col overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <ScopeDataGate><Outlet /></ScopeDataGate>
      </div>
      <BottomNav />
    </div>
  );
}
