import { App as CapacitorApp } from "@capacitor/app";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { Capacitor } from "@capacitor/core";
import { ArrowLeft, Camera as CameraIcon, ImagePlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";
import { dataUrlToCompressedImage, fileToCompressedDataUrl } from "../items/item-image";
import { ProtectedImage } from "../items/ProtectedImage";
import { displayProfileName, editableProfileName } from "./profile-name";

/** Renders profile editing, avatar upload, and native photo selection controls. */
export function ProfileEditScreen() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { profile, updateProfile, updateProfileAvatar } = useAppData();
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const profileName = displayProfileName(profile.username, profile.email);
  const profileInitial = profileName.slice(0, 1).toUpperCase();
  const avatarImage = profile.avatarUrl ?? null;
  const [isSaving, setIsSaving] = useState(false);
  const [profileDraft, setProfileDraft] = useState({
    username: "",
    gender: "",
    birthday: "",
    address: "",
  });

  useEffect(() => {
    setProfileDraft({
      username: editableProfileName(profile.username, profile.email),
      gender: profile.gender ?? "",
      birthday: profile.birthday ?? "",
      address: profile.address ?? "",
    });
  }, [profile.username, profile.email, profile.gender, profile.birthday, profile.address]);

  async function persistAvatar(nextAvatar: string) {
    await updateProfileAvatar(nextAvatar);
    toast.success(t("profilePhotoUpdated"));
  }

  async function handleAvatarChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const nextAvatar = await fileToCompressedDataUrl(file, 512);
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
      if ("openSettings" in CapacitorApp && typeof CapacitorApp.openSettings === "function") {
        await CapacitorApp.openSettings();
      }
    } catch {
      toast.error(t("avatarPermissionOpenSettingsError"));
    }
  }

  async function pickAvatar(source: "camera" | "photos") {
    if (!Capacitor.isNativePlatform()) {
      // Browser uploads use hidden file inputs instead of native camera plugins.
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
        quality: 80,
        width: 512,
        height: 512,
      });

      if (photo.dataUrl) {
        await persistAvatar(await dataUrlToCompressedImage(photo.dataUrl, 512));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : "";
      if (message.includes("permission") || message.includes("denied")) {
        await openNativeSettings();
        return;
      }
      if (message.includes("cancel")) {
        // User cancellation is not treated as an upload failure.
        return;
      }
      toast.error(t("profilePhotoUpdateError"));
    }
  }

  async function handleProfileSave() {
    try {
      setIsSaving(true);
      await updateProfile({
        username: profileDraft.username,
        gender: profileDraft.gender,
        birthday: profileDraft.birthday,
        address: profileDraft.address,
      });
      toast.success(t("profileUpdated"));
      navigate("/profile", { replace: true });
    } catch {
      toast.error(t("profileUpdateError"));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="compact-page min-h-full bg-[#f7f4ef] px-4 pb-10 pt-5">
      <div className="mb-5 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-stone-700 shadow-[0_8px_18px_rgba(43,37,28,0.07)]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-stone-900">{t("myProfile")}</h1>
      </div>

      <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleAvatarChange} />
      <input ref={libraryInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />

      <section className="rounded-[24px] bg-white p-5 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
        <div className="flex flex-col items-center">
          <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-[#dce7f2] text-4xl font-bold text-stone-900">
            {avatarImage ? (
              <ProtectedImage src={avatarImage} alt={profileName} className="h-full w-full object-cover" />
            ) : (
              profileInitial
            )}
          </div>
          <div className="mt-4 text-xl font-semibold text-stone-900">{profileName}</div>
          <p className="mt-2 text-center text-sm text-stone-500">{t("profilePhotoOptionsDescription")}</p>
          <div className="mt-5 grid w-full grid-cols-2 gap-3">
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
          </div>
        </div>
      </section>

      <section className="mt-4 rounded-[24px] bg-white p-5 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
        <div className="mb-5">
          <div className="text-lg font-semibold text-stone-900">{t("myProfile")}</div>
          <p className="mt-2 text-sm text-stone-500">{t("profileDetailsDescription")}</p>
        </div>
        <div className="grid gap-3">
          <label className="grid gap-1.5">
            <span className="text-sm font-medium text-stone-800">{t("profileNameLabel")}</span>
            <input
              type="text"
              value={profileDraft.username}
              onChange={(event) => setProfileDraft((current) => ({ ...current, username: event.target.value }))}
              placeholder={t("profileNamePlaceholder")}
              className="h-11 rounded-[12px] border border-stone-200 px-3 text-sm text-stone-900 outline-none transition focus:border-stone-400"
            />
          </label>
          <label className="grid gap-1.5">
            <span className="text-sm font-medium text-stone-800">{t("genderLabel")}</span>
            <input
              type="text"
              value={profileDraft.gender}
              onChange={(event) => setProfileDraft((current) => ({ ...current, gender: event.target.value }))}
              placeholder={t("genderPlaceholder")}
              className="h-11 rounded-[12px] border border-stone-200 px-3 text-sm text-stone-900 outline-none transition focus:border-stone-400"
            />
          </label>
          <label className="grid gap-1.5">
            <span className="text-sm font-medium text-stone-800">{t("birthdayLabel")}</span>
            <input
              type="date"
              value={profileDraft.birthday}
              onChange={(event) => setProfileDraft((current) => ({ ...current, birthday: event.target.value }))}
              className="h-11 rounded-[12px] border border-stone-200 px-3 text-sm text-stone-900 outline-none transition focus:border-stone-400"
            />
          </label>
          <label className="grid gap-1.5">
            <span className="text-sm font-medium text-stone-800">{t("addressLabel")}</span>
            <input
              type="text"
              value={profileDraft.address}
              onChange={(event) => setProfileDraft((current) => ({ ...current, address: event.target.value }))}
              placeholder={t("addressPlaceholder")}
              className="h-11 rounded-[12px] border border-stone-200 px-3 text-sm text-stone-900 outline-none transition focus:border-stone-400"
            />
          </label>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="rounded-[18px] border border-stone-200 bg-white px-4 py-3.5 text-sm font-semibold text-stone-900"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleProfileSave()}
            className="rounded-[18px] bg-[#a9c8b5] px-4 py-3.5 text-sm font-semibold text-stone-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? t("saving") : t("save")}
          </button>
        </div>
      </section>
    </div>
  );
}
