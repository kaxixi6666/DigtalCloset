import { useNavigate, useParams } from "react-router";
import { ArrowLeft, Trash2 } from "lucide-react";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";

const currencySymbols: Record<string, string> = {
  JPY: "¥",
  RMB: "CN¥",
  USD: "$",
  EUR: "€",
  THB: "฿",
};

export function ItemDetailScreen() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { items, deleteItem, markItemWorn, sellItem } = useAppData();
  const { id } = useParams();
  const item = items.find((entry) => entry.id === id);

  if (!item) {
    return (
      <div className="flex min-h-full items-center justify-center bg-[#f7f4ef] p-6">
        <div className="rounded-[24px] bg-white p-8 text-center shadow-[0_12px_30px_rgba(43,37,28,0.06)]">
          <h2 className="text-xl font-semibold text-stone-900">{t("itemNotFound")}</h2>
          <button type="button" onClick={() => navigate("/closet")} className="mt-4 text-sm font-medium text-[#7aa890]">
            {t("backToCloset")}
          </button>
        </div>
      </div>
    );
  }

  const seasons = item.season ? item.season.split("/").map((tag) => tag.trim()) : ["All Season"];

  return (
    <div className="min-h-full bg-[#f7f4ef] pb-10">
      <div className="sticky top-0 z-10 flex items-center gap-3 bg-[#f7f4ef]/90 px-4 py-4 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-stone-700 shadow-[0_8px_18px_rgba(43,37,28,0.07)]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <span className="text-base font-semibold text-stone-900">{t("itemDetailTitle")}</span>
      </div>

      <div className="px-4">
        <div className="overflow-hidden rounded-[28px] bg-white shadow-[0_14px_36px_rgba(43,37,28,0.08)]">
          <div className="aspect-[0.9] w-full bg-[#ebe3d8]">
            <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
          </div>
        </div>

        <div className="mt-5 rounded-[24px] bg-white p-5 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-stone-900">{item.name}</h1>
          <div className="mt-4 grid gap-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-stone-500">{t("category")}</span>
              <span className="font-semibold text-stone-900">{item.category}</span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <span className="pt-1 text-stone-500">{t("season")}</span>
              <div className="flex flex-wrap justify-end gap-2">
                {seasons.map((season) => (
                  <span key={season} className="rounded-full bg-[#f5f0e8] px-3 py-1 text-xs font-medium text-stone-700">
                    {season === "All Season" ? t("allSeason") : season === "Summer" ? t("summer") : season === "Winter" ? t("winter") : season === "Spring" ? t("spring") : season === "Autumn" || season === "Fall" ? t("autumn") : season}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-500">{t("purchaseDate")}</span>
              <span className="font-semibold text-stone-900">{item.purchaseDate}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-500">{t("price")}</span>
              <span className="font-semibold text-stone-900">
                {currencySymbols[item.currency] ?? `${item.currency} `}
                {Math.round(item.price).toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-500">{t("wearCount")}</span>
              <span className="font-semibold text-stone-900">{item.wearCount}</span>
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          <button
            type="button"
            onClick={async () => {
              await markItemWorn(item.id);
            }}
            className="w-full rounded-[18px] bg-[#a9c8b5] px-4 py-4 text-sm font-semibold text-stone-900 shadow-[0_12px_24px_rgba(89,125,104,0.22)]"
          >
            {t("markAsWorn")}
          </button>
          <button type="button" className="w-full rounded-[18px] border border-stone-200 bg-white px-4 py-4 text-sm font-semibold text-stone-900">
            {t("addToOutfit")}
          </button>
          <button
            type="button"
            onClick={async () => {
              await sellItem(item.id);
              navigate("/marketplace");
            }}
            className="w-full rounded-[18px] border border-stone-200 bg-white px-4 py-4 text-sm font-semibold text-stone-900"
          >
            {t("sellThisItem")}
          </button>
        </div>

        <div className="mt-6 rounded-[24px] bg-white p-5 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
          <div className="mb-2 text-base font-semibold text-red-500">{t("dangerZone")}</div>
          <p className="mb-4 text-sm text-stone-500">{t("deleteDescription")}</p>
          <button
            type="button"
            onClick={async () => {
              await deleteItem(item.id);
              navigate("/closet");
            }}
            className="flex w-full items-center justify-center gap-2 rounded-[18px] bg-red-500 px-4 py-4 text-sm font-semibold text-white"
          >
            <Trash2 className="h-4 w-4" />
            {t("deleteItem")}
          </button>
        </div>
      </div>
    </div>
  );
}
