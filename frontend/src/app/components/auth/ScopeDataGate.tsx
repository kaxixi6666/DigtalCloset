import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";

type Scope = "closet" | "marketplace" | "chat";

function routeScope(pathname: string): Scope | null {
  if (/^\/(closet|outfit|item)(\/|$)/.test(pathname)) return "closet";
  if (/^\/(marketplace|favorites)\/?$/.test(pathname)) return "marketplace";
  if (/^\/chat(\/|$)/.test(pathname)) return "chat";
  return null;
}

/** Holds only the active screen's data while the app shell remains visible. */
export function ScopeDataGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { profile, ensureScope } = useAppData();
  const { t } = useI18n();
  const scope = routeScope(pathname);
  const [ready, setReady] = useState<string | null>(null);
  const [failedScope, setFailedScope] = useState<string | null>(null);
  const key = `${profile.id}:${scope}`;

  useEffect(() => {
    if (!scope || !profile.id) return;
    let cancelled = false;
    void ensureScope(scope).then(() => {
      if (!cancelled) { setReady(key); setFailedScope(null); }
    }).catch(() => { if (!cancelled) setFailedScope(key); });
    return () => { cancelled = true; };
  }, [scope, profile.id, ensureScope, key]);

  if (!scope) return children;
  if (failedScope === key) return <div role="alert" className="flex min-h-full flex-col items-center justify-center gap-3">
    <p>{t("auth.accountLoadFailed")}</p>
    <button type="button" onClick={() => { setFailedScope(null); setReady(null); void ensureScope(scope).then(() => setReady(key)).catch(() => setFailedScope(key)); }}>{t("auth.retryAccountLoad")}</button>
  </div>;
  if (ready !== key) return <div role="status" className="flex min-h-full items-center justify-center">{t("loading")}</div>;
  return children;
}
