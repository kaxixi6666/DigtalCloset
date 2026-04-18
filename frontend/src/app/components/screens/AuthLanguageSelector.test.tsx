import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n";
import { LoginScreen } from "./LoginScreen";
import { RegisterScreen } from "./RegisterScreen";

vi.mock("../../app-data", () => ({
  useAppData: () => ({
    reloadBootstrap: vi.fn(),
  }),
}));

describe("auth language switcher", () => {
  it("switches auth copy immediately and persists across auth routes", () => {
    const storage = new Map<string, string>();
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
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route path="/login" element={<LoginScreen />} />
            <Route path="/register" element={<RegisterScreen />} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>,
    );

    expect(screen.getByRole("button", { name: "Sign In" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Language"), { target: { value: "ja" } });

    expect(screen.getByRole("button", { name: "ログイン" })).toBeInTheDocument();
    expect(localStorage.getItem("closet-plus-language")).toBe("ja");

    fireEvent.click(screen.getByRole("link", { name: "登録" }));

    expect(screen.getByRole("button", { name: "アカウント作成" })).toBeInTheDocument();
    expect(screen.getByLabelText("言語")).toHaveValue("ja");
  });
});
