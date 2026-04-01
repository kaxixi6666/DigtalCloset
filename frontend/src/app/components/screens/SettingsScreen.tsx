import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router";
import { useMemo, useState } from "react";
import { useAppData } from "../../app-data";
import { useI18n, type SupportedLanguage } from "../../i18n";

const languages: SupportedLanguage[] = ["ja", "zh", "en", "th"];

export function SettingsScreen() {
  const navigate = useNavigate();
  const { language, setLanguage, t } = useI18n();
  const { updateLanguagePreference } = useAppData();
  const [showDialog, setShowDialog] = useState(false);
  const [pendingLanguage, setPendingLanguage] = useState<SupportedLanguage>(language);

  const languageLabels = useMemo<Record<SupportedLanguage, string>>(
    () => ({
      zh: t("languageZh"),
      en: t("languageEn"),
      ja: t("languageJa"),
      th: t("languageTh"),
    }),
    [t],
  );

  return (
    <div className="min-h-full bg-[#f7f4ef] px-4 pb-10 pt-5">
      <div className="mb-5 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-stone-700 shadow-[0_8px_18px_rgba(43,37,28,0.07)]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-stone-900">{t("settingsTitle")}</h1>
      </div>

      <div className="rounded-[24px] bg-white p-5 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
        <button
          type="button"
          onClick={() => {
            setPendingLanguage(language);
            setShowDialog(true);
          }}
          className="flex w-full items-center justify-between rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-4 text-left"
        >
          <div>
            <div className="text-base font-semibold text-stone-900">{t("language")}</div>
            <div className="mt-1 text-sm text-stone-500">
              {t("currentLanguage")}: {languageLabels[language]}
            </div>
          </div>
          <div className="text-sm font-semibold text-[#7aa890]">{languageLabels[language]}</div>
        </button>

        <p className="mt-4 text-sm leading-6 text-stone-500">{t("languageDescription")}</p>
        <p className="mt-2 text-sm leading-6 text-stone-500">{t("followSystem")}</p>
        <p className="mt-1 text-sm leading-6 text-stone-500">{t("unsupportedLocaleFallback")}</p>
      </div>

      {showDialog && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-4 backdrop-blur-sm"
          onClick={() => setShowDialog(false)}
        >
          <div
            className="w-full max-w-[420px] rounded-[28px] bg-white p-5 shadow-[0_20px_50px_rgba(43,37,28,0.12)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="text-lg font-semibold text-stone-900">{t("selectLanguage")}</div>
            <div className="mt-4 grid gap-3">
              {languages.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  onClick={() => setPendingLanguage(entry)}
                  className={`flex items-center justify-between rounded-[18px] border px-4 py-4 text-left ${
                    pendingLanguage === entry
                      ? "border-[#a9c8b5] bg-[#eef4ef] text-stone-900"
                      : "border-stone-200 bg-[#fcfbf8] text-stone-700"
                  }`}
                >
                  <span className="text-sm font-semibold">{languageLabels[entry]}</span>
                  <span
                    className={`h-5 w-5 rounded-full border ${
                      pendingLanguage === entry ? "border-[#7aa890] bg-[#a9c8b5]" : "border-stone-300 bg-white"
                    }`}
                  />
                </button>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setPendingLanguage(language);
                  setShowDialog(false);
                }}
                className="w-full rounded-[18px] border border-stone-200 bg-white px-4 py-4 text-sm font-semibold text-stone-900"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={async () => {
                  setLanguage(pendingLanguage);
                  await updateLanguagePreference(pendingLanguage);
                  setShowDialog(false);
                }}
                className="w-full rounded-[18px] bg-[#a9c8b5] px-4 py-4 text-sm font-semibold text-stone-900"
              >
                {t("confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
