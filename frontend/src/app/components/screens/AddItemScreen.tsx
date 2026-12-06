import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useAppData } from "../../app-data";
import { ItemFormFields, type ItemFormState } from "../items/ItemFormFields";
import { fileToCompressedDataUrl } from "../items/item-image";
import { useI18n } from "../../i18n";

/** Renders the add-item flow for single image upload and batch library upload. */
export function AddItemScreen() {
  const navigate = useNavigate();
  const { language, t } = useI18n();
  const { createItem, reloadBootstrap } = useAppData();
  const [formState, setFormState] = useState<ItemFormState>(() => ({
    name: "",
    category: "",
    selectedSeasons: [],
    selectedColor: "Other",
    purchaseDate: "",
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
    }));
  }, [language]);

  const parsedPrice = Number(formState.price || 0);
  const canSaveSingle = Boolean(formState.previewImage) && Number.isFinite(parsedPrice) && parsedPrice >= 0;

  async function handleBatchFilesSelected(files: File[]) {
    try {
      setIsSaving(true);
      const images = await Promise.all(files.map((file) => fileToCompressedDataUrl(file)));
      let createdCount = 0;

      // Batch mode creates one item per image and keeps metadata empty by default.
      for (const image of images) {
        await createItem({
          name: "",
          category: "",
          color: "Other",
          season: "",
          purchase_date: "",
          price: 0,
          currency: formState.currency,
          image,
        });
        createdCount += 1;
      }

      await reloadBootstrap();
      toast.success(t("batchUploadSuccess", { count: createdCount }));
      navigate("/closet", { replace: true });
    } catch (error) {
      console.error("Failed to batch save items", error);
      toast.error(t("batchUploadError"));
    } finally {
      setIsSaving(false);
    }
  }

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
        <ItemFormFields
          value={formState}
          onChange={setFormState}
          allowBatchLibraryUpload
          isImageSelectionDisabled={isSaving}
          onBatchFilesSelected={handleBatchFilesSelected}
        />
      </div>

      <div className="mt-5 grid gap-3">
        <button
          type="button"
          disabled={isSaving || !canSaveSingle}
          onClick={async () => {
            try {
              setIsSaving(true);
              await createItem({
                name: formState.name.trim(),
                category: formState.category,
                color: formState.selectedColor,
                season: formState.selectedSeasons.join("/"),
                purchase_date: formState.purchaseDate,
                price: parsedPrice,
                currency: formState.currency,
                image: formState.previewImage,
              });
              await reloadBootstrap();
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
