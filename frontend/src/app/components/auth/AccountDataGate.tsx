import type { ReactNode } from "react";
import { useAppData } from "../../app-data";
import { getAuthUserEmail } from "../../auth";
import { useI18n } from "../../i18n";

/** Keeps placeholders and previous accounts out of authenticated screens. */
export function AccountDataGate({ children }: { children: ReactNode }) {
  const { profile, isLoading, reloadBootstrap } = useAppData();
  const { t } = useI18n();

  if (isLoading) {
    return <div role="status" className="flex min-h-screen items-center justify-center">{t("loading")}</div>;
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
