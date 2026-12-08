import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProtectedImage } from "./ProtectedImage";

vi.mock("../../api", () => ({ resolveApiUrl: (path: string) => `https://api.example.com${path}` }));
let authEmail = "demo@example.com";
vi.mock("../../auth", () => ({ getAuthUserEmail: () => authEmail }));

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
    authEmail = "demo@example.com";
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
      headers: { "X-Closet-User-Email": "demo@example.com" }, cache: "no-store",
    });
  });

  it("does not reuse another account's in-memory image", async () => {
    const path = `/api/items/shared/image/${"b".repeat(32)}`;
    render(<ProtectedImage src={path} alt="First" />);
    act(() => reveal?.());
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    authEmail = "other@example.com";
    render(<ProtectedImage src={path} alt="Second" />);
    act(() => reveal?.());
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(fetch).toHaveBeenLastCalledWith(`https://api.example.com${path}?thumbnail=true`, {
      headers: { "X-Closet-User-Email": "other@example.com" }, cache: "no-store",
    });
  });

  it("requests the original image for a detail view", async () => {
    const path = `/api/items/detail/image/${"c".repeat(32)}`;
    render(<ProtectedImage src={path} thumbnail={false} alt="Detail" />);
    act(() => reveal?.());
    await waitFor(() => expect(fetch).toHaveBeenCalledWith(`https://api.example.com${path}`, {
      headers: { "X-Closet-User-Email": "demo@example.com" }, cache: "no-store",
    }));
  });
});
