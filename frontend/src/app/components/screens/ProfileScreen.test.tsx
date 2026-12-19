import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { ProfileScreen } from "./ProfileScreen";

const navigateMock = vi.fn();
const clearAuthSessionMock = vi.fn();
const logoutMock = vi.fn().mockResolvedValue({ ok: true });
const toastSuccessMock = vi.fn();
const toastErrorMock = vi.fn();
let profileUsername = "Maya Chen";
let profileEmail = "maya@example.com";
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
vi.mock("../../api", () => ({ api: { logout: () => logoutMock() } }));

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
      username: profileUsername,
      email: profileEmail,
      avatarUrl: null,
      totalItems: 2,
      listings: 1,
      favorites: 3,
    },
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
  myProfile: "My Profile",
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
    profileUsername = "Maya Chen";
    profileEmail = "maya@example.com";
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
      share: undefined,
    });
  });

  it("shows the welcome name until the phone account name is edited", () => {
    profileUsername = "phone-817011111111";
    profileEmail = "phone-817011111111@mock.local";
    const { rerender } = render(<ProfileScreen />);
    expect(screen.getByText("Hi, Closet")).toBeInTheDocument();
    expect(screen.queryByText("phone-817011111111")).not.toBeInTheDocument();

    profileUsername = "Aiko";
    rerender(<ProfileScreen />);
    expect(screen.getByText("Aiko")).toBeInTheDocument();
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
    await waitFor(() => expect(clearAuthSessionMock).toHaveBeenCalledTimes(1));
    expect(logoutMock).toHaveBeenCalledTimes(1);
    expect(navigateMock).toHaveBeenCalledWith("/login");
  });

  it("navigates to the edit page from the profile avatar", () => {
    render(<ProfileScreen />);

    fireEvent.click(screen.getAllByRole("button", { name: "My Profile" })[0]);

    expect(navigateMock).toHaveBeenCalledWith("/profile/edit");
    expect(navigateMock).toHaveBeenCalledTimes(1);
  });

  it("navigates to the edit page from the my profile menu item", () => {
    render(<ProfileScreen />);

    fireEvent.click(screen.getAllByRole("button", { name: "My Profile" })[1]);

    expect(navigateMock).toHaveBeenCalledWith("/profile/edit");
    expect(navigateMock).toHaveBeenCalledTimes(1);
  });
});
