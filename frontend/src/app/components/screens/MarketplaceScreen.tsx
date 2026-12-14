import { ProtectedImage } from "../items/ProtectedImage";
import { useMemo, useState } from "react";
import { Heart } from "lucide-react";
import { useNavigate } from "react-router";
import { useAppData } from "../../app-data";
import { formatPriceByLanguage } from "../../currency";
import { useI18n } from "../../i18n";

type SeasonFilter = "All" | "Spring" | "Summer" | "Autumn" | "Winter" | "Sets";
type PriceSort = "Default" | "LowToHigh" | "HighToLow";
type DistanceSort = "Default" | "Nearest" | "Farthest";

const seasonMatches = (itemSeason: string, filter: SeasonFilter) => {
  if (filter === "All") return true;
  if (filter === "Sets") return itemSeason === "Sets";
  return itemSeason.includes(filter);
};

const parseDistance = (distance: string) => {
  // Unknown distance labels sort after numeric distances.
  const numeric = Number.parseFloat(distance);
  return Number.isNaN(numeric) ? Number.POSITIVE_INFINITY : numeric;
};

/** Renders marketplace listings with favorite, season, price, and distance controls. */
export function MarketplaceScreen() {
  const navigate = useNavigate();
  const { language, t } = useI18n();
  const { marketplaceItems, toggleMarketplaceFavorite } = useAppData();
  const [selectedTab, setSelectedTab] = useState<"All" | "Nearby">("All");
  const [selectedSeason, setSelectedSeason] = useState<SeasonFilter>("All");
  const [priceSort, setPriceSort] = useState<PriceSort>("Default");
  const [distanceSort, setDistanceSort] = useState<DistanceSort>("Default");

  const seasonFilters: Array<{ value: SeasonFilter; label: string }> = [
    { value: "All", label: t("filterAll") },
    { value: "Spring", label: t("filterSpring") },
    { value: "Summer", label: t("filterSummer") },
    { value: "Autumn", label: t("filterAutumn") },
    { value: "Winter", label: t("filterWinter") },
    { value: "Sets", label: t("filterSets") },
  ];

  const priceSortLabel =
    priceSort === "Default" ? t("sortDefault") : priceSort === "LowToHigh" ? t("sortLowToHigh") : t("sortHighToLow");
  const distanceSortLabel =
    distanceSort === "Default" ? t("sortDefault") : distanceSort === "Nearest" ? t("sortNearest") : t("sortFarthest");

  const filteredItems = useMemo(() => {
    const scoped = marketplaceItems.filter((item) => {
      const matchesTab = selectedTab === "All" || item.isNearby;
      const matchesSeason = seasonMatches(item.season || "All", selectedSeason);
      return matchesTab && matchesSeason;
    });

    const sorted = [...scoped];

    if (priceSort !== "Default") {
      sorted.sort((a, b) => (priceSort === "LowToHigh" ? a.price - b.price : b.price - a.price));
    }

    if (distanceSort !== "Default") {
      sorted.sort((a, b) => {
        const delta = parseDistance(a.distance) - parseDistance(b.distance);
        return distanceSort === "Nearest" ? delta : -delta;
      });
    }

    return sorted;
  }, [distanceSort, marketplaceItems, priceSort, selectedSeason, selectedTab]);

  return (
    <div className="min-h-full bg-[#f7f4ef] px-4 pb-10 pt-6">
      <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-stone-900">{t("marketplaceTitle")}</h1>

      <div className="mt-4 flex gap-2">
        {(["All", "Nearby"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setSelectedTab(tab)}
            className={`rounded-full px-5 py-2.5 text-sm font-semibold ${
              selectedTab === tab ? "bg-[#a9c8b5] text-stone-900" : "bg-white text-stone-600"
            }`}
          >
            {tab === "All" ? t("filterAll") : t("nearby")}
          </button>
        ))}
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {seasonFilters.map((filter) => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setSelectedSeason(filter.value)}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition ${
              selectedSeason === filter.value
                ? "bg-[#a9c8b5] text-stone-900"
                : "bg-white text-stone-600 shadow-[0_6px_16px_rgba(43,37,28,0.05)]"
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="market-sort mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setPriceSort((current) => (current === "Default" ? "LowToHigh" : current === "LowToHigh" ? "HighToLow" : "Default"))}
          className="rounded-full bg-white px-4 py-2 text-sm font-medium text-stone-700 shadow-[0_8px_18px_rgba(43,37,28,0.05)]"
        >
          {t("sortPrice")}: {priceSortLabel}
        </button>
        <button
          type="button"
          onClick={() =>
            setDistanceSort((current) => (current === "Default" ? "Nearest" : current === "Nearest" ? "Farthest" : "Default"))
          }
          className="rounded-full bg-white px-4 py-2 text-sm font-medium text-stone-700 shadow-[0_8px_18px_rgba(43,37,28,0.05)]"
        >
          {t("sortDistance")}: {distanceSortLabel}
        </button>
      </div>

      <div className="catalog-grid mt-5 space-y-3">
        {filteredItems.map((item) => {
          const favorite = item.isFavorite;

          return (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => navigate(`/marketplace/${item.id}`)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  navigate(`/marketplace/${item.id}`);
                }
              }}
              className="w-full overflow-hidden rounded-[24px] bg-white text-left shadow-[0_14px_30px_rgba(43,37,28,0.06)]"
            >
              <div className="market-photo relative aspect-[1.42] w-full bg-[#e8e2d8]">
                <ProtectedImage loading="lazy" decoding="async" src={item.image} alt={item.name} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={async (event) => {
                    event.stopPropagation();
                    await toggleMarketplaceFavorite(item.id);
                  }}
                  className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-stone-600"
                >
                  <Heart className={`h-5 w-5 ${favorite ? "fill-[#c96c77] text-[#c96c77]" : ""}`} />
                </button>
              </div>
              <div className="grid gap-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <div className="text-lg font-semibold text-stone-900">{formatPriceByLanguage(item.price, item.currency, language)}</div>
                  <span className="rounded-full bg-[#f6f2eb] px-3 py-1 text-xs font-medium text-stone-600">
                    {item.condition === "Excellent" ? t("excellent") : item.condition === "Good" ? t("good") : item.condition}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 text-xs font-medium text-stone-500">
                  <span className="rounded-full bg-[#f6f2eb] px-3 py-1">{item.distance}</span>
                  <span className="rounded-full bg-[#f6f2eb] px-3 py-1">
                    {item.season === "Spring"
                      ? t("spring")
                      : item.season === "Summer"
                        ? t("summer")
                        : item.season === "Autumn"
                          ? t("autumn")
                          : item.season === "Winter"
                            ? t("winter")
                            : item.season === "Sets"
                              ? t("filterSets")
                              : t("allSeason")}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
