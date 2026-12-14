import { ProtectedImage } from "../items/ProtectedImage";
import { useAppData } from "../../app-data";
import { formatPriceByLanguage } from "../../currency";
import { useI18n } from "../../i18n";

/** Renders favorited marketplace listings. */
export function FavoritesScreen() {
  const { language, t } = useI18n();
  const { marketplaceItems } = useAppData();
  const favoriteItems = marketplaceItems.filter((item) => item.isFavorite);

  return (
    <div className="min-h-full bg-[#f7f4ef] px-4 pb-10 pt-6">
      <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-stone-900">{t("favoritesTitle")}</h1>

      {favoriteItems.length === 0 ? (
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="rounded-[24px] bg-white px-8 py-10 text-center text-stone-500 shadow-[0_14px_30px_rgba(43,37,28,0.06)]">
            {t("noFavoritesYet")}
          </div>
        </div>
      ) : (
        <div className="catalog-grid favorites-grid mt-5 grid grid-cols-2 gap-3">
          {favoriteItems.map((item) => (
            <div key={item.id} className="overflow-hidden rounded-[22px] bg-white shadow-[0_12px_28px_rgba(43,37,28,0.06)]">
              <ProtectedImage loading="lazy" decoding="async" src={item.image} alt={item.name} className="aspect-[0.88] w-full object-cover" />
              <div className="p-3">
                <div className="text-base font-semibold text-stone-900">{formatPriceByLanguage(item.price, item.currency, language)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
