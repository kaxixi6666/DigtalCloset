import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router";
import { useMemo, useState } from "react";
import { useAppData } from "../../app-data";
import { useI18n, type SupportedLanguage } from "../../i18n";

const languages: SupportedLanguage[] = ["ja", "zh", "en" /*, "th" */];

/** Renders language settings and membership plan comparison content. */
export function SettingsScreen() {
  const navigate = useNavigate();
  const { language, setLanguage, t } = useI18n();
  const { updateLanguagePreference } = useAppData();
  const [showDialog, setShowDialog] = useState(false);
  const [pendingLanguage, setPendingLanguage] = useState<SupportedLanguage>(language);
  const comparisonRows = useMemo(
    () => [
      {
        label: t("membershipFeatureItemLimit"),
        free: t("membershipFeatureItemLimitFree"),
        premium: t("membershipFeatureItemLimitPremium"),
      },
      {
        label: t("membershipFeaturePhotos"),
        free: t("membershipFeaturePhotosFree"),
        premium: t("membershipFeaturePhotosPremium"),
      },
      {
        label: t("membershipFeatureManagement"),
        free: t("membershipFeatureManagementFree"),
        premium: t("membershipFeatureManagementPremium"),
      },
      {
        label: t("membershipFeatureData"),
        free: t("membershipFeatureDataFree"),
        premium: t("membershipFeatureDataPremium"),
      },
    ],
    [t],
  );

  const languageLabels = useMemo<Record<SupportedLanguage, string>>(
    () => ({
      zh: t("languageZh"),
      en: t("languageEn"),
      ja: t("languageJa"),
      // th: t("languageTh"),
    }),
    [t],
  );

  return (
    <div className="compact-page min-h-full bg-[#f7f4ef] px-4 pb-10 pt-5">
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

      <section className="mt-4 rounded-[24px] bg-white p-5 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-stone-900">{t("membershipComparisonTitle")}</h2>
        <p className="mt-2 text-sm leading-6 text-stone-500">{t("membershipComparisonSubtitle")}</p>

        <div className="mt-4 rounded-[20px] border border-stone-200 bg-[#fcfbf8] p-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-[14px] border border-stone-200 bg-white px-3 py-2 text-center text-xs font-semibold uppercase tracking-[0.08em] text-stone-500">
              {t("membershipPlanFree")}
            </div>
            <div className="rounded-[14px] border border-[#bfd3c3] bg-[#eef4ef] px-3 py-2 text-center text-xs font-semibold uppercase tracking-[0.08em] text-stone-900">
              {t("membershipPlanPremium")}
            </div>
          </div>

          <div className="mt-3 divide-y divide-stone-200">
            {comparisonRows.map((row) => (
              <div key={row.label} className="py-3 first:pt-0 last:pb-0">
                <div className="text-sm font-medium text-stone-800">{row.label}</div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div className="rounded-[14px] border border-stone-200 bg-white px-3 py-3 text-sm leading-5 text-stone-600">
                    {row.free}
                  </div>
                  <div className="rounded-[14px] border border-[#bfd3c3] bg-[#eef4ef] px-3 py-3 text-sm font-medium leading-5 text-stone-900">
                    {row.premium}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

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
