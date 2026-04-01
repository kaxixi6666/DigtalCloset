import { useMemo, useState } from "react";
import { Heart } from "lucide-react";
import { useNavigate } from "react-router";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";

const currencySymbols: Record<string, string> = {
  JPY: "¥",
  RMB: "CN¥",
  USD: "$",
  EUR: "€",
  THB: "฿",
};

const priceFilters = ["Any Price", "Under ¥3000", "Under ¥5000"];
const distanceFilters = ["Any Distance", "0.8 km", "1.2 km", "2.0 km"];
const seasonFilters = ["Any Season", "Summer", "Winter", "All Season"];

const itemDistances: Record<string, string> = {
  m1: "0.8 km",
  m2: "2.0 km",
  m3: "1.2 km",
  m4: "0.8 km",
  m5: "2.0 km",
  m6: "1.2 km",
};

const nearbyIds = new Set(["m1", "m4", "m6"]);

export function MarketplaceScreen() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { marketplaceItems, toggleMarketplaceFavorite } = useAppData();
  const [selectedPrice, setSelectedPrice] = useState("Any Price");
  const [selectedDistance, setSelectedDistance] = useState("Any Distance");
  const [selectedSeason, setSelectedSeason] = useState("Any Season");
  const [selectedTab, setSelectedTab] = useState<"All" | "Nearby">("All");

  const localizedPriceLabels: Record<string, string> = {
    "Any Price": t("anyPrice"),
    "Under ¥3000": t("under3000"),
    "Under ¥5000": t("under5000"),
  };
  const localizedDistanceLabels: Record<string, string> = {
    "Any Distance": t("anyDistance"),
    "0.8 km": "0.8 km",
    "1.2 km": "1.2 km",
    "2.0 km": "2.0 km",
  };
  const localizedSeasonLabels: Record<string, string> = {
    "Any Season": t("anySeason"),
    Summer: t("summer"),
    Winter: t("winter"),
    "All Season": t("allSeason"),
  };

  const filteredItems = useMemo(() => {
    return marketplaceItems.filter((item) => {
      const matchesTab = selectedTab === "All" || item.isNearby || nearbyIds.has(item.id);
      const matchesDistance = selectedDistance === "Any Distance" || selectedDistance === item.distance;
      const matchesSeason = selectedSeason === "Any Season" || selectedSeason === (item.season || "All Season");
      const yenPrice = item.price * 110;
      const matchesPrice =
        selectedPrice === "Any Price" ||
        (selectedPrice === "Under ¥3000" && yenPrice < 3000) ||
        (selectedPrice === "Under ¥5000" && yenPrice < 5000);

      return matchesTab && matchesDistance && matchesSeason && matchesPrice;
    });
  }, [marketplaceItems, selectedDistance, selectedPrice, selectedSeason, selectedTab]);

  return (
    <div className="min-h-full bg-[#f7f4ef] px-4 pb-10 pt-6">
      <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-stone-900">{t("marketplaceTitle")}</h1>

      <div className="mt-4 flex gap-2 overflow-x-auto scrollbar-hide">
        {[selectedPrice, selectedDistance, selectedSeason].map((filter, index) => (
          <button
            key={`${filter}-${index}`}
            type="button"
            onClick={() => {
              if (index === 0) {
                setSelectedPrice(priceFilters[(priceFilters.indexOf(selectedPrice) + 1) % priceFilters.length]);
              }
              if (index === 1) {
                setSelectedDistance(distanceFilters[(distanceFilters.indexOf(selectedDistance) + 1) % distanceFilters.length]);
              }
              if (index === 2) {
                setSelectedSeason(seasonFilters[(seasonFilters.indexOf(selectedSeason) + 1) % seasonFilters.length]);
              }
            }}
            className="whitespace-nowrap rounded-full bg-white px-4 py-2 text-sm font-medium text-stone-700 shadow-[0_8px_18px_rgba(43,37,28,0.05)]"
          >
            {index === 0 ? localizedPriceLabels[filter] : index === 1 ? localizedDistanceLabels[filter] : localizedSeasonLabels[filter]}
          </button>
        ))}
      </div>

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

      <div className="mt-5 space-y-3">
        {filteredItems.map((item) => {
          const distance = item.distance;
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
              <div className="relative aspect-[1.42] w-full bg-[#e8e2d8]">
                <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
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
                <div className="flex items-center justify-between">
                  <div className="text-lg font-semibold text-stone-900">
                    {currencySymbols[item.currency] ?? `${item.currency} `}
                    {Math.round(item.price).toLocaleString()}
                  </div>
                  <span className="rounded-full bg-[#f6f2eb] px-3 py-1 text-xs font-medium text-stone-600">
                    {item.condition === "Excellent" ? t("excellent") : item.condition === "Good" ? t("good") : item.condition}
                  </span>
                </div>
                <div className="flex gap-2 text-xs font-medium text-stone-500">
                  <span className="rounded-full bg-[#f6f2eb] px-3 py-1">{distance}</span>
                  <span className="rounded-full bg-[#f6f2eb] px-3 py-1">{localizedSeasonLabels[item.season || "All Season"]}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
