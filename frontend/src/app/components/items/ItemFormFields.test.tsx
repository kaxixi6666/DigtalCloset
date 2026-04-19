import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n";
import { ItemFormFields, type ItemFormState } from "./ItemFormFields";

const defaultValue: ItemFormState = {
  name: "",
  category: "",
  selectedSeasons: [],
  selectedColor: "Other",
  purchaseDate: "",
  price: "",
  currency: "JPY",
  previewImage: null,
};

describe("ItemFormFields", () => {
  it("renders localized category and color labels for Japanese", () => {
    const storage = new Map<string, string>([["closet-plus-language", "ja"]]);
    const localStorageMock = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
    };

    vi.stubGlobal("localStorage", localStorageMock);

    render(
      <I18nProvider>
        <ItemFormFields value={defaultValue} onChange={vi.fn()} />
      </I18nProvider>,
    );

    expect(screen.getByRole("option", { name: "トップス" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "ボトムス" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /ベージュ/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /ブラック/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Tops" })).not.toBeInTheDocument();
  });
});
