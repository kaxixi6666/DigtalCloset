import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppDataProvider, useAppData } from "../../app-data";
import { hasAuthSession, setAuthSession } from "../../auth";
import { I18nProvider } from "../../i18n";
import type { BootstrapResponse } from "../../types";
import { LoginScreen } from "../screens/LoginScreen";
import { AccountDataGate } from "./AccountDataGate";
import { EntryRedirect } from "./EntryRedirect";

const bootstrap = vi.fn();
const login = vi.fn();
vi.mock("../../api", () => ({ api: { summary: (...args: unknown[]) => bootstrap(...args), login: (...args: unknown[]) => login(...args) } }));

function deferred() {
  let resolve!: (value: BootstrapResponse) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<BootstrapResponse>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const account: BootstrapResponse = {
  items: [], marketplaceItems: [], outfits: [], messages: [], settings: { language: "en" },
  profile: { id: 2, username: "My Account", email: "me@example.com", avatarUrl: null, gender: null, birthday: null, address: null, totalItems: 0, listings: 0, favorites: 0 },
};

function Profile() {
  const { profile } = useAppData();
  return <h1>{profile.username || "Default Account"}</h1>;
}

function renderApp(path: string) {
  return render(
    <I18nProvider><AppDataProvider><MemoryRouter initialEntries={[path]}><Routes>
      <Route path="/" element={<EntryRedirect />} />
      <Route path="/login" element={<LoginScreen />} />
      <Route path="/profile" element={<AccountDataGate><Profile /></AccountDataGate>} />
    </Routes></MemoryRouter></AppDataProvider></I18nProvider>,
  );
}

function submitPassword() {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "me@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "test-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
}

describe("account data loading", () => {
  beforeEach(() => {
    const storage = new Map<string, string>([["closet-plus-language", "en"]]);
    vi.stubGlobal("localStorage", { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value), removeItem: (key: string) => storage.delete(key) });
    bootstrap.mockReset();
    login.mockResolvedValue({ id: 2, username: "My Account", email: "me@example.com", token: "test-token" });
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("shows login on a first visit without a saved session", async () => {
    renderApp("/");
    expect(await screen.findByLabelText("Password")).toBeInTheDocument();
    expect(bootstrap).not.toHaveBeenCalled();
  });

  it.each(["/", "/login", "/login/"])("opens the current profile on a return visit to %s", async (path) => {
    setAuthSession("test-token", "me@example.com");
    bootstrap.mockResolvedValue(account);
    renderApp(path);
    expect(await screen.findByRole("heading", { name: "My Account" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
  });

  it("waits for the signed-in account before leaving password login", async () => {
    const pending = deferred();
    bootstrap.mockReturnValue(pending.promise);
    renderApp("/login");
    submitPassword();
    await waitFor(() => expect(bootstrap).toHaveBeenCalledOnce());
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    await act(async () => pending.resolve(account));
    expect(await screen.findByRole("heading", { name: "My Account" })).toBeInTheDocument();
    expect(screen.queryByText("Default Account")).not.toBeInTheDocument();
  });

  it("hides the placeholder on a refresh with a saved session", async () => {
    setAuthSession("test-token", "me@example.com");
    const pending = deferred();
    bootstrap.mockReturnValue(pending.promise);
    renderApp("/profile");
    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
    expect(screen.getByRole("link", { name: "Profile" })).toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    await act(async () => pending.resolve(account));
    expect(await screen.findByRole("heading", { name: "My Account" })).toBeInTheDocument();
  });

  it("keeps failed account hydration on login and clears the incomplete session", async () => {
    const pending = deferred();
    bootstrap.mockReturnValue(pending.promise);
    renderApp("/login");
    submitPassword();
    await waitFor(() => expect(bootstrap).toHaveBeenCalledOnce());
    await act(async () => pending.reject(new Error("Account request failed")));
    expect(await screen.findByText("Account request failed")).toBeInTheDocument();
    expect(hasAuthSession()).toBe(false);
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("rejects another account's data and permits retry after a failed load", async () => {
    setAuthSession("test-token", "me@example.com");
    bootstrap.mockResolvedValueOnce({ ...account, profile: { ...account.profile, username: "Previous Account", email: "old@example.com" } });
    renderApp("/profile");
    expect(await screen.findByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByText("Previous Account")).not.toBeInTheDocument();
    bootstrap.mockRejectedValueOnce(new Error("Network unavailable"));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("button", { name: "Retry" })).toBeInTheDocument();
    bootstrap.mockResolvedValueOnce(account);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("heading", { name: "My Account" })).toBeInTheDocument();
  });
});
