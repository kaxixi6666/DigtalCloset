import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { ProfileScreen } from "./ProfileScreen";

const navigateMock = vi.fn();
const clearAuthSessionMock = vi.fn();
const toastSuccessMock = vi.fn();
const toastErrorMock = vi.fn();
const updateProfileAvatarMock = vi.fn();
const updateProfileMock = vi.fn();

vi.mock("react-router", () => ({
  useNavigate: () => navigateMock,
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
    error: (...args: unknown[]) => toastErrorMock(...args),
  },
}));

vi.mock("../../auth", () => ({
  clearAuthSession: () => clearAuthSessionMock(),
}));

vi.mock("../../app-data", () => ({
  useAppData: () => ({
    items: [
      {
        id: "item-1",
        wearCount: 10,
      },
      {
        id: "item-2",
        wearCount: 5,
      },
    ],
    profile: {
      id: 1,
      username: "Maya Chen",
      email: "maya@example.com",
      avatarUrl: null,
      totalItems: 2,
      listings: 1,
      favorites: 3,
    },
    updateProfileAvatar: updateProfileAvatarMock,
    updateProfile: updateProfileMock,
  }),
}));

const translations: Record<string, string> = {
  totalItems: "Total items",
  listings: "Listings",
  favoritesTitle: "Favorites",
  myCloset: "My Closet",
  myListings: "My Listings",
  favoritesMenu: "Favorites",
  joinPremium: "プレミアムに登録",
  settings: "Settings",
  notifications: "Notifications",
  sustainabilityImpact: "Sustainability Impact",
  shareApp: "Share App",
  helpSupport: "Help & Support",
  ecoWarrior: "Eco Warrior",
  logout: "Log out",
  profilePhotoOptionsTitle: "Update profile photo",
  profilePhotoOptionsDescription: "Take a new photo or choose one from your library.",
  myProfile: "My Profile",
  profileDetailsDescription: "Edit your profile details. All fields are optional.",
  profileNameLabel: "Name",
  profileNamePlaceholder: "Enter your name",
  genderLabel: "Gender",
  genderPlaceholder: "Enter your gender",
  birthdayLabel: "Birthday",
  addressLabel: "Address",
  addressPlaceholder: "Enter your address",
  profileUpdated: "Profile updated.",
  profileUpdateError: "Unable to update profile.",
  save: "Save",
  takePhoto: "Take photo",
  chooseFromLibrary: "Choose from library",
  cancel: "Cancel",
  shareAppCopied: "App link copied.",
  shareAppError: "Unable to share right now. Please try again.",
};

vi.mock("../../i18n", () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, string | number>) => {
      if (key === "ecoWarriorImpact") {
        return `You've saved ${params?.count}kg CO2 by reusing clothes!`;
      }
      if (key === "profileFeatureComingSoon") {
        return `${params?.feature} is coming soon.`;
      }
      if (key === "shareAppMessage") {
        return "Check out Closet+ for managing and reusing your wardrobe.";
      }
      return translations[key] ?? key;
    },
  }),
}));

describe("ProfileScreen", () => {
  beforeEach(() => {
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
      share: undefined,
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("keeps existing menu labels, adds new ones, and skips overlapping duplicates", () => {
    render(<ProfileScreen />);

    expect(screen.getByRole("button", { name: /my closet/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /favorites/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "プレミアムに登録" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /notifications/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /sustainability impact/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /help & support/i })).toBeInTheDocument();
    expect(screen.getAllByText("Settings")).toHaveLength(1);
  });

  it("copies the app link when share is unavailable and still logs out through the existing flow", async () => {
    render(<ProfileScreen />);

    fireEvent.click(screen.getByRole("button", { name: /share app/i }));

    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith(window.location.origin));
    expect(toastSuccessMock).toHaveBeenCalledWith("App link copied.");

    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(clearAuthSessionMock).toHaveBeenCalledTimes(1);
    expect(navigateMock).toHaveBeenCalledWith("/login");
  });

  it("opens avatar options from the avatar button and anchors the plus badge at the bottom center", () => {
    const { container } = render(<ProfileScreen />);

    fireEvent.click(screen.getByRole("button", { name: /update profile photo/i }));

    expect(screen.getByText("Take a new photo or choose one from your library.")).toBeInTheDocument();
    expect(container.querySelector("span.absolute.-bottom-1.left-1\\/2.-translate-x-1\\/2")).not.toBeNull();
  });

  it("opens my profile and saves optional profile fields", async () => {
    updateProfileMock.mockResolvedValue(undefined);

    render(<ProfileScreen />);

    fireEvent.click(screen.getByRole("button", { name: /my profile/i }));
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
  });
});
