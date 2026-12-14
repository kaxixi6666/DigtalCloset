import { ProtectedImage } from "../items/ProtectedImage";
import { useMemo, useState } from "react";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";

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

/** Renders the outfit builder and saves outfits from two to four selected items. */
export function OutfitScreen() {
  const { t } = useI18n();
  const { items, createOutfit } = useAppData();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("All");

  const categoryFilters = useMemo(
    () => [
      { value: "All", label: t("filterAll") },
      ...Array.from(new Set(items.map((item) => item.category).filter(Boolean))).map((category) => ({
        value: category,
        label: getLocalizedCategoryLabel(category, t),
      })),
    ],
    [items, t],
  );

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.includes(item.id)),
    [items, selectedIds],
  );

  const filteredItems = useMemo(
    () => items.filter((item) => selectedCategory === "All" || item.category === selectedCategory),
    [items, selectedCategory],
  );

  const toggleItem = (id: string) => {
    setSelectedIds((current) => {
      if (current.includes(id)) {
        return current.filter((entry) => entry !== id);
      }
      if (current.length >= 4) {
        // The UI caps outfits at four selected closet items.
        return current;
      }
      return [...current, id];
    });
  };

  return (
    <div className="min-h-full bg-[#f7f4ef] px-4 pb-10 pt-6">
      <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-stone-900">{t("outfitBuilderTitle")}</h1>

      <section className="mt-4 rounded-[24px] bg-white p-5 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
        <div className="mb-2 text-base font-semibold text-stone-900">{t("selectedItemsPreview")}</div>
        <div className="mb-4 text-sm text-stone-500">
          {selectedIds.length < 2 ? t("selectTwoToFour") : t("selectedCount", { count: selectedIds.length })}
        </div>
        {selectedItems.length > 0 ? (
          <div className="outfit-preview grid grid-cols-2 gap-3">
            {selectedItems.map((item) => (
              <div key={item.id} className="overflow-hidden rounded-[18px] bg-[#f2ece4]">
                <ProtectedImage loading="lazy" decoding="async" src={item.image} alt={item.name} className="aspect-[1.2] w-full object-cover" />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex h-44 items-center justify-center rounded-[20px] bg-[#f7f4ef] text-sm text-stone-500">
            {t("collagePlaceholder")}
          </div>
        )}
      </section>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={async () => {
            if (selectedIds.length < 2) return;
            await createOutfit(selectedIds);
            setSelectedIds([]);
          }}
          disabled={selectedIds.length < 2}
          className="rounded-[18px] bg-[#a9c8b5] px-4 py-4 text-sm font-semibold text-stone-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t("saveOutfit")}
        </button>
        <button
          type="button"
          onClick={() => setSelectedIds([])}
          className="rounded-[18px] border border-stone-200 bg-white px-4 py-4 text-sm font-semibold text-stone-900"
        >
          {t("clearSelection")}
        </button>
      </div>

      <section className="mt-4">
        <div className="mb-3 text-sm font-semibold text-stone-900">{t("outfitCategoryFilter")}</div>
        <div className="flex flex-wrap gap-2">
          {categoryFilters.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setSelectedCategory(filter.value)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                selectedCategory === filter.value
                  ? "bg-[#a9c8b5] text-stone-900"
                  : "bg-white text-stone-600 shadow-[0_6px_16px_rgba(43,37,28,0.05)]"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </section>

      <div className="outfit-grid mt-5 space-y-3">
        {filteredItems.map((item) => {
          const selected = selectedIds.includes(item.id);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => toggleItem(item.id)}
              className={`flex w-full items-center gap-3 rounded-[22px] p-3 text-left shadow-[0_12px_28px_rgba(43,37,28,0.05)] ${
                selected ? "bg-[#eef4ef] ring-2 ring-[#a9c8b5]" : "bg-white"
              }`}
            >
              <ProtectedImage loading="lazy" decoding="async" src={item.image} alt={item.name} className="h-24 w-24 rounded-[18px] object-cover" />
              <div className="flex-1">
                <div className="text-base font-semibold text-stone-900">{item.name}</div>
                <div className="mt-1 text-sm text-stone-500">{getLocalizedCategoryLabel(item.category, t)}</div>
                <div className="mt-3 inline-flex rounded-full bg-[#f6f2eb] px-3 py-1 text-xs font-medium text-stone-600">
                  {selected ? t("selected") : item.season || t("allSeason")}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {filteredItems.length === 0 && (
        <div className="mt-6 rounded-[24px] bg-white px-6 py-10 text-center text-sm text-stone-500 shadow-[0_12px_30px_rgba(43,37,28,0.06)]">
          {t("closetEmpty")}
        </div>
      )}
    </div>
  );
}
