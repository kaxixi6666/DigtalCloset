import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { ChunkLoadRecovery, isChunkLoadError, shouldReloadChunk } from "./ChunkLoadRecovery";

describe("chunk recovery", () => {
  const missingChunk = new TypeError("Failed to fetch dynamically imported module: /assets/ProfileScreen-old.js");

  it("recognizes a removed page bundle and limits automatic reloads", () => {
    expect(isChunkLoadError(missingChunk)).toBe(true);
    expect(shouldReloadChunk(missingChunk, 0, 120_000)).toBe(true);
    expect(shouldReloadChunk(missingChunk, 90_000, 120_000)).toBe(false);
    expect(shouldReloadChunk(new Error("A regular application error"), 0, 120_000)).toBe(false);
  });

  it("shows a refresh action when a page bundle fails to load", async () => {
    sessionStorage.setItem("closet-plus-chunk-reload", String(Date.now()));
    const router = createMemoryRouter([{
      path: "/profile",
      element: <ThrowMissingChunk />,
      errorElement: <ChunkLoadRecovery />,
    }], { initialEntries: ["/profile"] });
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole("button", { name: "刷新页面" })).toBeInTheDocument();
    sessionStorage.removeItem("closet-plus-chunk-reload");
  });
});

function ThrowMissingChunk(): never {
  throw new TypeError("Failed to fetch dynamically imported module: /assets/ProfileScreen-old.js");
}
