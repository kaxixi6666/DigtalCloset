import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProfileEditScreen } from "./ProfileEditScreen";

const compressAvatarMock = vi.fn();
vi.mock("../items/item-image", () => ({
  fileToCompressedDataUrl: (...args: unknown[]) => compressAvatarMock(...args),
  dataUrlToCompressedImage: vi.fn(),
}));

const navigateMock = vi.fn();
const toastSuccessMock = vi.fn();
const toastErrorMock = vi.fn();
const updateProfileMock = vi.fn();
const updateProfileAvatarMock = vi.fn();

vi.mock("react-router", () => ({
  useNavigate: () => navigateMock,
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
    error: (...args: unknown[]) => toastErrorMock(...args),
  },
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => false,
  },
}));

vi.mock("@capacitor/app", () => ({
  App: {
    openSettings: vi.fn(),
  },
}));

vi.mock("@capacitor/camera", () => ({
  Camera: {
    requestPermissions: vi.fn(),
    getPhoto: vi.fn(),
  },
  CameraResultType: {
    DataUrl: "DataUrl",
  },
  CameraSource: {
    Camera: "Camera",
    Photos: "Photos",
  },
}));

vi.mock("../../app-data", () => ({
  useAppData: () => ({
    profile: {
      id: 1,
      username: "Maya Chen",
      email: "maya@example.com",
      avatarUrl: null,
      gender: "",
      birthday: "",
      address: "",
    },
    updateProfile: updateProfileMock,
    updateProfileAvatar: updateProfileAvatarMock,
  }),
}));

const translations: Record<string, string> = {
  myProfile: "My Profile",
  profilePhotoOptionsDescription: "Take a new photo or choose one from your library.",
  takePhoto: "Take photo",
  chooseFromLibrary: "Choose from library",
  profileDetailsDescription: "Edit your profile details. All fields are optional.",
  profileNameLabel: "Name",
  profileNamePlaceholder: "Enter your name",
  genderLabel: "Gender",
  genderPlaceholder: "Enter your gender",
  birthdayLabel: "Birthday",
  addressLabel: "Address",
  addressPlaceholder: "Enter your address",
  cancel: "Cancel",
  save: "Save",
  saving: "Saving...",
  profileUpdated: "Profile updated.",
  profileUpdateError: "Unable to update profile.",
  profilePhotoUpdated: "Profile photo updated.",
  profilePhotoUpdateError: "Unable to update profile photo.",
  avatarPermissionRequired: "Please allow camera or photo access in your phone settings.",
  avatarPermissionOpenSettingsError: "Unable to open permission settings on this device.",
};

vi.mock("../../i18n", () => ({
  useI18n: () => ({
    t: (key: string) => translations[key] ?? key,
  }),
}));

describe("ProfileEditScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("saves optional profile fields on the dedicated edit page", async () => {
    updateProfileMock.mockResolvedValue(undefined);

    render(<ProfileEditScreen />);

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Maya Lane" } });
    fireEvent.change(screen.getByLabelText("Gender"), { target: { value: "Female" } });
    fireEvent.change(screen.getByLabelText("Birthday"), { target: { value: "1998-08-06" } });
    fireEvent.change(screen.getByLabelText("Address"), { target: { value: "Tokyo" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(updateProfileMock).toHaveBeenCalledWith({
        username: "Maya Lane",
        gender: "Female",
        birthday: "1998-08-06",
        address: "Tokyo",
      }),
    );
    expect(toastSuccessMock).toHaveBeenCalledWith("Profile updated.");
    expect(navigateMock).toHaveBeenCalledWith("/profile", { replace: true });
  });

  it("compresses a selected avatar before saving it", async () => {
    compressAvatarMock.mockResolvedValue("data:image/jpeg;base64,small-avatar");
    updateProfileAvatarMock.mockResolvedValue(undefined);
    const { container } = render(<ProfileEditScreen />);
    const file = new File(["photo"], "avatar.jpg", { type: "image/jpeg" });
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
    await waitFor(() => expect(updateProfileAvatarMock).toHaveBeenCalledWith("data:image/jpeg;base64,small-avatar"));
    expect(compressAvatarMock).toHaveBeenCalledWith(file, 512);
    expect(toastSuccessMock).toHaveBeenCalledWith("Profile photo updated.");
  });

  it("shows avatar editing actions on the dedicated edit page", () => {
    render(<ProfileEditScreen />);

    expect(screen.getAllByRole("button", { name: "Take photo" })[0]).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Choose from library" })[0]).toBeInTheDocument();
  });
});
