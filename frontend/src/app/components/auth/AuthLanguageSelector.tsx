import { ChevronDown, Globe } from "lucide-react";
import { useMemo, useState } from "react";
import { useI18n, type SupportedLanguage } from "../../i18n";

const languages: SupportedLanguage[] = ["zh", "en", "ja", "th"];

export function AuthLanguageSelector() {
  const { language, setLanguage, t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);

  const languageLabels = useMemo<Record<SupportedLanguage, string>>(
    () => ({
      zh: t("languageZh"),
      en: "English",
      ja: t("languageJa"),
      th: t("languageTh"),
    }),
    [t],
  );

  const compactLabels = useMemo<Record<SupportedLanguage, string>>(
    () => ({
      zh: "中文",
      en: "EN",
      ja: "日本語",
      th: "ไทย",
    }),
    [],
  );

  return (
    <div className="relative ml-auto w-fit">
      <button
        type="button"
        aria-label={t("auth.language")}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        onClick={() => setIsOpen((current) => !current)}
        className="flex h-9 min-w-[104px] items-center justify-end gap-1.5 rounded-xl border border-black/5 bg-stone-50 px-3 text-xs font-medium text-slate-500 shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none transition hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-[#dbe7df]"
      >
        <Globe className="h-3.5 w-3.5 text-slate-400" />
        <span className="truncate">{compactLabels[language]}</span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {isOpen ? (
        <div className="absolute right-0 top-full z-50 mt-2 w-[132px] rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.10)]">
          <div role="menu" aria-label={t("auth.language")} className="grid gap-1">
            {languages.map((entry) => (
              <button
                key={entry}
                type="button"
                role="menuitemradio"
                aria-checked={language === entry}
                onClick={() => {
                  setLanguage(entry);
                  setIsOpen(false);
                }}
                className={`rounded-xl px-3 py-2 text-left text-sm font-medium outline-none transition ${
                  language === entry
                    ? "bg-stone-100 text-slate-900"
                    : "text-slate-600 hover:bg-stone-50 hover:text-slate-900"
                }`}
              >
                {languageLabels[entry]}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
