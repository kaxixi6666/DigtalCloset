import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n";
import { LoginScreen } from "./LoginScreen";

const sendLoginCodeMock = vi.fn();
const loginWithCodeMock = vi.fn();
const loginMock = vi.fn();
const reloadBootstrapMock = vi.fn();
const setAuthSessionMock = vi.fn();

vi.mock("../../api", () => ({
  api: {
    sendLoginCode: (...args: unknown[]) => sendLoginCodeMock(...args),
    loginWithCode: (...args: unknown[]) => loginWithCodeMock(...args),
    login: (...args: unknown[]) => loginMock(...args),
  },
}));

vi.mock("../../app-data", () => ({
  useAppData: () => ({
    reloadBootstrap: reloadBootstrapMock,
  }),
}));

vi.mock("../../auth", () => ({
  hasAuthSession: () => false,
  setAuthSession: (...args: unknown[]) => setAuthSessionMock(...args),
}));

describe("LoginScreen", () => {
  beforeEach(() => {
    const storage = new Map<string, string>([["closet-plus-language", "en"]]);
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("does not request a code for an invalid Japanese phone or email", async () => {
    render(<I18nProvider><MemoryRouter initialEntries={["/login"]}><LoginScreen /></MemoryRouter></I18nProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Code Login" }));
    fireEvent.click(screen.getByRole("button", { name: "Phone Login" }));
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "0312345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Send Code" }));
    expect(await screen.findByText("Enter a valid Japanese mobile number.")).toBeInTheDocument();
    expect(sendLoginCodeMock).not.toHaveBeenCalled();
  });

  it.each(["email", "phone"] as const)("logs in with an autofilled fixed mock code for %s", async (type) => {
    const target = type === "email" ? "maya@example.com" : "+819099988877";
    sendLoginCodeMock.mockResolvedValue({ ok: true, expiresIn: 300, delivery: "mock", mockCode: "123456" });
    loginWithCodeMock.mockResolvedValue({ id: 1, username: "Maya", email: "maya@example.com", token: "mock-token" });
    reloadBootstrapMock.mockResolvedValue({});
    render(
      <I18nProvider>
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route path="/login" element={<LoginScreen />} />
            <Route path="/profile" element={<div>Profile loaded</div>} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Code Login" }));
    if (type === "phone") fireEvent.click(screen.getByRole("button", { name: "Phone Login" }));
    fireEvent.change(screen.getByLabelText(type === "email" ? "Email" : "Phone"), { target: { value: target } });
    fireEvent.click(screen.getByRole("button", { name: "Send Code" }));
    expect(await screen.findByText("Test verification code: 123456. No email or SMS was sent.")).toBeInTheDocument();
    expect(screen.getByLabelText("Verification Code")).toHaveValue("123456");
    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(await screen.findByText("Profile loaded")).toBeInTheDocument();
    expect(loginWithCodeMock).toHaveBeenCalledWith({ type, [type]: target, code: "123456" });
    expect(setAuthSessionMock).toHaveBeenCalledWith("mock-token", "maya@example.com");
  });

  it("supports phone verification login while preserving the existing post-login flow", async () => {
    sendLoginCodeMock.mockResolvedValue({ ok: true, expiresIn: 300 });
    loginWithCodeMock.mockResolvedValue({
      id: 1,
      username: "Maya Chen",
      email: "maya@example.com",
      avatarUrl: null,
      token: "token456",
    });
    reloadBootstrapMock.mockResolvedValue({});

    render(
      <I18nProvider>
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route path="/login" element={<LoginScreen />} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Code Login" }));
    fireEvent.click(screen.getByRole("button", { name: "Phone Login" }));
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "+81 90-9998-8877" } });
    fireEvent.click(screen.getByRole("button", { name: "Send Code" }));

    await waitFor(() =>
      expect(sendLoginCodeMock).toHaveBeenCalledWith({ type: "phone", phone: "+81 90-9998-8877" }),
    );

    fireEvent.change(screen.getByLabelText("Verification Code"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));

    await waitFor(() =>
      expect(loginWithCodeMock).toHaveBeenCalledWith({
        type: "phone",
        phone: "+81 90-9998-8877",
        code: "123456",
      }),
    );
    await waitFor(() => expect(setAuthSessionMock).toHaveBeenCalledWith("token456", "maya@example.com"));
    await waitFor(() => expect(reloadBootstrapMock).toHaveBeenCalled());
    expect(loginMock).not.toHaveBeenCalled();
  });
});
