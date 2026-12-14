import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api } from "./api";
import { getAuthUserEmail, hasAuthSession } from "./auth";
import type { BootstrapResponse, ClosetItem, MarketplaceItem, Outfit, Profile, SupportedLanguage } from "./types";

type AppDataContextValue = BootstrapResponse & {
  isLoading: boolean;
  reloadBootstrap: () => Promise<BootstrapResponse>;
  ensureScope: (scope: "closet" | "marketplace" | "chat") => Promise<void>;
  createItem: (payload: {
    name: string;
    category: string;
    color: string;
    season: string;
    purchase_date: string;
    price: number;
    currency: string;
    image?: string | null;
  }) => Promise<ClosetItem>;
  updateItem: (itemId: string, payload: {
    name: string;
    category: string;
    color: string;
    season: string;
    purchase_date: string;
    price: number;
    currency: string;
    image?: string | null;
    wear_count?: number;
  }) => Promise<ClosetItem>;
  deleteItem: (itemId: string) => Promise<void>;
  markItemWorn: (itemId: string) => Promise<ClosetItem>;
  rateItem: (itemId: string, score: number) => Promise<ClosetItem>;
  sellItem: (itemId: string, price: number, currency: string) => Promise<MarketplaceItem>;
  toggleMarketplaceFavorite: (listingId: string) => Promise<MarketplaceItem>;
  createOutfit: (itemIds: string[], name?: string) => Promise<Outfit>;
  deleteOutfit: (outfitId: string) => Promise<void>;
  askStylist: (text: string, language: SupportedLanguage) => Promise<void>;
  updateLanguagePreference: (language: SupportedLanguage) => Promise<void>;
  updateProfileAvatar: (avatarUrl: string | null) => Promise<void>;
  updateProfile: (payload: { username?: string; gender?: string; birthday?: string; address?: string }) => Promise<void>;
  setProfile: (profile: Profile | ((current: Profile) => Profile)) => void;
};

const AppDataContext = createContext<AppDataContextValue | null>(null);

const emptyState: BootstrapResponse = {
  items: [],
  marketplaceItems: [],
  outfits: [],
  messages: [],
  profile: {
    id: 0,
    username: "",
    email: "",
    avatarUrl: null,
    gender: null,
    birthday: null,
    address: null,
    totalItems: 0,
    listings: 0,
    favorites: 0,
  },
  settings: {
    language: "en",
  },
};

function recomputeProfile(previous: BootstrapResponse, current: BootstrapResponse): Profile {
  // Update totals by the local mutation delta; only one list page may be loaded.
  const ownListings = (state: BootstrapResponse) => state.marketplaceItems.filter((item) => item.ownerUserId === state.profile.id).length;
  const favorites = (state: BootstrapResponse) => state.items.filter((item) => item.isFavorite).length +
    state.marketplaceItems.filter((item) => item.isFavorite).length;
  return {
    ...current.profile,
    totalItems: previous.profile.totalItems + current.items.length - previous.items.length,
    listings: previous.profile.listings + ownListings(current) - ownListings(previous),
    favorites: previous.profile.favorites + favorites(current) - favorites(previous),
  };
}

/** Loads and mutates the authenticated user's app data for descendant screens. */
export function AppDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BootstrapResponse>(emptyState);
  const [isLoading, setIsLoading] = useState(() => hasAuthSession());
  const latestBootstrapRequestId = useRef(0);
  const loadedScopes = useRef(new Set<string>());
  const pendingScopes = useRef(new Map<string, Promise<void>>());
  const scopeEmail = useRef(getAuthUserEmail());

  function resetScopes() {
    loadedScopes.current.clear();
    pendingScopes.current.clear();
    scopeEmail.current = getAuthUserEmail();
  }

  async function loadBootstrap() {
    if (!hasAuthSession()) {
      resetScopes();
      // Invalidate in-flight bootstrap responses when the session disappears.
      latestBootstrapRequestId.current += 1;
      setState(emptyState);
      setIsLoading(false);
      return emptyState;
    }

    const requestId = latestBootstrapRequestId.current + 1;
    latestBootstrapRequestId.current = requestId;
    resetScopes();
    setIsLoading(true);
    try {
      const data = await api.summary();
      if (latestBootstrapRequestId.current === requestId) {
        setState(data);
        setIsLoading(false);
      }
      return data;
    } catch (error) {
      if (latestBootstrapRequestId.current === requestId) {
        setState(emptyState);
        setIsLoading(false);
      }
      throw error;
    }
  }

  useEffect(() => {
    let cancelled = false;
    if (!hasAuthSession()) {
      return () => {
        cancelled = true;
      };
    }

    const requestId = latestBootstrapRequestId.current + 1;
    latestBootstrapRequestId.current = requestId;
    api.summary()
      .then((data) => {
        // Only the newest bootstrap request is allowed to hydrate shared state.
        if (!cancelled && latestBootstrapRequestId.current === requestId) {
          setState(data);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled && latestBootstrapRequestId.current === requestId) {
          setState(emptyState);
          setIsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value: AppDataContextValue = {
      ...state,
      isLoading,
      async reloadBootstrap() {
        return loadBootstrap();
      },
      async ensureScope(scope) {
        const email = getAuthUserEmail();
        if (scopeEmail.current !== email) resetScopes();
        if (!email || loadedScopes.current.has(scope)) return;
        const pending = pendingScopes.current.get(scope);
        if (pending) return pending;
        const requestId = latestBootstrapRequestId.current;
        const work = (async () => {
          if (scope === "closet") {
            const outfitsPromise = api.outfits();
            const items: ClosetItem[] = [];
            let page;
            do {
              page = await api.closetPage(items.length, 100);
              items.push(...page.items);
            } while (page.hasMore && page.items.length > 0 && getAuthUserEmail() === email && latestBootstrapRequestId.current === requestId);
            const outfits = await outfitsPromise;
            if (getAuthUserEmail() !== email || latestBootstrapRequestId.current !== requestId) return;
            setState((current) => ({ ...current, items, outfits }));
          } else if (scope === "marketplace") {
            const marketplaceItems: MarketplaceItem[] = [];
            let page;
            do {
              page = await api.marketplacePage(marketplaceItems.length, 100);
              marketplaceItems.push(...page.items);
            } while (page.hasMore && page.items.length > 0 && getAuthUserEmail() === email && latestBootstrapRequestId.current === requestId);
            if (getAuthUserEmail() !== email || latestBootstrapRequestId.current !== requestId) return;
            setState((current) => ({ ...current, marketplaceItems }));
          } else {
            const messages = await api.messages();
            if (getAuthUserEmail() !== email || latestBootstrapRequestId.current !== requestId) return;
            setState((current) => ({ ...current, messages }));
          }
          loadedScopes.current.add(scope);
        })();
        pendingScopes.current.set(scope, work);
        try { await work; } finally {
          if (pendingScopes.current.get(scope) === work) pendingScopes.current.delete(scope);
        }
      },
      async createItem(payload) {
        const item = await api.createItem(payload);
        setState((current) => {
          const next = { ...current, items: [item, ...current.items] };
          return { ...next, profile: recomputeProfile(current, next) };
        });
        return item;
      },
      async updateItem(itemId, payload) {
        const updated = await api.updateItem(itemId, payload);
        setState((current) => {
          const next = {
            ...current,
            items: current.items.map((item) => (item.id === itemId ? updated : item)),
            // Marketplace cards mirror editable closet fields for listed items.
            marketplaceItems: current.marketplaceItems.map((item) =>
              item.itemId === itemId
                ? {
                    ...item,
                    name: updated.name,
                    category: updated.category,
                    color: updated.color,
                    image: updated.image,
                    season: updated.season,
                  }
                : item,
            ),
          };
          return { ...next, profile: recomputeProfile(current, next) };
        });
        return updated;
      },
      async deleteItem(itemId) {
        await api.deleteItem(itemId);
        setState((current) => {
          const next = {
            ...current,
            items: current.items.filter((item) => item.id !== itemId),
            marketplaceItems: current.marketplaceItems.filter((item) => item.itemId !== itemId),
            // Existing outfits remain but no longer reference deleted item ids.
            outfits: current.outfits.map((outfit) => ({
              ...outfit,
              itemIds: outfit.itemIds.filter((entry) => entry !== itemId),
            })),
          };
          return { ...next, profile: recomputeProfile(current, next) };
        });
      },
      async markItemWorn(itemId) {
        const updated = await api.markItemWorn(itemId);
        setState((current) => ({
          ...current,
          items: current.items.map((item) => (item.id === itemId ? updated : item)),
        }));
        return updated;
      },
      async rateItem(itemId, score) {
        const updated = await api.rateItem(itemId, { score });
        setState((current) => ({
          ...current,
          items: current.items.map((item) => (item.id === itemId ? updated : item)),
        }));
        return updated;
      },
      async sellItem(itemId, price, currency) {
        const listing = await api.sellItem(itemId, { price, currency });
        setState((current) => {
          const exists = current.marketplaceItems.some((item) => item.id === listing.id);
          // Selling an already listed item updates that listing instead of duplicating it.
          const next = {
            ...current,
            marketplaceItems: exists
              ? current.marketplaceItems.map((item) => (item.id === listing.id ? listing : item))
              : [listing, ...current.marketplaceItems],
          };
          return { ...next, profile: recomputeProfile(current, next) };
        });
        return listing;
      },
      async toggleMarketplaceFavorite(listingId) {
        const updated = await api.toggleMarketplaceFavorite(listingId);
        setState((current) => {
          const next = {
            ...current,
            marketplaceItems: current.marketplaceItems.map((item) => (item.id === listingId ? updated : item)),
          };
          return { ...next, profile: recomputeProfile(current, next) };
        });
        return updated;
      },
      async createOutfit(itemIds, name = "New Outfit") {
        const requestId = latestBootstrapRequestId.current;
        const outfit = await api.createOutfit({ name, item_ids: itemIds });
        if (requestId === latestBootstrapRequestId.current) {
          setState((current) => current.profile.id === state.profile.id
            ? { ...current, outfits: [outfit, ...current.outfits] } : current);
        }
        return outfit;
      },
      async deleteOutfit(outfitId) {
        await api.deleteOutfit(outfitId);
        setState((current) => ({ ...current, outfits: current.outfits.filter((outfit) => outfit.id !== outfitId) }));
      },
      async askStylist(text, language) {
        const requestId = latestBootstrapRequestId.current;
        const { messages } = await api.askStylist(text, language);
        if (requestId !== latestBootstrapRequestId.current) return;
        setState((current) => current.profile.id === state.profile.id
          ? { ...current, messages: [...current.messages, ...messages] } : current);
      },
      async updateLanguagePreference(language) {
        await api.updateLanguage(language);
        setState((current) => ({ ...current, settings: { language } }));
      },
      async updateProfileAvatar(avatarUrl) {
        const updated = await api.updateProfileAvatar({ avatarUrl });
        setState((current) => ({
          ...current,
          profile: {
            ...current.profile,
            username: updated.username,
            email: updated.email,
            avatarUrl: updated.avatarUrl ?? null,
            gender: updated.gender ?? null,
            birthday: updated.birthday ?? null,
            address: updated.address ?? null,
          },
        }));
      },
      async updateProfile(payload) {
        const updated = await api.updateProfile(payload);
        setState((current) => ({
          ...current,
          profile: {
            ...current.profile,
            username: updated.username,
            email: updated.email,
            avatarUrl: updated.avatarUrl ?? null,
            gender: updated.gender ?? null,
            birthday: updated.birthday ?? null,
            address: updated.address ?? null,
          },
        }));
      },
      setProfile(profile) {
        setState((current) => ({
          ...current,
          profile: typeof profile === "function" ? profile(current.profile) : profile,
        }));
      },
  };

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

/** Returns the shared app data context for screens under AppDataProvider. */
export function useAppData() {
  const context = useContext(AppDataContext);
  if (!context) {
    throw new Error("useAppData must be used within AppDataProvider");
  }
  return context;
}
