import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router";
import { useI18n } from "../../i18n";

export function PremiumScreen() {
  const navigate = useNavigate();
  const { t } = useI18n();

  return (
    <div className="min-h-full bg-[#f7f4ef] px-4 pb-10 pt-6">
      <div className="flex items-center gap-3 mb-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex items-center justify-center h-10 w-10 rounded-full bg-white shadow-sm"
        >
          <ArrowLeft className="h-5 w-5 text-stone-600" />
        </button>
        <h1 className="text-xl font-semibold text-stone-900">Upgrade to Premium</h1>
      </div>

      <div className="rounded-[26px] bg-white p-6 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
        <h2 className="text-2xl font-bold text-stone-900 mb-2">Get more storage and advanced closet management</h2>
        <p className="text-sm text-stone-500 mb-6">Unlock premium features to organize your closet more efficiently</p>

        <div className="mb-8">
          <h3 className="text-lg font-semibold text-stone-900 mb-4">Features</h3>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4 py-3 border-b border-stone-100">
              <div className="font-medium text-stone-700">Item limit</div>
              <div className="text-stone-600">50 items</div>
              <div className="text-stone-900 font-medium">300 items</div>
            </div>
            <div className="grid grid-cols-3 gap-4 py-3 border-b border-stone-100">
              <div className="font-medium text-stone-700">Photos per item</div>
              <div className="text-stone-600">1 photo</div>
              <div className="text-stone-900 font-medium">5 photos</div>
            </div>
            <div className="grid grid-cols-3 gap-4 py-3 border-b border-stone-100">
              <div className="font-medium text-stone-700">Advanced management</div>
              <div className="text-stone-400">—</div>
              <div className="text-stone-900 font-medium">Advanced filters, custom tags</div>
            </div>
            <div className="grid grid-cols-3 gap-4 py-3">
              <div className="font-medium text-stone-700">Data features</div>
              <div className="text-stone-600">Basic stats</div>
              <div className="text-stone-900 font-medium">Idle reminders, asset stats, export</div>
            </div>
          </div>
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-semibold text-stone-900 mb-4">Pricing</h3>
          <div className="space-y-4">
            <div className="rounded-xl border border-stone-200 bg-white p-4">
              <div className="flex justify-between items-center mb-2">
                <h4 className="font-medium text-stone-900">Quarterly Plan</h4>
                <span className="text-lg font-bold text-stone-900">¥500</span>
              </div>
              <button
                type="button"
                onClick={() => window.open('https://example.com/premium/quarterly', '_blank')}
                className="w-full mt-2 rounded-[12px] bg-[#a9c8b5] px-4 py-3 text-sm font-semibold text-stone-900 transition hover:bg-[#98b8a5]"
              >
                Join Quarterly
              </button>
            </div>
            <div className="rounded-xl border border-[#a9c8b5] bg-[#f0f7f2] p-4">
              <div className="flex justify-between items-center mb-2">
                <h4 className="font-medium text-stone-900">Yearly Plan</h4>
                <span className="text-lg font-bold text-stone-900">¥1500</span>
              </div>
              <div className="text-xs text-stone-600 mb-2">More cost-effective</div>
              <button
                type="button"
                onClick={() => window.open('https://example.com/premium/yearly', '_blank')}
                className="w-full mt-2 rounded-[12px] bg-[#a9c8b5] px-4 py-3 text-sm font-semibold text-stone-900 transition hover:bg-[#98b8a5]"
              >
                Join Yearly
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}