import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProtectedImage } from "./ProtectedImage";

vi.mock("../../api", () => ({ resolveApiUrl: (path: string) => `https://api.example.com${path}` }));
let authToken = "demo-token";
vi.mock("../../auth", () => ({ getAuthToken: () => authToken }));

let reveal: (() => void) | undefined;

class FakeObserver {
  constructor(private callback: IntersectionObserverCallback) {
    reveal = () => this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
  observe() {}
  disconnect() {}
}

describe("ProtectedImage", () => {
  beforeEach(() => {
    authToken = "demo-token";
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(["image"]) }));
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:demo-image"), revokeObjectURL: vi.fn() });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("fetches a private image only after it becomes visible, using the current account", async () => {
    const path = `/api/items/demo/image/${"a".repeat(32)}`;
    render(<ProtectedImage src={path} alt="Coat" />);
    expect(fetch).not.toHaveBeenCalled();
    act(() => reveal?.());
    await waitFor(() => expect(screen.getByRole("img", { name: "Coat" })).toHaveAttribute("src", "blob:demo-image"));
    expect(fetch).toHaveBeenCalledWith(`https://api.example.com${path}?thumbnail=true`, {
      headers: { Authorization: "Bearer demo-token" }, cache: "no-store",
    });
  });

  it("does not reuse another account's in-memory image", async () => {
    const path = `/api/items/shared/image/${"b".repeat(32)}`;
    render(<ProtectedImage src={path} alt="First" />);
    act(() => reveal?.());
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    authToken = "other-token";
    render(<ProtectedImage src={path} alt="Second" />);
    act(() => reveal?.());
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(fetch).toHaveBeenLastCalledWith(`https://api.example.com${path}?thumbnail=true`, {
      headers: { Authorization: "Bearer other-token" }, cache: "no-store",
    });
  });

  it("requests the original image for a detail view", async () => {
    const path = `/api/items/detail/image/${"c".repeat(32)}`;
    render(<ProtectedImage src={path} thumbnail={false} alt="Detail" />);
    act(() => reveal?.());
    await waitFor(() => expect(fetch).toHaveBeenCalledWith(`https://api.example.com${path}`, {
      headers: { Authorization: "Bearer demo-token" }, cache: "no-store",
    }));
  });

  it("fetches an API avatar with a token but never sends it to an unrelated origin", async () => {
    const avatar = `https://api.example.com/api/profile/1/avatar/${"d".repeat(32)}`;
    render(<ProtectedImage src={avatar} alt="Avatar" />);
    act(() => reveal?.());
    await waitFor(() => expect(fetch).toHaveBeenCalledWith(avatar, {
      headers: { Authorization: "Bearer demo-token" }, cache: "no-store",
    }));
    render(<ProtectedImage src={`https://other.example.com/api/profile/1/avatar/${"d".repeat(32)}`} alt="External" />);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
