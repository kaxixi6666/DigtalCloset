import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n";
import { RegisterScreen } from "./RegisterScreen";

const sendRegisterCodeMock = vi.fn();
const registerWithCodeMock = vi.fn();
const loginMock = vi.fn();
const reloadBootstrapMock = vi.fn();
const setAuthSessionMock = vi.fn();

vi.mock("../../api", () => ({
  api: {
    sendRegisterCode: (...args: unknown[]) => sendRegisterCodeMock(...args),
    registerWithCode: (...args: unknown[]) => registerWithCodeMock(...args),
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

describe("RegisterScreen", () => {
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

  it("supports phone verification registration while keeping the login request unchanged", async () => {
    sendRegisterCodeMock.mockResolvedValue({ ok: true, expiresIn: 300 });
    registerWithCodeMock.mockResolvedValue({
      id: 3,
      username: "phone-819012345678",
      email: "phone-819012345678@mock.local",
      avatarUrl: null,
    });
    loginMock.mockResolvedValue({
      id: 3,
      username: "phone-819012345678",
      email: "phone-819012345678@mock.local",
      avatarUrl: null,
      token: "token123",
    });
    reloadBootstrapMock.mockResolvedValue({});

    render(
      <I18nProvider>
        <MemoryRouter initialEntries={["/register"]}>
          <Routes>
            <Route path="/register" element={<RegisterScreen />} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Phone Register" }));
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "+81 90-1234-5678" } });
    fireEvent.click(screen.getByRole("button", { name: "Send Code" }));

    await waitFor(() =>
      expect(sendRegisterCodeMock).toHaveBeenCalledWith({ type: "phone", phone: "+81 90-1234-5678" }),
    );

    fireEvent.change(screen.getByLabelText("Verification Code"), { target: { value: "123456" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "phonepass" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));

    await waitFor(() =>
      expect(registerWithCodeMock).toHaveBeenCalledWith({
        type: "phone",
        phone: "+81 90-1234-5678",
        code: "123456",
        password: "phonepass",
      }),
    );
    await waitFor(() =>
      expect(loginMock).toHaveBeenCalledWith({
        email: "phone-819012345678@mock.local",
        password: "phonepass",
      }),
    );
    await waitFor(() =>
      expect(setAuthSessionMock).toHaveBeenCalledWith("token123", "phone-819012345678@mock.local"),
    );
    await waitFor(() => expect(reloadBootstrapMock).toHaveBeenCalled());
  });

  it.each(["email", "phone"] as const)("registers with an autofilled fixed mock code for %s", async (type) => {
    const target = type === "email" ? "newuser@example.com" : "+819012345678";
    const email = type === "email" ? target : "phone-819012345678@mock.local";
    sendRegisterCodeMock.mockResolvedValue({ ok: true, expiresIn: 300, delivery: "mock", mockCode: "123456" });
    registerWithCodeMock.mockResolvedValue({ id: 3, username: "Test", email });
    loginMock.mockResolvedValue({ id: 3, username: "Test", email, token: "mock-token" });
    reloadBootstrapMock.mockResolvedValue({});
    render(
      <I18nProvider>
        <MemoryRouter initialEntries={["/register"]}>
          <Routes>
            <Route path="/register" element={<RegisterScreen />} />
            <Route path="/profile" element={<div>Profile loaded</div>} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>,
    );
    if (type === "phone") fireEvent.click(screen.getByRole("button", { name: "Phone Register" }));
    fireEvent.change(screen.getByLabelText(type === "email" ? "Email" : "Phone"), { target: { value: target } });
    fireEvent.click(screen.getByRole("button", { name: "Send Code" }));
    expect(await screen.findByText("Test verification code: 123456. No email or SMS was sent.")).toBeInTheDocument();
    expect(screen.getByLabelText("Verification Code")).toHaveValue("123456");
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "test-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));
    expect(await screen.findByText("Profile loaded")).toBeInTheDocument();
    expect(registerWithCodeMock).toHaveBeenCalledWith({ type, [type]: target, code: "123456", password: "test-password" });
    expect(setAuthSessionMock).toHaveBeenCalledWith("mock-token", email);
  });

  it("shows a deployment error when email verification falls back to server logs", async () => {
    sendRegisterCodeMock.mockResolvedValue({ ok: true, expiresIn: 300, delivery: "log" });

    render(
      <I18nProvider>
        <MemoryRouter initialEntries={["/register"]}>
          <Routes>
            <Route path="/register" element={<RegisterScreen />} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>,
    );

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "newuser@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send Code" }));

    await waitFor(() =>
      expect(sendRegisterCodeMock).toHaveBeenCalledWith({ type: "email", email: "newuser@example.com" }),
    );
    expect(
      screen.getByText("Email delivery is not configured on the server. Add SMTP settings before using email registration."),
    ).toBeInTheDocument();
  });
});
