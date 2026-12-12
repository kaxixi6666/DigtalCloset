import { useI18n } from "../../i18n";
import { useEffect } from "react";
import { useRouteError } from "react-router";

const RELOAD_KEY = "closet-plus-chunk-reload";

export function isChunkLoadError(error: unknown): boolean {
  return error instanceof Error && /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError/i.test(error.message);
}

export function shouldReloadChunk(error: unknown, lastReload: number, now: number): boolean {
  return isChunkLoadError(error) && now - lastReload >= 60_000;
}

/** Recovers an older open tab after a deployment removes its referenced page bundle. */
export function ChunkLoadRecovery() {
  const error = useRouteError();
  const { t } = useI18n();

  useEffect(() => {
    const now = Date.now();
    const lastReload = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
    if (!shouldReloadChunk(error, lastReload, now)) return;
    sessionStorage.setItem(RELOAD_KEY, String(now));
    window.location.reload();
  }, [error]);

  return <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
    <p>{t("pageLoadError")}</p>
    <button type="button" className="rounded-xl bg-[#a9c8b5] px-5 py-3" onClick={() => window.location.reload()}>{t("refreshPage")}</button>
  </div>;
}
