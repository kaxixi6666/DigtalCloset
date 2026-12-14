import { getPreferredCurrency } from "../../currency";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useAppData } from "../../app-data";
import { ItemFormFields, type ItemFormState } from "../items/ItemFormFields";
import { fileToCompressedDataUrl } from "../items/item-image";
import { useI18n } from "../../i18n";

/** Renders the add-item flow for single image upload and batch library upload. */
export function AddItemScreen({ onClose }: { onClose?: () => void }) {
  const navigate = useNavigate();
  const { language, t } = useI18n();
  const { createItem } = useAppData();
  const [formState, setFormState] = useState<ItemFormState>(() => ({
    name: "",
    category: "",
    selectedSeasons: [],
    selectedColor: "Other",
    purchaseDate: "",
    price: "",
    currency: getPreferredCurrency(language),
    previewImage: null,
  }));
  const [isSaving, setIsSaving] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ completed: number; total: number } | null>(null);

  useEffect(() => {
    setFormState((current) => ({
      ...current,
      currency: getPreferredCurrency(language),
    }));
  }, [language]);

  const finish = () => {
    if (onClose) onClose();
    else navigate("/closet", { replace: true });
  };

  const parsedPrice = Number(formState.price || 0);
  const canSaveSingle = Boolean(formState.previewImage) && Number.isFinite(parsedPrice) && parsedPrice >= 0;

  async function handleBatchFilesSelected(files: File[]) {
    if (files.length === 0) return;
    let createdCount = 0;
    try {
      setIsSaving(true);
      setBatchProgress({ completed: 0, total: files.length });

      // Batch mode creates one item per image and keeps metadata empty by default.
      for (const file of files) {
        const image = await fileToCompressedDataUrl(file);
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
        setBatchProgress({ completed: createdCount, total: files.length });
      }

      toast.success(t("batchUploadSuccess", { count: createdCount }));
      finish();
    } catch (error) {
      console.error("Failed to batch save items", error);
      if (createdCount > 0) toast.success(t("batchUploadSuccess", { count: createdCount }));
      toast.error(t("batchUploadError"));
    } finally {
      setIsSaving(false);
      setBatchProgress(null);
    }
  }

  return (
    <div className="add-page min-h-full bg-[#f7f4ef] px-4 pb-10 pt-5">
      {!onClose && <div className="mb-5 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-stone-700 shadow-[0_8px_18px_rgba(43,37,28,0.07)]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-stone-900">{t("addItemTitle")}</h1>
      </div>}

      {batchProgress && <p role="status" className="mb-4 text-sm text-stone-600">{t("saving")} {batchProgress.completed}/{batchProgress.total}</p>}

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
              toast.success(t("itemSaveSuccess"));
              finish();
            } catch (error) {
              console.error("Failed to save item", error);
              toast.error(t("itemSaveError"));
            } finally {
              setIsSaving(false);
            }
          }}
          className="rounded-[18px] bg-[#a9c8b5] px-4 py-4 text-sm font-semibold text-stone-900 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSaving ? `${t("saving")}${batchProgress ? ` ${batchProgress.completed}/${batchProgress.total}` : ""}` : t("save")}
        </button>
        <button type="button" onClick={onClose ?? (() => navigate(-1))} className="rounded-[18px] border border-stone-200 bg-white px-4 py-4 text-sm font-semibold text-stone-900">
          {t("cancel")}
        </button>
      </div>
    </div>
  );
}
