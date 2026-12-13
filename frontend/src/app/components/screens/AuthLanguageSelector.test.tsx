import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n";
import { LoginScreen } from "./LoginScreen";
import { RegisterScreen } from "./RegisterScreen";

vi.mock("../../app-data", () => ({
  useAppData: () => ({
    reloadBootstrap: vi.fn(),
  }),
}));

describe("auth language switcher", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    [["th-TH"], "en"],
    [["th-TH", "ja-JP"], "ja"],
    [["zh-CN"], "zh"],
  ] as const)("replaces obsolete Thai preferences for %j", (languages, expected) => {
    const setItem = vi.fn();
    vi.stubGlobal("localStorage", { getItem: () => "th", setItem });
    vi.stubGlobal("navigator", { languages });
    render(<I18nProvider><div /></I18nProvider>);
    expect(document.documentElement.lang).toBe(expected);
    expect(setItem).toHaveBeenCalledWith("closet-plus-language", expected);
  });

  it("switches auth copy immediately and persists across auth routes", async () => {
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

    fireEvent.click(screen.getByLabelText("Language"));
    expect(screen.getAllByRole("menuitemradio")).toHaveLength(3);
    expect(screen.queryByRole("menuitemradio", { name: "ไทย" })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole("menuitemradio", { name: "日本語" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "ログイン" })).toBeInTheDocument());
    expect(localStorage.getItem("closet-plus-language")).toBe("ja");

    fireEvent.click(screen.getByRole("link", { name: "登録" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "アカウント作成" })).toBeInTheDocument());
    expect(screen.getByLabelText("言語")).toHaveTextContent("日本語");
  });
});
