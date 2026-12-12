import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { expect, it, vi } from "vitest";
import { MarketplaceDetailScreen } from "./MarketplaceDetailScreen";

const { listing, messages } = vi.hoisted(() => ({ listing: vi.fn(), messages: vi.fn() }));
vi.mock("../../api", () => ({ api: { getMarketplaceListing: listing, getMarketplaceMessages: messages } }));
vi.mock("../../app-data", () => ({ useAppData: () => ({ profile: { id: 1 } }) }));
vi.mock("../items/ProtectedImage", () => ({ ProtectedImage: () => null }));
const t = (key: string) => key;
vi.mock("../../i18n", () => ({ useI18n: () => ({ language: "en", t }) }));

function openListing() {
  render(<MemoryRouter initialEntries={["/marketplace/1"]}><Routes>
    <Route path="/marketplace/:listingId" element={<MarketplaceDetailScreen />} />
  </Routes></MemoryRouter>);
}

it("keeps the item visible during a slow board request and retries only the board", async () => {
  listing.mockResolvedValue({ name: "Coat", price: 25, currency: "USD" });
  let fail!: () => void;
  messages.mockReturnValueOnce(new Promise((_, reject) => { fail = () => reject(new Error("offline")); }))
    .mockResolvedValueOnce([]);
  openListing();
  expect(await screen.findByRole("heading", { name: "Coat" })).toBeVisible();
  expect(screen.getByRole("button", { name: "send" })).toBeDisabled();
  fail();
  fireEvent.click(await screen.findByRole("button", { name: "auth.retryAccountLoad" }));
  expect(await screen.findByText("noMessagesYet")).toBeVisible();
  expect(listing).toHaveBeenCalledTimes(1);
  expect(messages).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("button", { name: "send" })).toBeEnabled();
});

it("still shows the missing item state if the listing itself is missing", async () => {
  listing.mockRejectedValueOnce(new Error("missing"));
  messages.mockResolvedValueOnce([]);
  openListing();
  expect(await screen.findByRole("heading", { name: "itemNotFound" })).toBeVisible();
});
