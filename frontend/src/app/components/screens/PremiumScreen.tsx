import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../../api";
import type { MembershipInfo } from "../../types";
import { useI18n } from "../../i18n";

const localeByLanguage = {
  en: "en-US",
  zh: "zh-CN",
  ja: "ja-JP",
  // th: "th-TH",
} as const;

/** Renders membership status, limits, and upgrade options. */
export function PremiumScreen() {
  const navigate = useNavigate();
  const { language, t } = useI18n();
  const [membership, setMembership] = useState<MembershipInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchMembershipInfo() {
      try {
        const info = await api.getMembershipInfo();
        setMembership(info);
      } catch (error) {
        console.error("Failed to fetch membership info:", error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchMembershipInfo();
  }, []);

  const formatDate = (value: string | null) => {
    if (!value) return t("premiumDateUnavailable");
    // Membership timestamps are formatted in the currently selected app locale.
    return new Intl.DateTimeFormat(localeByLanguage[language]).format(new Date(value));
  };

  const planLabel =
    membership?.plan === "quarterly" ? t("premiumQuarterlyPlan") : membership?.plan === "yearly" ? t("premiumYearlyPlan") : membership?.plan ?? "";

  return (
    <div className="compact-page min-h-full bg-[#f7f4ef] px-4 pb-10 pt-6">
      <div className="flex items-center gap-3 mb-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex items-center justify-center h-10 w-10 rounded-full bg-white shadow-sm"
        >
          <ArrowLeft className="h-5 w-5 text-stone-600" />
        </button>
        <h1 className="text-xl font-semibold text-stone-900">{membership?.isPremium ? t("premiumScreenTitleCurrent") : t("premiumScreenTitleUpgrade")}</h1>
      </div>

      <div className="rounded-[26px] bg-white p-6 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-stone-200 border-t-[#a9c8b5]"></div>
          </div>
        ) : membership?.isPremium ? (
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-stone-900 mb-2">{t("premiumScreenTitleCurrent")}</h2>
            <p className="text-sm text-stone-500 mb-4">{t("premiumCurrentPlanDescription", { plan: planLabel })}</p>
            <div className="rounded-xl bg-[#f0f7f2] p-4 mb-4">
              <div className="flex justify-between mb-2">
                <span className="text-sm text-stone-600">{t("premiumLabelPlan")}</span>
                <span className="text-sm font-medium text-stone-900">{planLabel}</span>
              </div>
              <div className="flex justify-between mb-2">
                <span className="text-sm text-stone-600">{t("premiumLabelStatus")}</span>
                <span className="text-sm font-medium text-green-600">{t("premiumStatusActive")}</span>
              </div>
              <div className="flex justify-between mb-2">
                <span className="text-sm text-stone-600">{t("premiumLabelStartedAt")}</span>
                <span className="text-sm font-medium text-stone-900">{formatDate(membership.startedAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-stone-600">{t("premiumLabelExpiresAt")}</span>
                <span className="text-sm font-medium text-stone-900">{formatDate(membership.expiresAt)}</span>
              </div>
            </div>
            <h3 className="text-lg font-semibold text-stone-900 mb-4">{t("premiumLimitsTitle")}</h3>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="rounded-xl bg-[#f7f4ef] p-4 text-center">
                <div className="text-xl font-bold text-stone-900">{membership.itemLimit}</div>
                <div className="text-sm text-stone-500">{t("membershipFeatureItemLimit")}</div>
              </div>
              <div className="rounded-xl bg-[#f7f4ef] p-4 text-center">
                <div className="text-xl font-bold text-stone-900">{membership.photoLimitPerItem}</div>
                <div className="text-sm text-stone-500">{t("membershipFeaturePhotos")}</div>
              </div>
            </div>
          </div>
        ) : (
          <>
            <h2 className="text-2xl font-bold text-stone-900 mb-2">{t("premiumUpsellTitle")}</h2>
            <p className="text-sm text-stone-500 mb-6">{t("premiumUpsellDescription")}</p>
          </>
        )}

        {!membership?.isPremium && (
          <>
            <div className="mb-8">
              <h3 className="text-lg font-semibold text-stone-900 mb-4">{t("premiumFeaturesTitle")}</h3>
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-4 py-3 border-b border-stone-100">
                  <div className="font-medium text-stone-700">{t("membershipFeatureItemLimit")}</div>
                  <div className="text-stone-600">{t("membershipFeatureItemLimitFree")}</div>
                  <div className="text-stone-900 font-medium">{t("membershipFeatureItemLimitPremium")}</div>
                </div>
                <div className="grid grid-cols-3 gap-4 py-3 border-b border-stone-100">
                  <div className="font-medium text-stone-700">{t("membershipFeaturePhotos")}</div>
                  <div className="text-stone-600">{t("membershipFeaturePhotosFree")}</div>
                  <div className="text-stone-900 font-medium">{t("membershipFeaturePhotosPremium")}</div>
                </div>
                <div className="grid grid-cols-3 gap-4 py-3 border-b border-stone-100">
                  <div className="font-medium text-stone-700">{t("membershipFeatureManagement")}</div>
                  <div className="text-stone-400">{t("membershipFeatureManagementFree")}</div>
                  <div className="text-stone-900 font-medium">{t("membershipFeatureManagementPremium")}</div>
                </div>
                <div className="grid grid-cols-3 gap-4 py-3">
                  <div className="font-medium text-stone-700">{t("membershipFeatureData")}</div>
                  <div className="text-stone-600">{t("membershipFeatureDataFree")}</div>
                  <div className="text-stone-900 font-medium">{t("membershipFeatureDataPremium")}</div>
                </div>
              </div>
            </div>

            <div className="mb-6">
              <h3 className="text-lg font-semibold text-stone-900 mb-4">{t("premiumPricingTitle")}</h3>
              <div className="space-y-4">
                <div className="rounded-xl border border-stone-200 bg-white p-4">
                  <div className="flex justify-between items-center mb-2">
                    <h4 className="font-medium text-stone-900">{t("premiumQuarterlyPlan")}</h4>
                    <span className="text-lg font-bold text-stone-900">¥500</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.open('https://example.com/premium/quarterly', '_blank')}
                    className="w-full mt-2 rounded-[12px] bg-[#a9c8b5] px-4 py-3 text-sm font-semibold text-stone-900 transition hover:bg-[#98b8a5]"
                  >
                    {t("premiumJoinQuarterly")}
                  </button>
                </div>
                <div className="rounded-xl border border-[#a9c8b5] bg-[#f0f7f2] p-4">
                  <div className="flex justify-between items-center mb-2">
                    <h4 className="font-medium text-stone-900">{t("premiumYearlyPlan")}</h4>
                    <span className="text-lg font-bold text-stone-900">¥1500</span>
                  </div>
                  <div className="text-xs text-stone-600 mb-2">{t("premiumYearlyHint")}</div>
                  <button
                    type="button"
                    onClick={() => window.open('https://example.com/premium/yearly', '_blank')}
                    className="w-full mt-2 rounded-[12px] bg-[#a9c8b5] px-4 py-3 text-sm font-semibold text-stone-900 transition hover:bg-[#98b8a5]"
                  >
                    {t("premiumJoinYearly")}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
