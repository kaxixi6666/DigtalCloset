import {
  Bell,
  ChevronRight,
  Heart,
  HelpCircle,
  Settings,
  Share2,
  Shirt,
  ShoppingBag,
  Star,
  User,
} from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useAppData } from "../../app-data";
import { ProtectedImage } from "../items/ProtectedImage";
import { useI18n } from "../../i18n";
import { clearAuthSession } from "../../auth";
import { api } from "../../api";
import { displayProfileName } from "./profile-name";

type ProfileMenuItem = {
  key: string;
  label: string;
  icon: typeof Shirt;
  accentClassName?: string;
  onClick: () => void;
};

/** Renders the profile summary, shortcuts, share action, and logout control. */
export function ProfileScreen() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { profile } = useAppData();
  const profileName = displayProfileName(profile.username, profile.email);
  const profileInitial = profileName.slice(0, 1).toUpperCase();
  const avatarImage = profile.avatarUrl ?? null;
  const stats = [
    { label: t("totalItems"), value: profile.totalItems },
    { label: t("listings"), value: profile.listings },
    { label: t("favoritesTitle"), value: profile.favorites },
  ];

  async function handleShareApp() {
    const shareData = {
      title: "Closet+",
      text: t("shareAppMessage"),
      url: window.location.origin,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }

      // Clipboard copy is the browser fallback when native share is unavailable.
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareData.url);
        toast.success(t("shareAppCopied"));
        return;
      }

      toast.success(t("shareAppMessage"));
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }
      toast.error(t("shareAppError"));
    }
  }

  function handleComingSoon(label: string) {
    toast.success(t("profileFeatureComingSoon", { feature: label }));
  }

  function mergeMenuItems(groups: ProfileMenuItem[]) {
    const seen = new Set<string>();
    return groups.filter((item) => {
      const normalized = item.label.trim().toLocaleLowerCase();
      // Localized labels can collide, so repeated menu labels are hidden.
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
  }

  const menuItems = mergeMenuItems([
    { key: "profile-details", label: t("myProfile"), icon: User, onClick: () => navigate("/profile/edit") },
    { key: "closet", label: t("myCloset"), icon: Shirt, onClick: () => navigate("/closet") },
    { key: "listings", label: t("myListings"), icon: ShoppingBag, onClick: () => navigate("/marketplace") },
    { key: "favorites", label: t("favoritesMenu"), icon: Heart, onClick: () => navigate("/favorites") },
    { key: "premium", label: t("joinPremium"), icon: Star, accentClassName: "text-[#f59e0b]", onClick: () => navigate("/premium") },
    { key: "settings-existing", label: t("settings"), icon: Settings, onClick: () => navigate("/settings") },
    { key: "settings", label: t("settings"), icon: Settings, onClick: () => navigate("/settings") },
    { key: "notifications", label: t("notifications"), icon: Bell, onClick: () => handleComingSoon(t("notifications")) },
    { key: "share-app", label: t("shareApp"), icon: Share2, onClick: () => void handleShareApp() },
    { key: "help-support", label: t("helpSupport"), icon: HelpCircle, onClick: () => handleComingSoon(t("helpSupport")) },
  ]);

  async function handleLogout() {
    try {
      await api.logout();
    } finally {
      clearAuthSession();
      navigate("/login");
    }
  }

  return (
    <div className="profile-layout min-h-full bg-[#f7f4ef] px-4 pb-10 pt-6">
      <div className="rounded-[26px] bg-white p-6 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={() => navigate("/profile/edit")}
            aria-label={t("myProfile")}
            className="relative flex h-24 w-24 items-center justify-center overflow-visible rounded-full bg-[#dce7f2] text-3xl font-bold text-stone-900"
          >
            {avatarImage ? (
              <ProtectedImage src={avatarImage} alt={profileName} className="h-full w-full rounded-full object-cover" />
            ) : (
              profileInitial
            )}
          </button>
          <div className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-stone-900">{profileName}</div>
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
            key={item.key}
            type="button"
            onClick={item.onClick}
            className="flex w-full items-center justify-between border-b border-stone-100 px-5 py-4 text-left last:border-b-0"
          >
            <span className="flex items-center gap-3">
              <item.icon className={`h-5 w-5 text-stone-500 ${item.accentClassName ?? ""}`} />
              <span className={`text-sm font-medium text-stone-800 ${item.accentClassName ?? ""}`}>{item.label}</span>
            </span>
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

      <div className="mt-6 text-center text-sm text-stone-400">Closet+ v1.0.0</div>
    </div>
  );
}
