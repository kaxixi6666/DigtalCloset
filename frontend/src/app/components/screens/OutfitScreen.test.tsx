import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OutfitScreen } from "./OutfitScreen";

const createOutfitMock = vi.fn();

vi.mock("../../app-data", () => ({
  useAppData: () => ({
    items: [
      {
        id: "top-1",
        name: "Soft Shirt",
        category: "Tops",
        color: "White",
        image: "https://example.com/top.jpg",
        price: 0,
        currency: "JPY",
        isFavorite: false,
        season: "Spring",
        purchaseDate: "2026-04-20",
        wearCount: 0,
        score: null,
      },
      {
        id: "bottom-1",
        name: "Wide Pants",
        category: "Bottoms",
        color: "Black",
        image: "https://example.com/bottom.jpg",
        price: 0,
        currency: "JPY",
        isFavorite: false,
        season: "Winter",
        purchaseDate: "2026-04-20",
        wearCount: 0,
        score: null,
      },
    ],
    createOutfit: createOutfitMock,
  }),
}));

vi.mock("../../i18n", () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, string | number>) => {
      const messages: Record<string, string> = {
        outfitBuilderTitle: "コーデ作成",
        selectedItemsPreview: "選択中アイテムのプレビュー",
        selectTwoToFour: "2〜4点選んでコーデを作成してください。",
        selectedCount: `${params?.count ?? 0}点を選択中`,
        collagePlaceholder: "ここにコーデのプレビューが表示されます。",
        saveOutfit: "コーデを保存",
        clearSelection: "選択をクリア",
        selected: "選択済み",
        allSeason: "オールシーズン",
        filterAll: "すべて",
        outfitCategoryFilter: "カテゴリ",
        categoryTops: "トップス",
        categoryBottoms: "ボトムス",
        closetEmpty: "条件に一致するアイテムがありません。",
      };

      return messages[key] ?? key;
    },
  }),
}));

describe("OutfitScreen", () => {
  it("filters closet items by selected category", () => {
    render(<OutfitScreen />);

    expect(screen.getByText("Soft Shirt")).toBeInTheDocument();
    expect(screen.getByText("Wide Pants")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "トップス" }));

    expect(screen.getByText("Soft Shirt")).toBeInTheDocument();
    expect(screen.queryByText("Wide Pants")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "ボトムス" }));

    expect(screen.queryByText("Soft Shirt")).not.toBeInTheDocument();
    expect(screen.getByText("Wide Pants")).toBeInTheDocument();
  });
});
