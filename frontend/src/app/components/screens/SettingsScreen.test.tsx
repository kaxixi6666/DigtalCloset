import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SettingsScreen } from "./SettingsScreen";

vi.mock("react-router", () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock("../../app-data", () => ({
  useAppData: () => ({
    updateLanguagePreference: vi.fn(),
  }),
}));

const translations: Record<string, string> = {
  settingsTitle: "Settings",
  language: "Language",
  currentLanguage: "Current language",
  languageEn: "English",
  languageZh: "中文",
  languageJa: "日本語",
  // languageTh: "ไทย",
  languageDescription: "Choose the app language. Your choice is saved on this device.",
  followSystem: "Default language follows your system locale.",
  unsupportedLocaleFallback: "Unsupported locales fall back to English.",
  membershipComparisonTitle: "Choose the plan that fits your closet",
  membershipComparisonSubtitle: "Start free and upgrade when you need more storage and advanced management",
  membershipPlanFree: "Free",
  membershipPlanPremium: "Premium",
  membershipFeatureItemLimit: "Item limit",
  membershipFeatureItemLimitFree: "50 items",
  membershipFeatureItemLimitPremium: "300 items",
  membershipFeaturePhotos: "Photos per item",
  membershipFeaturePhotosFree: "1 photo",
  membershipFeaturePhotosPremium: "5 photos",
  membershipFeatureManagement: "Advanced management",
  membershipFeatureManagementFree: "-",
  membershipFeatureManagementPremium: "Advanced filters, custom tags",
  membershipFeatureData: "Data features",
  membershipFeatureDataFree: "Basic stats",
  membershipFeatureDataPremium: "Idle reminders, asset stats, export",
  cancel: "Cancel",
  confirm: "Confirm",
  selectLanguage: "Select language",
};

vi.mock("../../i18n", () => ({
  useI18n: () => ({
    language: "en",
    setLanguage: vi.fn(),
    t: (key: string) => translations[key] ?? key,
  }),
}));

describe("SettingsScreen", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("offers only Japanese, English and Chinese", () => {
    render(<SettingsScreen />);
    fireEvent.click(screen.getByText("Language"));
    for (const name of ["日本語", "English", "中文"]) {
      expect(screen.getByRole("button", { name })).toBeVisible();
    }
    expect(screen.queryByText(/ไทย|languageTh/)).not.toBeInTheDocument();
  });

  it("renders a compact free versus premium comparison section", () => {
    render(<SettingsScreen />);

    expect(screen.getByText("Choose the plan that fits your closet")).toBeInTheDocument();
    expect(screen.getByText("Start free and upgrade when you need more storage and advanced management")).toBeInTheDocument();
    expect(screen.getByText("Free")).toBeInTheDocument();
    expect(screen.getByText("Premium")).toBeInTheDocument();
    expect(screen.getByText("Item limit")).toBeInTheDocument();
    expect(screen.getByText("300 items")).toBeInTheDocument();
    expect(screen.getByText("Advanced filters, custom tags")).toBeInTheDocument();
    expect(screen.getByText("Idle reminders, asset stats, export")).toBeInTheDocument();
  });
});
