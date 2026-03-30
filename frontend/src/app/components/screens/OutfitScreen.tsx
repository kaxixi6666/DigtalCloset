import { useMemo, useState } from "react";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";

export function OutfitScreen() {
  const { t } = useI18n();
  const { items, createOutfit } = useAppData();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.includes(item.id)),
    [items, selectedIds],
  );

  const toggleItem = (id: string) => {
    setSelectedIds((current) => {
      if (current.includes(id)) {
        return current.filter((entry) => entry !== id);
      }
      if (current.length >= 4) {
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
          <div className="grid grid-cols-2 gap-3">
            {selectedItems.map((item) => (
              <div key={item.id} className="overflow-hidden rounded-[18px] bg-[#f2ece4]">
                <img src={item.image} alt={item.name} className="aspect-[1.2] w-full object-cover" />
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

      <div className="mt-5 space-y-3">
        {items.map((item) => {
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
              <img src={item.image} alt={item.name} className="h-24 w-24 rounded-[18px] object-cover" />
              <div className="flex-1">
                <div className="text-base font-semibold text-stone-900">{item.name}</div>
                <div className="mt-1 text-sm text-stone-500">{item.category}</div>
                <div className="mt-3 inline-flex rounded-full bg-[#f6f2eb] px-3 py-1 text-xs font-medium text-stone-600">
                  {selected ? t("selected") : item.season || t("allSeason")}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
