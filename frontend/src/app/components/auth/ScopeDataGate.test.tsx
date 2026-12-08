import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { ScopeDataGate } from "./ScopeDataGate";

let resolveScope: (() => void) | undefined;
const ensureScope = vi.fn(() => new Promise<void>((resolve) => { resolveScope = resolve; }));
vi.mock("../../app-data", () => ({ useAppData: () => ({ profile: { id: 1 }, ensureScope }) }));
vi.mock("../../i18n", () => ({ useI18n: () => ({ t: (key: string) => key === "loading" ? "Loading..." : key }) }));

describe("ScopeDataGate", () => {
  it("does not fetch the entire marketplace before opening one listing", () => {
    ensureScope.mockClear();
    render(<MemoryRouter initialEntries={["/marketplace/listing1"]}>
      <ScopeDataGate><div>Listing detail</div></ScopeDataGate>
    </MemoryRouter>);
    expect(screen.getByText("Listing detail")).toBeInTheDocument();
    expect(ensureScope).not.toHaveBeenCalled();
  });

  it("waits for the active module while leaving its parent shell mounted", async () => {
    render(<MemoryRouter initialEntries={["/closet"]}>
      <div>App shell</div>
      <ScopeDataGate><div>Closet content</div></ScopeDataGate>
    </MemoryRouter>);
    expect(screen.getByText("App shell")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
    expect(screen.queryByText("Closet content")).not.toBeInTheDocument();
    expect(ensureScope).toHaveBeenCalledWith("closet");
    await act(async () => resolveScope?.());
    expect(screen.getByText("Closet content")).toBeInTheDocument();
  });
});
