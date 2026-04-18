import { useMemo } from "react";
import { useI18n, type SupportedLanguage } from "../../i18n";

const languages: SupportedLanguage[] = ["ja", "zh", "en", "th"];

export function AuthLanguageSelector() {
  const { language, setLanguage, t } = useI18n();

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
    <label className="ml-auto grid gap-1 text-left">
      <span className="text-xs font-medium text-stone-500">{t("auth.language")}</span>
      <select
        aria-label={t("auth.language")}
        value={language}
        onChange={(event) => setLanguage(event.target.value as SupportedLanguage)}
        className="min-h-10 rounded-[8px] border border-stone-200 bg-[#fcfbf8] px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de]"
      >
        {languages.map((entry) => (
          <option key={entry} value={entry}>
            {languageLabels[entry]}
          </option>
        ))}
      </select>
    </label>
  );
}
