import { I18nProvider } from "../../i18n";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChunkLoadRecovery, isChunkLoadError, shouldReloadChunk } from "./ChunkLoadRecovery";

describe("chunk recovery", () => {
  afterEach(() => vi.unstubAllGlobals());
  const missingChunk = new TypeError("Failed to fetch dynamically imported module: /assets/ProfileScreen-old.js");

  it("recognizes a removed page bundle and limits automatic reloads", () => {
    expect(isChunkLoadError(missingChunk)).toBe(true);
    expect(shouldReloadChunk(missingChunk, 0, 120_000)).toBe(true);
    expect(shouldReloadChunk(missingChunk, 90_000, 120_000)).toBe(false);
    expect(shouldReloadChunk(new Error("A regular application error"), 0, 120_000)).toBe(false);
  });

  it.each([
    ["zh", "刷新页面"], ["ja", "ページを再読み込み"], ["en", "Refresh page"], // ["th", "รีเฟรชหน้า"],
  ])("offers a localized refresh action in %s", async (language, label) => {
    vi.stubGlobal("localStorage", { getItem: () => language, setItem: vi.fn() });
    sessionStorage.setItem("closet-plus-chunk-reload", String(Date.now()));
    const router = createMemoryRouter([{
      path: "/profile",
      element: <ThrowMissingChunk />,
      errorElement: <ChunkLoadRecovery />,
    }], { initialEntries: ["/profile"] });
    render(<I18nProvider><RouterProvider router={router} /></I18nProvider>);
    expect(await screen.findByRole("button", { name: label })).toBeInTheDocument();
    sessionStorage.removeItem("closet-plus-chunk-reload");
  });
});

function ThrowMissingChunk(): never {
  throw new TypeError("Failed to fetch dynamically imported module: /assets/ProfileScreen-old.js");
}
