import { useMemo } from "react";
import { useI18n, type SupportedLanguage } from "../../i18n";

const languages: SupportedLanguage[] = ["zh", "en", "ja", "th"];

export function AuthLanguageSelector() {
  const { language, setLanguage, t } = useI18n();

  const languageLabels = useMemo<Record<SupportedLanguage, string>>(
    () => ({
      zh: t("languageZh"),
      en: "English",
      ja: t("languageJa"),
      th: t("languageTh"),
    }),
    [t],
  );

  const languageShortLabels = useMemo<Record<SupportedLanguage, string>>(
    () => ({
      zh: "中",
      en: "EN",
      ja: "日",
      th: "ไทย",
    }),
    [],
  );

  return (
    <div
      role="radiogroup"
      aria-label={t("auth.language")}
      className="ml-auto inline-flex items-center gap-1 rounded-2xl bg-white/80 p-1 text-[14px] font-semibold text-slate-500"
    >
      {languages.map((entry) => {
        const isActive = language === entry;

        return (
          <button
            key={entry}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={languageLabels[entry]}
            onClick={() => setLanguage(entry)}
            className={`min-w-[52px] rounded-xl px-3 py-2 leading-none outline-none transition ${
              isActive
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-500 hover:bg-stone-100 hover:text-slate-900"
            } ${entry === "th" ? "min-w-[68px]" : ""}`}
          >
            {languageShortLabels[entry]}
          </button>
        );
      })}
    </div>
  );
}
