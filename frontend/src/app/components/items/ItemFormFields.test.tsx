import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

    fireEvent.click(screen.getByRole("button", { name: "カテゴリ" }));

    expect(screen.getByRole("button", { name: "トップス" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ボトムス" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /ベージュ/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /ブラック/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tops" })).not.toBeInTheDocument();
  });

  it("adds and persists a custom category for the current user", async () => {
    const storage = new Map<string, string>([
      ["closet-plus-language", "zh"],
      ["closet-plus-auth-email", "user@example.com"],
    ]);
    const localStorageMock = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
    };
    const onChange = vi.fn();

    vi.stubGlobal("localStorage", localStorageMock);

    render(
      <I18nProvider>
        <ItemFormFields value={defaultValue} onChange={onChange} />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "分类" }));
    fireEvent.click(screen.getByRole("button", { name: /定制标签/ }));

    await waitFor(() => expect(screen.getByText("请输入属于你的标签")).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText("请输入你的标签"), { target: { value: "通勤" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ category: "通勤" }));
    expect(localStorage.getItem("closet-plus-custom-categories:user@example.com")).toBe(JSON.stringify(["通勤"]));
  });
});
