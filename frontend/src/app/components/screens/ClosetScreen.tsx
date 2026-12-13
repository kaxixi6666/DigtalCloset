import { convertCurrency, formatCurrency, getPreferredCurrency, type CurrencyCode } from "../../currency";
import { ProtectedImage } from "../items/ProtectedImage";
import { useEffect, useMemo, useState } from "react";
import { Plus, ChevronDown, Shirt } from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useAppData } from "../../app-data";
import type { ClosetItem, Outfit } from "../../types";
import { useI18n } from "../../i18n";

const displayCurrencies = ["JPY", "USD", "RMB"] as const;

const getItemTags = (item: ClosetItem) => {
  // Multi-season items are stored as slash-delimited labels.
  const seasons = item.season ? item.season.split("/").map((tag) => tag.trim()) : ["All Season"];
  return seasons;
};

const getOutfitPreviewItems = (outfit: Outfit, items: ClosetItem[]) => {
  return (outfit.itemIds ?? []).map((id) => items.find((item) => item.id === id)).filter(Boolean) as ClosetItem[];
};

const getLocalizedCategoryLabel = (category: string, t: ReturnType<typeof useI18n>["t"]) => {
  if (category === "Tops") return t("categoryTops");
  if (category === "Bottoms") return t("categoryBottoms");
  if (category === "Dresses") return t("categoryDresses");
  if (category === "Shoes") return t("categoryShoes");
  if (category === "Outerwear") return t("categoryOuterwear");
  if (category === "Accessories") return t("categoryAccessories");
  if (category === "Sets") return t("categorySets");
  return category;
};

const getLocalizedSeasonLabel = (season: string, t: ReturnType<typeof useI18n>["t"]) => {
  if (season === "All") return t("filterAll");
  if (season === "Spring") return t("spring");
  if (season === "Summer") return t("summer");
  if (season === "Autumn" || season === "Fall") return t("autumn");
  if (season === "Winter") return t("winter");
  return season;
};

/** Renders the closet dashboard with item filters, outfit previews, and value totals. */
export function ClosetScreen() {
  const navigate = useNavigate();
  const { language, t } = useI18n();
  const { items, outfits, deleteItem, deleteOutfit, isLoading } = useAppData();
  const [selectedFilter, setSelectedFilter] = useState("All");
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(() =>
    getPreferredCurrency(language),
  );
  const [outfitPendingDelete, setOutfitPendingDelete] = useState<(Outfit & { previewItems: ClosetItem[] }) | null>(null);
  const [isDeletingOutfit, setIsDeletingOutfit] = useState(false);

  useEffect(() => {
    setSelectedCurrency(getPreferredCurrency(language));
  }, [language]);

  const filters = [
    { value: "All", label: t("filterAll") },
    { value: "Spring", label: t("filterSpring") },
    { value: "Summer", label: t("filterSummer") },
    { value: "Autumn", label: t("filterAutumn") },
    { value: "Winter", label: t("filterWinter") },
    { value: "Tops", label: t("categoryTops") },
    { value: "Bottoms", label: t("categoryBottoms") },
    { value: "Dresses", label: t("categoryDresses") },
    { value: "Shoes", label: t("categoryShoes") },
    { value: "Outerwear", label: t("categoryOuterwear") },
    { value: "Accessories", label: t("categoryAccessories") },
    { value: "Sets", label: t("categorySets") },
  ];

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedFilter === "All") return true;
      if (selectedFilter === "Spring") return (item.season || "").includes("Spring");
      if (selectedFilter === "Summer") return (item.season || "").includes("Summer");
      if (selectedFilter === "Autumn") return (item.season || "").includes("Autumn") || (item.season || "").includes("Fall");
      if (selectedFilter === "Winter") return (item.season || "").includes("Winter");
      if (selectedFilter === "Sets") return false;
      return item.category === selectedFilter;
    });
  }, [items, selectedFilter]);

  const totalValue = useMemo(
    () => items.reduce((sum, item) => sum + convertCurrency(item.price, item.currency, selectedCurrency), 0),
    [items, selectedCurrency],
  );
  const outfitCards = useMemo(
    () =>
      outfits
        .map((outfit) => ({
          ...outfit,
          previewItems: getOutfitPreviewItems(outfit, items),
        }))
        .filter((outfit) => outfit.previewItems.length > 0),
    [items, outfits],
  );
  const showingSets = selectedFilter === "Sets";

  return (
    <div className="min-h-full bg-[#f7f4ef] px-4 pb-28 pt-6">
      <div className="mb-4">
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-stone-900">{t("closetTitle")}</h1>
      </div>

      <section className="rounded-[24px] bg-white p-5 shadow-[0_12px_30px_rgba(43,37,28,0.08)]">
        <div className="mb-3 flex items-center justify-between text-sm text-stone-500">
          <span>{t("totalValue")}</span>
          <div className="relative">
            <select
              aria-label={t("currency")}
              value={selectedCurrency}
              onChange={(event) => setSelectedCurrency(event.target.value as CurrencyCode)}
              className="h-10 appearance-none rounded-full bg-[#f4efe7] pl-4 pr-9 text-sm font-medium text-stone-800"
            >
              {displayCurrencies.map((code) => (
                <option key={code} value={code}>{code === "RMB" ? "CNY" : code}</option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3 h-4 w-4" />
          </div>
        </div>
        <div className="text-[clamp(1.6rem,8vw,2.25rem)] font-bold leading-tight tracking-[-0.04em] text-stone-900 [overflow-wrap:anywhere]">
          {formatCurrency(selectedCurrency, totalValue)}
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">
          <span className="inline-flex items-center gap-2 text-sm text-stone-600">
            <span className="rounded-full bg-[#e7f1eb] p-2 text-[#40634e]">
              <Shirt aria-hidden="true" className="h-4 w-4" />
            </span>
            {t("totalItems")}
          </span>
          <span className="text-xl font-semibold tabular-nums text-stone-900">{items.length.toLocaleString()}</span>
        </div>
      </section>

      <div className="mt-4 flex flex-wrap gap-2">
        {filters.map((filter) => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setSelectedFilter(filter.value)}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition ${
              selectedFilter === filter.value
                ? "bg-[#a9c8b5] text-stone-900"
                : "bg-white text-stone-600 shadow-[0_6px_16px_rgba(43,37,28,0.05)]"
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        {showingSets
          ? outfitCards.map((outfit) => {
              const previewItems = outfit.previewItems ?? [];
              const visiblePreviewItems = previewItems.slice(0, 4);

              return (
                <button
                  key={outfit.id}
                  type="button"
                  onClick={() => setOutfitPendingDelete(outfit)}
                  className="overflow-hidden rounded-[22px] bg-white text-left shadow-[0_12px_30px_rgba(43,37,28,0.06)] transition active:scale-[0.98]"
                >
                  <div className="grid aspect-[0.88] grid-cols-2 grid-rows-2 gap-1 bg-[#ebe3d8] p-1">
                    {visiblePreviewItems.map((item) => (
                      <ProtectedImage loading="lazy" decoding="async" key={item.id} src={item.image} alt={item.name} className="h-full w-full rounded-[14px] object-cover" />
                    ))}
                    {Array.from({ length: Math.max(0, 4 - visiblePreviewItems.length) }).map((_, index) => (
                      <div key={index} className="rounded-[14px] bg-[#f2ece4]" />
                    ))}
                  </div>
                  <div className="space-y-3 p-3">
                    <div className="inline-flex rounded-full bg-[#dce7f2] px-3 py-1 text-xs font-semibold text-stone-800">
                      {t("filterSets")}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-stone-900">{outfit.name}</div>
                      <div className="mt-1 text-xs text-stone-500">{outfit.createdDate}</div>
                    </div>
                  </div>
                </button>
              );
            })
          : filteredItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(`/item/${item.id}`)}
                onContextMenu={async (event) => {
                  event.preventDefault();
                  await deleteItem(item.id);
                }}
                className="overflow-hidden rounded-[22px] bg-white text-left shadow-[0_12px_30px_rgba(43,37,28,0.06)] transition active:scale-[0.98]"
              >
                <div className="aspect-[0.88] w-full bg-[#ebe3d8]">
                  <ProtectedImage loading="lazy" decoding="async" src={item.image} alt={item.name} className="h-full w-full object-cover" />
                </div>
                <div className="space-y-3 p-3">
                  <div className="inline-flex rounded-full bg-[#dce7f2] px-3 py-1 text-xs font-semibold text-stone-800">
                    {getLocalizedCategoryLabel(item.category, t)}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {getItemTags(item).map((tag) => (
                      <span key={tag} className="rounded-full bg-[#f6f2eb] px-2.5 py-1 text-[11px] font-medium text-stone-500">
                        {tag === "All Season" ? t("allSeason") : getLocalizedSeasonLabel(tag, t)}
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            ))}
      </div>

      {((showingSets && outfitCards.length === 0) || (!showingSets && filteredItems.length === 0)) && (
        <div className="mt-10 rounded-[24px] bg-white px-6 py-12 text-center text-stone-500 shadow-[0_12px_30px_rgba(43,37,28,0.06)]">
          {isLoading ? t("loading") : t("closetEmpty")}
        </div>
      )}

      <button
        type="button"
        onClick={() => navigate("/add-item")}
        className="fixed bottom-20 right-6 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-[#a9c8b5] text-stone-900 shadow-[0_16px_28px_rgba(89,125,104,0.32)]"
      >
        <Plus className="h-6 w-6" />
      </button>

      {outfitPendingDelete && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/35 px-4 pb-6 pt-12">
          <div className="w-full max-w-md rounded-[24px] bg-white p-5 shadow-[0_18px_40px_rgba(43,37,28,0.18)]">
            <div className="text-lg font-semibold text-stone-900">{t("deleteSetTitle")}</div>
            <p className="mt-2 text-sm text-stone-500">{t("deleteSetDescription")}</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setOutfitPendingDelete(null)}
                className="rounded-[18px] border border-stone-200 bg-white px-4 py-3.5 text-sm font-semibold text-stone-900"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={isDeletingOutfit}
                onClick={async () => {
                  try {
                    setIsDeletingOutfit(true);
                    await deleteOutfit(outfitPendingDelete.id);
                    setOutfitPendingDelete(null);
                    toast.success(t("setDeleted"));
                  } finally {
                    setIsDeletingOutfit(false);
                  }
                }}
                className="rounded-[18px] bg-[#a9c8b5] px-4 py-3.5 text-sm font-semibold text-stone-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeletingOutfit ? t("saving") : t("confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
