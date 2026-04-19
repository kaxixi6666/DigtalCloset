import { useRef, useState } from "react";
import { CalendarDays, Camera, ChevronDown, Image as ImageIcon, ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "../../i18n";
import { fileToCompressedDataUrl } from "./item-image";

export const itemCategories = ["Tops", "Bottoms", "Dresses", "Shoes", "Outerwear", "Accessories"];
export const itemSeasons = ["Spring", "Summer", "Autumn", "Winter"];
export const itemCurrencies = ["JPY", "RMB", "USD", "EUR", "THB"];

export interface ItemFormState {
  name: string;
  category: string;
  selectedSeasons: string[];
  selectedColor: string;
  purchaseDate: string;
  price: string;
  currency: string;
  previewImage: string | null;
}

interface ItemFormFieldsProps {
  value: ItemFormState;
  onChange: (next: ItemFormState) => void;
  allowBatchLibraryUpload?: boolean;
  isImageSelectionDisabled?: boolean;
  onBatchFilesSelected?: (files: File[]) => void | Promise<void>;
  wearCount?: string;
  onWearCountChange?: (wearCount: string) => void;
}

function getLocalizedSeasonLabel(season: string, t: (key: string) => string) {
  if (season === "Spring") return t("spring");
  if (season === "Summer") return t("summer");
  if (season === "Autumn" || season === "Fall") return t("autumn");
  if (season === "Winter") return t("winter");
  return season;
}

export function ItemFormFields({
  value,
  onChange,
  allowBatchLibraryUpload = false,
  isImageSelectionDisabled = false,
  onBatchFilesSelected,
  wearCount,
  onWearCountChange,
}: ItemFormFieldsProps) {
  const { t } = useI18n();
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const batchGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploadModeOpen, setIsUploadModeOpen] = useState(false);
  const localizedCategories = [
    { value: "Tops", label: t("categoryTops") },
    { value: "Bottoms", label: t("categoryBottoms") },
    { value: "Dresses", label: t("categoryDresses") },
    { value: "Shoes", label: t("categoryShoes") },
    { value: "Outerwear", label: t("categoryOuterwear") },
    { value: "Accessories", label: t("categoryAccessories") },
  ] as const;
  const localizedColors = [
    { name: "Beige", label: t("colorBeige"), value: "#d8c7b3" },
    { name: "White", label: t("colorWhite"), value: "#f5f3ee" },
    { name: "Blue", label: t("colorBlue"), value: "#b8cce0" },
    { name: "Black", label: t("colorBlack"), value: "#4b4743" },
    { name: "Green", label: t("colorGreen"), value: "#abc7b6" },
    { name: "Gray", label: t("colorGray"), value: "#9ca3af" },
    { name: "Brown", label: t("colorBrown"), value: "#8b6b4f" },
    { name: "Pink", label: t("colorPink"), value: "#e8b7c8" },
    { name: "Red", label: t("colorRed"), value: "#c96c77" },
    { name: "Yellow", label: t("colorYellow"), value: "#e7c86e" },
    { name: "Purple", label: t("colorPurple"), value: "#b8a7d9" },
    { name: "Orange", label: t("colorOrange"), value: "#de9b62" },
    { name: "Other", label: t("other"), value: "#ddd6ce" },
  ];

  const toggleSeason = (season: string) => {
    onChange({
      ...value,
      selectedSeasons: value.selectedSeasons.includes(season)
        ? value.selectedSeasons.filter((entry) => entry !== season)
        : [...value.selectedSeasons, season],
    });
  };

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void fileToCompressedDataUrl(file)
      .then((dataUrl) => onChange({ ...value, previewImage: dataUrl }))
      .catch((error) => {
        console.error("Failed to prepare item image", error);
        toast.error(t("itemSaveError"));
      });
  };

  const handleBatchImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    void onBatchFilesSelected?.(files);
  };

  return (
    <>
      <div className="grid gap-5">
        <label className="block text-sm font-medium text-stone-700">{t("image")}</label>
        <div className="-mt-2 overflow-hidden rounded-[20px] border border-dashed border-stone-300 bg-[#f7f4ef] p-4">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            capture="environment"
            onChange={handleImageChange}
          />
          <input ref={galleryInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
          <input
            ref={batchGalleryInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleBatchImageChange}
          />
          <div className="flex min-h-[190px] flex-col items-center justify-center">
            {value.previewImage ? (
              <img src={value.previewImage} alt="Preview" className="h-[190px] w-full rounded-2xl object-cover" />
            ) : (
              <>
                <ImagePlus className="h-9 w-9 text-stone-400" />
                <div className="mt-3 text-sm font-medium text-stone-600">{t("uploadImage")}</div>
              </>
            )}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={isImageSelectionDisabled}
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-[16px] bg-[#a9c8b5] px-4 py-3 text-sm font-semibold text-stone-900"
            >
              <Camera className="h-4 w-4" />
              {t("takePhoto")}
            </button>
            <button
              type="button"
              disabled={isImageSelectionDisabled}
              onClick={() => {
                if (allowBatchLibraryUpload) {
                  setIsUploadModeOpen(true);
                  return;
                }
                galleryInputRef.current?.click();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-[16px] border border-stone-200 bg-white px-4 py-3 text-sm font-semibold text-stone-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <ImageIcon className="h-4 w-4" />
              {t("chooseFromLibrary")}
            </button>
          </div>
          {value.previewImage && <div className="mt-3 text-sm text-stone-500">{t("imageSelected")}</div>}
        </div>

        <label className="grid gap-2">
          <span className="text-sm font-medium text-stone-700">{t("itemName")}</span>
          <input
            value={value.name}
            onChange={(event) => onChange({ ...value, name: event.target.value })}
            className="rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm text-stone-900 outline-none"
          />
        </label>

        <label className="grid gap-2">
          <span className="text-sm font-medium text-stone-700">{t("category")}</span>
          <div className="relative">
            <select
              value={value.category}
              onChange={(event) => onChange({ ...value, category: event.target.value })}
              className="w-full appearance-none rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm text-stone-900 outline-none"
            >
              <option value="">{t("emptyOption")}</option>
              {localizedCategories.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          </div>
        </label>

        <div>
          <span className="text-sm font-medium text-stone-700">{t("seasons")}</span>
          <div className="mt-3 flex flex-wrap gap-2">
            {itemSeasons.map((season) => (
              <button
                key={season}
                type="button"
                onClick={() => toggleSeason(season)}
                className={`rounded-full px-4 py-2 text-sm font-medium ${
                  value.selectedSeasons.includes(season) ? "bg-[#a9c8b5] text-stone-900" : "bg-[#f6f2eb] text-stone-600"
                }`}
              >
                {getLocalizedSeasonLabel(season, t)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="text-sm font-medium text-stone-700">{t("color")}</span>
          <div className="mt-3 flex flex-wrap gap-3">
            {localizedColors.map((color) => (
              <button
                key={color.name}
                type="button"
                onClick={() => onChange({ ...value, selectedColor: color.name })}
                className={`flex items-center gap-2 rounded-full px-3 py-2 ${
                  value.selectedColor === color.name ? "bg-[#f0ebe3] ring-2 ring-[#a9c8b5]" : "bg-white"
                }`}
              >
                <span className="h-5 w-5 rounded-full border border-stone-200" style={{ backgroundColor: color.value }} />
                <span className="text-sm text-stone-700">{color.label}</span>
              </button>
            ))}
          </div>
        </div>

        <label className="grid gap-2">
          <span className="text-sm font-medium text-stone-700">{t("purchaseDate")}</span>
          <div className="relative">
            <input
              type="date"
              value={value.purchaseDate}
              onChange={(event) => onChange({ ...value, purchaseDate: event.target.value })}
              className="w-full rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 pr-12 text-sm text-stone-900 outline-none"
            />
            <CalendarDays className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          </div>
        </label>

      <div className="grid grid-cols-[1fr_108px] gap-3">
        <label className="grid gap-2">
          <span className="text-sm font-medium text-stone-700">{t("price")}</span>
          <input
            value={value.price}
            onChange={(event) => onChange({ ...value, price: event.target.value })}
            inputMode="decimal"
            placeholder="0.00"
            className="rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm text-stone-900 outline-none"
          />
        </label>
        <label className="grid gap-2">
          <span className="text-sm font-medium text-stone-700">{t("currency")}</span>
          <div className="relative">
            <select
              value={value.currency}
              onChange={(event) => onChange({ ...value, currency: event.target.value })}
              className="w-full appearance-none rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm text-stone-900 outline-none"
            >
              {itemCurrencies.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          </div>
        </label>
      </div>

        {onWearCountChange && (
          <label className="grid gap-2">
            <span className="text-sm font-medium text-stone-700">{t("wearCount")}</span>
            <input
              value={wearCount ?? ""}
              onChange={(event) => onWearCountChange(event.target.value.replace(/[^\d]/g, ""))}
              inputMode="numeric"
              placeholder="0"
              className="rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm text-stone-900 outline-none"
            />
          </label>
        )}
      </div>

      {isUploadModeOpen && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 px-4 pb-6 pt-12">
          <div className="w-full max-w-md rounded-[24px] bg-white p-5 shadow-[0_18px_40px_rgba(43,37,28,0.18)]">
            <div className="text-lg font-semibold text-stone-900">{t("chooseUploadModeTitle")}</div>
            <p className="mt-2 text-sm text-stone-500">{t("chooseUploadModeDescription")}</p>
            <div className="mt-5 grid gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsUploadModeOpen(false);
                  galleryInputRef.current?.click();
                }}
                className="rounded-[18px] bg-[#a9c8b5] px-4 py-3.5 text-sm font-semibold text-stone-900"
              >
                {t("singleUpload")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsUploadModeOpen(false);
                  batchGalleryInputRef.current?.click();
                }}
                className="rounded-[18px] border border-stone-200 bg-white px-4 py-3.5 text-sm font-semibold text-stone-900"
              >
                {t("batchUpload")}
              </button>
              <button
                type="button"
                onClick={() => setIsUploadModeOpen(false)}
                className="rounded-[18px] border border-stone-200 bg-white px-4 py-3.5 text-sm font-semibold text-stone-900"
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
