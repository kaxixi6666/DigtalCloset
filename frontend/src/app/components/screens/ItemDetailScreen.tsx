import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ArrowLeft, ChevronDown, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "../../app-data";
import { formatPriceByLanguage } from "../../currency";
import { ItemFormFields, type ItemFormState } from "../items/ItemFormFields";
import { useI18n } from "../../i18n";
const saleCurrencies = ["JPY", "RMB", "USD", "EUR", "THB"] as const;
const scoreOptions = [100, 80, 60, 30, 0] as const;

export function ItemDetailScreen() {
  const navigate = useNavigate();
  const { language, t } = useI18n();
  const { items, deleteItem, markItemWorn, rateItem, sellItem, updateItem } = useAppData();
  const { id } = useParams();
  const [isSellDialogOpen, setIsSellDialogOpen] = useState(false);
  const [isScoreDialogOpen, setIsScoreDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [salePrice, setSalePrice] = useState("");
  const [saleCurrency, setSaleCurrency] = useState<string>("USD");
  const [isSelling, setIsSelling] = useState(false);
  const [selectedScore, setSelectedScore] = useState<number | null>(null);
  const [isScoring, setIsScoring] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const item = items.find((entry) => entry.id === id);
  const [editFormState, setEditFormState] = useState<ItemFormState | null>(null);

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
  const parsedSalePrice = Number(salePrice);
  const activeEditState = editFormState ?? {
    name: item.name,
    category: item.category,
    selectedSeasons: seasons.filter((season) => season !== "All Season"),
    selectedColor: item.color,
    purchaseDate: item.purchaseDate,
    price: String(item.price),
    currency: item.currency,
    previewImage: item.image,
  };
  const parsedEditPrice = Number(activeEditState.price);
  const canSaveEdit =
    activeEditState.name.trim().length > 0 &&
    activeEditState.purchaseDate.trim().length > 0 &&
    Number.isFinite(parsedEditPrice) &&
    parsedEditPrice >= 0;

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
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-stone-900">{item.name}</h1>
            <button
              type="button"
              onClick={() => {
                setEditFormState({
                  name: item.name,
                  category: item.category,
                  selectedSeasons: seasons.filter((season) => season !== "All Season"),
                  selectedColor: item.color,
                  purchaseDate: item.purchaseDate,
                  price: String(item.price),
                  currency: item.currency,
                  previewImage: item.image,
                });
                setIsEditDialogOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-full border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700"
            >
              <Pencil className="h-3.5 w-3.5" />
              {t("editItem")}
            </button>
          </div>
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
              <span className="font-semibold text-stone-900">{formatPriceByLanguage(item.price, item.currency, language)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-500">{t("wearCount")}</span>
              <span className="font-semibold text-stone-900">{item.wearCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-500">{t("itemScore")}</span>
              <span className="font-semibold text-stone-900">{item.score ?? "-"}</span>
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          <button
            type="button"
            onClick={async () => {
              await markItemWorn(item.id);
              toast.success(t("wornCountIncreased"));
            }}
            className="w-full rounded-[18px] bg-[#a9c8b5] px-4 py-4 text-sm font-semibold text-stone-900 shadow-[0_12px_24px_rgba(89,125,104,0.22)]"
          >
            {t("markAsWorn")}
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedScore(item.score);
              setIsScoreDialogOpen(true);
            }}
            className="w-full rounded-[18px] border border-stone-200 bg-white px-4 py-4 text-sm font-semibold text-stone-900"
          >
            {t("rateThisItem")}
          </button>
          <button
            type="button"
            onClick={() => {
              setSalePrice(String(Math.round(item.price)));
              setSaleCurrency(item.currency);
              setIsSellDialogOpen(true);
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

      {isSellDialogOpen && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/35 px-4 pb-6 pt-12">
          <div className="w-full max-w-md rounded-[24px] bg-white p-5 shadow-[0_18px_40px_rgba(43,37,28,0.18)]">
            <div className="text-lg font-semibold text-stone-900">{t("sellPricePromptTitle")}</div>
            <p className="mt-2 text-sm text-stone-500">{t("sellPricePromptDescription")}</p>
            <label className="mt-4 grid gap-2">
              <span className="text-sm font-medium text-stone-700">{t("sellingPrice")}</span>
              <div className="grid grid-cols-[112px_1fr] gap-2">
                <div className="relative">
                  <select
                    value={saleCurrency}
                    onChange={(event) => setSaleCurrency(event.target.value)}
                    className="w-full appearance-none rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm font-semibold text-stone-900 outline-none"
                  >
                    {saleCurrencies.map((entry) => (
                      <option key={entry} value={entry}>
                        {entry}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                </div>
                <div className="flex items-center gap-2 rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5">
                  <span className="text-sm font-semibold text-stone-700">
                    {saleCurrency === "JPY" ? "¥" : saleCurrency === "RMB" ? "CN¥" : saleCurrency === "USD" ? "$" : saleCurrency === "EUR" ? "€" : "฿"}
                  </span>
                  <input
                    value={salePrice}
                    onChange={(event) => setSalePrice(event.target.value.replace(/[^\d.]/g, ""))}
                    inputMode="decimal"
                    className="w-full bg-transparent text-sm text-stone-900 outline-none"
                  />
                </div>
              </div>
            </label>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsSellDialogOpen(false)}
                className="rounded-[18px] border border-stone-200 bg-white px-4 py-3.5 text-sm font-semibold text-stone-900"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={isSelling || !Number.isFinite(parsedSalePrice) || parsedSalePrice <= 0}
                onClick={async () => {
                  try {
                    setIsSelling(true);
                    await sellItem(item.id, parsedSalePrice, saleCurrency);
                    toast.success(t("listingCreated"));
                    setIsSellDialogOpen(false);
                    navigate("/marketplace");
                  } catch {
                    toast.error(t("listingCreateError"));
                  } finally {
                    setIsSelling(false);
                  }
                }}
                className="rounded-[18px] bg-[#a9c8b5] px-4 py-3.5 text-sm font-semibold text-stone-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSelling ? t("saving") : t("save")}
              </button>
            </div>
          </div>
        </div>
      )}

      {isEditDialogOpen && (
        <div className="fixed inset-0 z-30 overflow-y-auto bg-black/35 px-4 py-6">
          <div className="mx-auto w-full max-w-xl rounded-[24px] bg-white p-5 shadow-[0_18px_40px_rgba(43,37,28,0.18)]">
            <div className="text-lg font-semibold text-stone-900">{t("editItemTitle")}</div>
            <p className="mt-2 text-sm text-stone-500">{t("editItemDescription")}</p>
            <div className="mt-5">
              <ItemFormFields value={activeEditState} onChange={(next) => setEditFormState(next)} />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsEditDialogOpen(false)}
                className="rounded-[18px] border border-stone-200 bg-white px-4 py-3.5 text-sm font-semibold text-stone-900"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={isUpdating || !canSaveEdit}
                onClick={async () => {
                  try {
                    setIsUpdating(true);
                    await updateItem(item.id, {
                      name: activeEditState.name.trim(),
                      category: activeEditState.category,
                      color: activeEditState.selectedColor,
                      season: activeEditState.selectedSeasons.join("/") || "All Season",
                      purchase_date: activeEditState.purchaseDate,
                      price: parsedEditPrice,
                      currency: activeEditState.currency,
                      image: activeEditState.previewImage,
                    });
                    setIsEditDialogOpen(false);
                    toast.success(t("itemUpdateSuccess"));
                  } catch (error) {
                    console.error("Failed to update item", error);
                    toast.error(t("itemUpdateError"));
                  } finally {
                    setIsUpdating(false);
                  }
                }}
                className="rounded-[18px] bg-[#a9c8b5] px-4 py-3.5 text-sm font-semibold text-stone-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isUpdating ? t("saving") : t("save")}
              </button>
            </div>
          </div>
        </div>
      )}

      {isScoreDialogOpen && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/35 px-4 pb-6 pt-12">
          <div className="w-full max-w-md rounded-[24px] bg-white p-5 shadow-[0_18px_40px_rgba(43,37,28,0.18)]">
            <div className="text-lg font-semibold text-stone-900">{t("scoreThisItem")}</div>
            <p className="mt-2 text-sm text-stone-500">{t("chooseScore")}</p>
            <div className="mt-4 grid grid-cols-5 gap-2">
              {scoreOptions.map((score) => (
                <button
                  key={score}
                  type="button"
                  onClick={() => setSelectedScore(score)}
                  className={`rounded-[18px] px-3 py-3 text-sm font-semibold transition ${
                    selectedScore === score
                      ? "bg-[#a9c8b5] text-stone-900"
                      : "border border-stone-200 bg-white text-stone-700"
                  }`}
                >
                  {score}
                </button>
              ))}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsScoreDialogOpen(false)}
                className="rounded-[18px] border border-stone-200 bg-white px-4 py-3.5 text-sm font-semibold text-stone-900"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={isScoring || selectedScore === null}
                onClick={async () => {
                  if (selectedScore === null) return;
                  try {
                    setIsScoring(true);
                    await rateItem(item.id, selectedScore);
                    setIsScoreDialogOpen(false);
                    toast.success(t("thanksForCompanionship"));
                  } finally {
                    setIsScoring(false);
                  }
                }}
                className="rounded-[18px] bg-[#a9c8b5] px-4 py-3.5 text-sm font-semibold text-stone-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isScoring ? t("saving") : t("confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
