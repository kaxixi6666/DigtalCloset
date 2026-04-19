import { Globe } from "lucide-react";
import { useMemo, useState } from "react";
import { useI18n, type SupportedLanguage } from "../../i18n";

const languages: SupportedLanguage[] = ["zh", "en", "ja", "th"];

export function AuthLanguageSelector() {
  const { language, setLanguage, t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);

  const languageLabels = useMemo<Record<SupportedLanguage, string>>(
    () => ({
      zh: t("languageZh"),
      en: "EN",
      ja: t("languageJa"),
      th: t("languageTh"),
    }),
    [t],
  );

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={t("auth.language")}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        onClick={() => setIsOpen((current) => !current)}
        className="flex h-10 w-full items-center justify-end gap-2 rounded-xl px-3 text-sm font-medium text-slate-500 outline-none transition hover:bg-stone-50 focus-visible:ring-2 focus-visible:ring-[#dbe7df]"
      >
        <Globe className="h-4 w-4 text-slate-400" />
        <span>{languageLabels[language]}</span>
      </button>

      {isOpen ? (
        <div className="absolute right-0 top-full z-50 mt-2 w-[140px] rounded-3xl border border-slate-200/80 bg-white p-2 shadow-[0_10px_30px_rgba(15,23,42,0.08)]">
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
                className={`rounded-2xl px-4 py-3 text-left text-[15px] font-medium outline-none transition ${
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
