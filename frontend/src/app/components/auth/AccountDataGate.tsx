import type { ReactNode } from "react";
import { useAppData } from "../../app-data";
import { getAuthUserEmail } from "../../auth";
import { useI18n } from "../../i18n";
import { BottomNav } from "../BottomNav";

/** Keeps placeholders and previous accounts out of authenticated screens. */
export function AccountDataGate({ children }: { children: ReactNode }) {
  const { profile, isLoading, reloadBootstrap } = useAppData();
  const { t } = useI18n();

  if (isLoading) {
    return <div className="mx-auto flex h-screen w-full max-w-[480px] flex-col bg-[#FAFAF8]">
      <div role="status" className="flex flex-1 flex-col gap-5 overflow-hidden bg-[#f7f4ef] px-4 pt-6" aria-label={t("loading")}>
        <div className="h-8 w-2/3 animate-pulse rounded-lg bg-stone-200" />
        <div className="h-36 animate-pulse rounded-[24px] bg-white" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-48 animate-pulse rounded-[22px] bg-white" />
          <div className="h-48 animate-pulse rounded-[22px] bg-white" />
        </div>
        <span className="sr-only">{t("loading")}</span>
      </div>
      <BottomNav />
    </div>;
  }

  if (!profile.id || profile.email.trim().toLowerCase() !== getAuthUserEmail()?.trim().toLowerCase()) {
    return (
      <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <p>{t("auth.accountLoadFailed")}</p>
        <button type="button" className="rounded-xl bg-[#a9c8b5] px-6 py-3" onClick={() => void reloadBootstrap().catch(() => {})}>
          {t("auth.retryAccountLoad")}
        </button>
      </div>
    );
  }

  return children;
}
