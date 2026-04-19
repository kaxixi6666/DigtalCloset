import { App as CapacitorApp } from "@capacitor/app";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { Capacitor } from "@capacitor/core";
import {
  Bell,
  Camera as CameraIcon,
  ChevronRight,
  Heart,
  HelpCircle,
  ImagePlus,
  Leaf,
  Plus,
  Settings,
  Share2,
  Shirt,
  ShoppingBag,
} from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";
import { clearAuthSession } from "../../auth";

type ProfileMenuItem = {
  key: string;
  label: string;
  icon: typeof Shirt;
  accentClassName?: string;
  onClick: () => void;
};

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("Unable to read avatar file."));
    reader.readAsDataURL(file);
  });
}

export function ProfileScreen() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { items, profile, updateProfileAvatar } = useAppData();
  const profileName = profile.username?.trim() || profile.email?.trim() || "Closet+";
  const profileInitial = profileName.slice(0, 1).toUpperCase();
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const [isAvatarSheetOpen, setIsAvatarSheetOpen] = useState(false);
  const avatarImage = profile.avatarUrl ?? null;
  const totalWearCount = items.reduce((sum, item) => sum + item.wearCount, 0);
  const savedCo2Kg = Math.max(0, Math.round(totalWearCount * 1.2 + profile.totalItems * 2.5));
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
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
  }

  const menuItems = mergeMenuItems([
    { key: "closet", label: t("myCloset"), icon: Shirt, onClick: () => navigate("/closet") },
    { key: "listings", label: t("myListings"), icon: ShoppingBag, onClick: () => navigate("/marketplace") },
    { key: "favorites", label: t("favoritesMenu"), icon: Heart, onClick: () => navigate("/favorites") },
    { key: "settings-existing", label: t("settings"), icon: Settings, onClick: () => navigate("/settings") },
    { key: "settings", label: t("settings"), icon: Settings, onClick: () => navigate("/settings") },
    { key: "notifications", label: t("notifications"), icon: Bell, onClick: () => handleComingSoon(t("notifications")) },
    {
      key: "sustainability-impact",
      label: t("sustainabilityImpact"),
      icon: Leaf,
      accentClassName: "text-[#7cb787]",
      onClick: () => handleComingSoon(t("sustainabilityImpact")),
    },
    { key: "share-app", label: t("shareApp"), icon: Share2, onClick: () => void handleShareApp() },
    { key: "help-support", label: t("helpSupport"), icon: HelpCircle, onClick: () => handleComingSoon(t("helpSupport")) },
  ]);

  function handleLogout() {
    clearAuthSession();
    navigate("/login");
  }

  async function persistAvatar(nextAvatar: string) {
    await updateProfileAvatar(nextAvatar);
    toast.success(t("profilePhotoUpdated"));
    setIsAvatarSheetOpen(false);
  }

  async function handleAvatarChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const nextAvatar = await readFileAsDataUrl(file);
      await persistAvatar(nextAvatar);
    } catch {
      toast.error(t("profilePhotoUpdateError"));
    } finally {
      event.target.value = "";
    }
  }

  async function openNativeSettings() {
    toast.error(t("avatarPermissionRequired"));
    try {
      await CapacitorApp.openSettings();
    } catch {
      // Fall back to a visible error if settings cannot be opened on this device.
      toast.error(t("avatarPermissionOpenSettingsError"));
    }
  }

  async function pickAvatar(source: "camera" | "photos") {
    if (!Capacitor.isNativePlatform()) {
      if (source === "camera") {
        cameraInputRef.current?.click();
      } else {
        libraryInputRef.current?.click();
      }
      return;
    }

    try {
      const requestedPermissions =
        source === "camera"
          ? await Camera.requestPermissions({ permissions: ["camera"] })
          : await Camera.requestPermissions({ permissions: ["photos"] });

      if (
        (source === "camera" && requestedPermissions.camera !== "granted") ||
        (source === "photos" && requestedPermissions.photos !== "granted")
      ) {
        await openNativeSettings();
        return;
      }

      const photo = await Camera.getPhoto({
        source: source === "camera" ? CameraSource.Camera : CameraSource.Photos,
        resultType: CameraResultType.DataUrl,
        quality: 85,
      });

      if (photo.dataUrl) {
        await persistAvatar(photo.dataUrl);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : "";
      if (message.includes("permission") || message.includes("denied")) {
        await openNativeSettings();
        return;
      }
      if (message.includes("cancel")) {
        setIsAvatarSheetOpen(false);
        return;
      }
      toast.error(t("profilePhotoUpdateError"));
    }
  }

  return (
    <div className="min-h-full bg-[#f7f4ef] px-4 pb-10 pt-6">
      <button
        type="button"
        onClick={() => handleComingSoon(t("sustainabilityImpact"))}
        className="flex w-full items-center justify-between rounded-[28px] bg-gradient-to-r from-[#7fb584] to-[#b6dfbd] px-6 py-7 text-left text-white shadow-[0_16px_34px_rgba(79,120,84,0.2)]"
      >
        <div className="pr-4">
          <div className="flex items-center gap-2 text-[15px] font-semibold uppercase tracking-[0.06em] text-white/90">
            <Leaf className="h-4 w-4" />
            {t("ecoWarrior")}
          </div>
          <div className="mt-3 text-2xl font-semibold leading-tight">{t("ecoWarriorImpact", { count: savedCo2Kg })}</div>
        </div>
        <ChevronRight className="h-6 w-6 shrink-0 text-white" />
      </button>

      <div className="rounded-[26px] bg-white p-6 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
        <div className="flex flex-col items-center">
          <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleAvatarChange} />
          <input ref={libraryInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
          <button
            type="button"
            onClick={() => setIsAvatarSheetOpen(true)}
            className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-[#dce7f2] text-3xl font-bold text-stone-900"
          >
            {avatarImage ? (
              <img src={avatarImage} alt={profileName} className="h-full w-full object-cover" />
            ) : (
              profileInitial
            )}
            <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#a9c8b5] text-stone-900 shadow-[0_8px_18px_rgba(43,37,28,0.12)]">
              <Plus className="h-4 w-4" />
            </span>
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

      {isAvatarSheetOpen ? (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/35 px-4 pb-6 pt-12" onClick={() => setIsAvatarSheetOpen(false)}>
          <div
            className="w-full max-w-md rounded-[24px] bg-white p-5 shadow-[0_18px_40px_rgba(43,37,28,0.18)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="text-lg font-semibold text-stone-900">{t("profilePhotoOptionsTitle")}</div>
            <p className="mt-2 text-sm text-stone-500">{t("profilePhotoOptionsDescription")}</p>
            <div className="mt-5 grid gap-3">
              <button
                type="button"
                onClick={() => void pickAvatar("camera")}
                className="flex items-center justify-center gap-2 rounded-[18px] bg-[#a9c8b5] px-4 py-3.5 text-sm font-semibold text-stone-900"
              >
                <CameraIcon className="h-4 w-4" />
                {t("takePhoto")}
              </button>
              <button
                type="button"
                onClick={() => void pickAvatar("photos")}
                className="flex items-center justify-center gap-2 rounded-[18px] border border-stone-200 bg-white px-4 py-3.5 text-sm font-semibold text-stone-900"
              >
                <ImagePlus className="h-4 w-4" />
                {t("chooseFromLibrary")}
              </button>
              <button
                type="button"
                onClick={() => setIsAvatarSheetOpen(false)}
                className="rounded-[18px] border border-stone-200 bg-white px-4 py-3.5 text-sm font-semibold text-stone-900"
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
