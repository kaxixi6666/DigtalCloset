import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PremiumScreen } from "./PremiumScreen";

const navigateMock = vi.fn();
const getMembershipInfoMock = vi.fn();

vi.mock("react-router", () => ({
  useNavigate: () => navigateMock,
}));

vi.mock("../../api", () => ({
  api: {
    getMembershipInfo: () => getMembershipInfoMock(),
  },
}));

const translations: Record<string, string> = {
  premiumScreenTitleCurrent: "あなたのプレミアムプラン",
  premiumScreenTitleUpgrade: "プレミアムにアップグレード",
  premiumUpsellTitle: "保存容量を増やして、クローゼット管理をもっと快適に",
  premiumUpsellDescription: "プレミアム機能を解放して、クローゼットをより効率よく整理できます",
  premiumFeaturesTitle: "機能",
  premiumPricingTitle: "料金",
  premiumQuarterlyPlan: "四半期プラン",
  premiumYearlyPlan: "年間プラン",
  premiumJoinQuarterly: "四半期プランに登録",
  premiumJoinYearly: "年間プランに登録",
  premiumYearlyHint: "よりお得",
  membershipFeatureItemLimit: "アイテム上限",
  membershipFeatureItemLimitFree: "50点",
  membershipFeatureItemLimitPremium: "300点",
  membershipFeaturePhotos: "1アイテムあたりの写真数",
  membershipFeaturePhotosFree: "1枚",
  membershipFeaturePhotosPremium: "5枚",
  membershipFeatureManagement: "高度な管理",
  membershipFeatureManagementFree: "-",
  membershipFeatureManagementPremium: "高度な絞り込み、カスタムタグ",
  membershipFeatureData: "データ機能",
  membershipFeatureDataFree: "基本統計",
  membershipFeatureDataPremium: "放置リマインダー、資産統計、エクスポート",
};

vi.mock("../../i18n", () => ({
  useI18n: () => ({
    language: "ja",
    t: (key: string, params?: Record<string, string | number>) => {
      if (key === "premiumCurrentPlanDescription") {
        return `現在 ${params?.plan} を利用中です`;
      }
      return translations[key] ?? key;
    },
  }),
}));

describe("PremiumScreen", () => {
  beforeEach(() => {
    getMembershipInfoMock.mockResolvedValue({
      plan: "yearly",
      isPremium: false,
      status: "inactive",
      startedAt: null,
      expiresAt: null,
      itemLimit: 50,
      photoLimitPerItem: 1,
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders premium page content in Japanese when the app language is Japanese", async () => {
    render(<PremiumScreen />);

    await waitFor(() => expect(getMembershipInfoMock).toHaveBeenCalledTimes(1));

    expect(screen.getByRole("heading", { name: "プレミアムにアップグレード" })).toBeInTheDocument();
    expect(screen.getByText("保存容量を増やして、クローゼット管理をもっと快適に")).toBeInTheDocument();
    expect(screen.getByText("機能")).toBeInTheDocument();
    expect(screen.getByText("料金")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "四半期プランに登録" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "年間プランに登録" })).toBeInTheDocument();
  });
});
