import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useAppData } from "../../app-data";
import { ItemFormFields, type ItemFormState } from "../items/ItemFormFields";
import { useI18n } from "../../i18n";

export function AddItemScreen() {
  const navigate = useNavigate();
  const { language, t } = useI18n();
  const { createItem } = useAppData();
  const [formState, setFormState] = useState<ItemFormState>(() => ({
    name: t("newClosetItemDefaultName"),
    category: "Tops",
    selectedSeasons: ["Summer"],
    selectedColor: "Beige",
    purchaseDate: "2026-03-29",
    price: "",
    currency:
    language === "zh" ? "RMB" : language === "ja" ? "JPY" : language === "th" ? "THB" : "USD",
    previewImage: null,
  }));
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setFormState((current) => ({
      ...current,
      currency: language === "zh" ? "RMB" : language === "ja" ? "JPY" : language === "th" ? "THB" : "USD",
      name: current.name === "" || current.name === t("newClosetItemDefaultName") ? t("newClosetItemDefaultName") : current.name,
    }));
  }, [language, t]);

  return (
    <div className="min-h-full bg-[#f7f4ef] px-4 pb-10 pt-5">
      <div className="mb-5 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-stone-700 shadow-[0_8px_18px_rgba(43,37,28,0.07)]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-stone-900">{t("addItemTitle")}</h1>
      </div>

      <div className="rounded-[24px] bg-white p-5 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
        <ItemFormFields value={formState} onChange={setFormState} />
      </div>

      <div className="mt-5 grid gap-3">
        <button
          type="button"
          disabled={isSaving}
          onClick={async () => {
            try {
              setIsSaving(true);
              await createItem({
                name: formState.name.trim() || t("newClosetItemDefaultName"),
                category: formState.category,
                color: formState.selectedColor,
                season: formState.selectedSeasons.join("/") || "All Season",
                purchase_date: formState.purchaseDate,
                price: Number(formState.price || 0),
                currency: formState.currency,
                image: formState.previewImage,
              });
              toast.success(t("itemSaveSuccess"));
              navigate("/closet", { replace: true });
            } catch (error) {
              console.error("Failed to save item", error);
              toast.error(t("itemSaveError"));
            } finally {
              setIsSaving(false);
            }
          }}
          className="rounded-[18px] bg-[#a9c8b5] px-4 py-4 text-sm font-semibold text-stone-900 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSaving ? t("saving") : t("save")}
        </button>
        <button type="button" onClick={() => navigate(-1)} className="rounded-[18px] border border-stone-200 bg-white px-4 py-4 text-sm font-semibold text-stone-900">
          {t("cancel")}
        </button>
      </div>
    </div>
  );
}
