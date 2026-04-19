import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { ProfileScreen } from "./ProfileScreen";

const navigateMock = vi.fn();
const clearAuthSessionMock = vi.fn();
const toastSuccessMock = vi.fn();
const toastErrorMock = vi.fn();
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
  }),
}));

const translations: Record<string, string> = {
  totalItems: "Total items",
  listings: "Listings",
  favoritesTitle: "Favorites",
  myCloset: "My Closet",
  myListings: "My Listings",
  favoritesMenu: "Favorites",
  settings: "Settings",
  notifications: "Notifications",
  sustainabilityImpact: "Sustainability Impact",
  shareApp: "Share App",
  helpSupport: "Help & Support",
  ecoWarrior: "Eco Warrior",
  logout: "Log out",
  profilePhotoOptionsTitle: "Update profile photo",
  profilePhotoOptionsDescription: "Take a new photo or choose one from your library.",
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

    expect(screen.getByText("Eco Warrior")).toBeInTheDocument();
    expect(screen.getByText("You've saved 23kg CO2 by reusing clothes!")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /my closet/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /favorites/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /notifications/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sustainability impact/i })).toBeInTheDocument();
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
});
