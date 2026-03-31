import { ChevronRight } from "lucide-react";
import { useNavigate } from "react-router";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";
import { AUTH_TOKEN_STORAGE_KEY } from "../../auth";

export function ProfileScreen() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { profile } = useAppData();
  const stats = [
    { label: t("totalItems"), value: profile.totalItems },
    { label: t("listings"), value: profile.listings },
    { label: t("favoritesTitle"), value: profile.favorites },
  ];
  const menuItems = [
    { label: t("myCloset"), onClick: () => navigate("/closet") },
    { label: t("myListings"), onClick: () => navigate("/marketplace") },
    { label: t("favoritesMenu"), onClick: () => navigate("/favorites") },
    { label: t("settings"), onClick: () => navigate("/settings") },
  ];

  function handleLogout() {
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    navigate("/login");
  }

  return (
    <div className="min-h-full bg-[#f7f4ef] px-4 pb-10 pt-6">
      <div className="rounded-[26px] bg-white p-6 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
        <div className="flex flex-col items-center">
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#dce7f2] text-3xl font-bold text-stone-900">
            M
          </div>
          <div className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-stone-900">{profile.username}</div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-[18px] bg-[#f7f4ef] px-3 py-4 text-center">
              <div className="text-xl font-semibold text-stone-900">{stat.value}</div>
              <div className="mt-1 text-xs text-stone-500">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-[24px] bg-white shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
        {menuItems.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            className="flex w-full items-center justify-between border-b border-stone-100 px-5 py-4 text-left last:border-b-0"
          >
            <span className="text-sm font-medium text-stone-800">{item.label}</span>
            <ChevronRight className="h-4 w-4 text-stone-400" />
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={handleLogout}
        className="mt-5 w-full rounded-[22px] border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-600 transition hover:bg-red-100"
      >
        {t("logout")}
      </button>
    </div>
  );
}
