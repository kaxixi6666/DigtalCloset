import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppDataProvider, useAppData } from "./app-data";
import type { BootstrapResponse, ClosetItem, MarketplaceItem, Outfit } from "./types";
import { api } from "./api";

const hasAuthSessionMock = vi.fn();
const getAuthUserEmailMock = vi.fn();

vi.mock("./api", () => ({
  api: {
    bootstrap: vi.fn(),
    summary: vi.fn(),
    closetPage: vi.fn(),
    marketplacePage: vi.fn(),
    outfits: vi.fn(),
    messages: vi.fn(),
    createItem: vi.fn(),
    updateItem: vi.fn(),
    deleteItem: vi.fn(),
    markItemWorn: vi.fn(),
    rateItem: vi.fn(),
    sellItem: vi.fn(),
    toggleMarketplaceFavorite: vi.fn(),
    createOutfit: vi.fn(),
    deleteOutfit: vi.fn(),
    sendMessage: vi.fn(),
    updateLanguage: vi.fn(),
    updateProfileAvatar: vi.fn(),
    updateProfile: vi.fn(),
  },
}));

vi.mock("./auth", () => ({
  hasAuthSession: () => hasAuthSessionMock(),
  getAuthUserEmail: () => getAuthUserEmailMock(),
}));

const mockedApi = vi.mocked(api);

function createDeferredPromise<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeBootstrapResponse(overrides: Partial<BootstrapResponse> = {}): BootstrapResponse {
  return {
    items: [
      {
        id: "seed1",
        name: "Seed Cardigan",
        category: "Tops",
        color: "Beige",
        brand: "Uniqlo",
        image: "https://example.com/seed.jpg",
        price: 48,
        currency: "USD",
        isFavorite: false,
        season: "Winter",
        purchaseDate: "2026-01-10",
        wearCount: 2,
        score: null,
        createdAt: "2026-01-10T10:00:00",
      },
    ],
    marketplaceItems: [],
    outfits: [],
    messages: [],
    profile: {
      id: 1,
      username: "Maya Chen",
      email: "maya@example.com",
      avatarUrl: null,
      gender: null,
      birthday: null,
      address: null,
      totalItems: 1,
      listings: 0,
      favorites: 0,
    },
    settings: {
      language: "en",
    },
    ...overrides,
  };
}

describe("AppDataProvider", () => {
  beforeEach(() => {
    hasAuthSessionMock.mockReturnValue(true);
    getAuthUserEmailMock.mockReturnValue("maya@example.com");
    mockedApi.summary.mockResolvedValue(makeBootstrapResponse());
    mockedApi.closetPage.mockResolvedValue({ items: [], hasMore: false });
    mockedApi.marketplacePage.mockResolvedValue({ items: [], hasMore: false });
    mockedApi.outfits.mockResolvedValue([]);
    mockedApi.messages.mockResolvedValue([]);
    mockedApi.summary.mockResolvedValue(makeBootstrapResponse());
    mockedApi.createItem.mockReset();
    mockedApi.updateItem.mockReset();
    mockedApi.deleteItem.mockReset();
    mockedApi.updateProfileAvatar.mockReset();
    mockedApi.updateProfile.mockReset();
  });

  it("skips bootstrap when there is no authenticated session", async () => {
    hasAuthSessionMock.mockReturnValue(false);

    const { result } = renderHook(() => useAppData(), {
      wrapper: AppDataProvider,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockedApi.summary).not.toHaveBeenCalled();
    expect(result.current.profile).toMatchObject({
      id: 0,
      username: "",
      email: "",
    });
  });

  it("adds a created item to the front of the closet and updates totals", async () => {
    const createdItem: ClosetItem = {
      id: "newitem01",
      name: "New Coat",
      category: "Outerwear",
      color: "Brown",
      brand: null,
      image: "https://example.com/new.jpg",
      price: 100,
      currency: "USD",
      isFavorite: false,
      season: "Winter",
      purchaseDate: "2026-04-12",
      wearCount: 0,
      score: null,
      createdAt: "2026-04-12T10:00:00",
    };
    mockedApi.createItem.mockResolvedValue(createdItem);

    const { result } = renderHook(() => useAppData(), {
      wrapper: AppDataProvider,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.createItem({
        name: "New Coat",
        category: "Outerwear",
        color: "Brown",
        season: "Winter",
        purchase_date: "2026-04-12",
        price: 100,
        currency: "USD",
        image: "https://example.com/new.jpg",
      });
    });

    expect(result.current.items[0]).toEqual(createdItem);
    expect(result.current.profile.totalItems).toBe(2);
    expect(mockedApi.createItem).toHaveBeenCalledTimes(1);
  });

  it("does not expose seeded profile data before bootstrap resolves", async () => {
    const deferredBootstrap = createDeferredPromise<BootstrapResponse>();
    mockedApi.summary.mockReturnValueOnce(deferredBootstrap.promise);

    const { result } = renderHook(() => useAppData(), {
      wrapper: AppDataProvider,
    });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.profile).toMatchObject({
      id: 0,
      username: "",
      email: "",
    });

    await act(async () => {
      deferredBootstrap.resolve(makeBootstrapResponse());
      await deferredBootstrap.promise;
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.profile).toMatchObject({
      id: 1,
      username: "Maya Chen",
      email: "maya@example.com",
    });
  });

  it("removes a deleted item from closet, marketplace, and outfits", async () => {
    const marketplaceItem: MarketplaceItem = {
      id: "listing1",
      itemId: "seed1",
      ownerUserId: 1,
      ownerUsername: "Maya Chen",
      name: "Seed Cardigan",
      category: "Tops",
      color: "Beige",
      image: "https://example.com/seed.jpg",
      price: 48,
      currency: "USD",
      isFavorite: false,
      createdAt: "2026-01-10T10:00:00",
    };
    const outfit: Outfit = {
      id: "outfit1",
      name: "Weekend",
      itemIds: ["seed1", "other"],
      createdDate: "2026-04-01",
    };
    mockedApi.summary.mockResolvedValue(
      makeBootstrapResponse({
        marketplaceItems: [marketplaceItem],
        outfits: [outfit],
      }),
    );
    mockedApi.deleteItem.mockResolvedValue({ ok: true });

    const { result } = renderHook(() => useAppData(), {
      wrapper: AppDataProvider,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.deleteItem("seed1");
    });

    expect(result.current.items).toHaveLength(0);
    expect(result.current.marketplaceItems).toHaveLength(0);
    expect(result.current.outfits[0].itemIds).toEqual(["other"]);
    expect(result.current.profile.totalItems).toBe(0);
    expect(mockedApi.deleteItem).toHaveBeenCalledWith("seed1");
  });

  it("applies item updates including wear count", async () => {
    const updatedItem: ClosetItem = {
      id: "seed1",
      name: "Seed Cardigan Updated",
      category: "",
      color: "Black",
      brand: "Uniqlo",
      image: "https://example.com/updated.jpg",
      price: 0,
      currency: "USD",
      isFavorite: false,
      season: "",
      purchaseDate: "",
      wearCount: 7,
      score: null,
    };
    mockedApi.updateItem.mockResolvedValue(updatedItem);

    const { result } = renderHook(() => useAppData(), {
      wrapper: AppDataProvider,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.updateItem("seed1", {
        name: "Seed Cardigan Updated",
        category: "",
        color: "Black",
        season: "",
        purchase_date: "",
        price: 0,
        currency: "USD",
        image: "https://example.com/updated.jpg",
        wear_count: 7,
      });
    });

    expect(result.current.items[0]).toEqual(updatedItem);
    expect(result.current.items[0].wearCount).toBe(7);
    expect(mockedApi.updateItem).toHaveBeenCalledWith("seed1", expect.objectContaining({ wear_count: 7 }));
  });

  it("updates the profile avatar from the backend response", async () => {
    mockedApi.updateProfileAvatar.mockResolvedValue({
      id: 1,
      username: "Maya Chen",
      email: "maya@example.com",
      avatarUrl: "data:image/jpeg;base64,avatar",
      gender: null,
      birthday: null,
      address: null,
    });

    const { result } = renderHook(() => useAppData(), {
      wrapper: AppDataProvider,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.updateProfileAvatar("data:image/jpeg;base64,avatar");
    });

    expect(mockedApi.updateProfileAvatar).toHaveBeenCalledWith({
      avatarUrl: "data:image/jpeg;base64,avatar",
    });
    expect(result.current.profile.avatarUrl).toBe("data:image/jpeg;base64,avatar");
  });

  it("updates profile details from the backend response", async () => {
    mockedApi.updateProfile.mockResolvedValue({
      id: 1,
      username: "Maya Lane",
      email: "maya@example.com",
      avatarUrl: null,
      gender: "Female",
      birthday: "1998-08-06",
      address: "Tokyo",
    });

    const { result } = renderHook(() => useAppData(), {
      wrapper: AppDataProvider,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.updateProfile({
        username: "Maya Lane",
        gender: "Female",
        birthday: "1998-08-06",
        address: "Tokyo",
      });
    });

    expect(mockedApi.updateProfile).toHaveBeenCalledWith({
      username: "Maya Lane",
      gender: "Female",
      birthday: "1998-08-06",
      address: "Tokyo",
    });
    expect(result.current.profile).toMatchObject({
      username: "Maya Lane",
      gender: "Female",
      birthday: "1998-08-06",
      address: "Tokyo",
    });
  });

  it("loads a closet page only when needed and reuses it for the same account", async () => {
    mockedApi.summary.mockResolvedValue(makeBootstrapResponse({ items: [], outfits: [] }));
    mockedApi.closetPage.mockResolvedValue({ items: makeBootstrapResponse().items, hasMore: false });
    const { result } = renderHook(() => useAppData(), { wrapper: AppDataProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockedApi.closetPage).not.toHaveBeenCalled();
    await act(async () => { await result.current.ensureScope("closet"); });
    expect(result.current.items).toHaveLength(1);
    await act(async () => { await result.current.ensureScope("closet"); });
    expect(mockedApi.closetPage).toHaveBeenCalledTimes(1);

    getAuthUserEmailMock.mockReturnValue("other@example.com");
    await act(async () => { await result.current.ensureScope("closet"); });
    expect(mockedApi.closetPage).toHaveBeenCalledTimes(2);
  });
});
