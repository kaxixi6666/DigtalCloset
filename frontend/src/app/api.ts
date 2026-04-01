import { Capacitor } from "@capacitor/core";
import { getAuthUserEmail } from "./auth";
import type {
  BootstrapResponse,
  ChatMessage,
  ClosetItem,
  MarketplaceItem,
  MarketplaceListingDetail,
  MarketplaceMessage,
  Outfit,
  SupportedLanguage,
} from "./types";

function normalizeBaseUrl(url: string | undefined) {
  return url?.trim().replace(/\/+$/, "") ?? "";
}

const browserApiBaseUrl = normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL);
const nativeApiBaseUrl = normalizeBaseUrl(import.meta.env.VITE_NATIVE_API_BASE_URL) || browserApiBaseUrl;
const activeApiBaseUrl = Capacitor.isNativePlatform() ? nativeApiBaseUrl : browserApiBaseUrl;

function buildUrl(path: string) {
  return activeApiBaseUrl ? `${activeApiBaseUrl}${path}` : path;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const userEmail = getAuthUserEmail();
  const response = await fetch(buildUrl(path), {
    headers: {
      "Content-Type": "application/json",
      ...(userEmail ? { "X-Closet-User-Email": userEmail } : {}),
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export const api = {
  bootstrap: () => request<BootstrapResponse>("/api/bootstrap"),
  getItem: (itemId: string) => request<ClosetItem>(`/api/items/${itemId}`),
  createItem: (payload: {
    name: string;
    category: string;
    color: string;
    season: string;
    purchase_date: string;
    price: number;
    currency: string;
    image?: string | null;
  }) =>
    request<ClosetItem>("/api/items", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteItem: (itemId: string) =>
    request<{ ok: boolean }>(`/api/items/${itemId}`, {
      method: "DELETE",
    }),
  markItemWorn: (itemId: string) =>
    request<ClosetItem>(`/api/items/${itemId}/wear`, {
      method: "POST",
    }),
  rateItem: (itemId: string, payload: { score: number }) =>
    request<ClosetItem>(`/api/items/${itemId}/score`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  sellItem: (itemId: string, payload: { price: number; currency: string }) =>
    request<MarketplaceItem>(`/api/items/${itemId}/sell`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  toggleMarketplaceFavorite: (listingId: string) =>
    request<MarketplaceItem>(`/api/marketplace/${listingId}/favorite`, {
      method: "POST",
    }),
  getMarketplaceListing: (listingId: string) => request<MarketplaceListingDetail>(`/api/marketplace/${listingId}`),
  getMarketplaceMessages: (listingId: string) => request<MarketplaceMessage[]>(`/api/marketplace/${listingId}/messages`),
  createMarketplaceMessage: (listingId: string, payload: { text: string }) =>
    request<MarketplaceMessage>(`/api/marketplace/${listingId}/messages`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createOutfit: (payload: { name: string; item_ids: string[] }) =>
    request<Outfit>("/api/outfits", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteOutfit: (outfitId: string) =>
    request<{ ok: boolean }>(`/api/outfits/${outfitId}`, {
      method: "DELETE",
    }),
  sendMessage: (payload: { text: string; sender: "me" | "them" }) =>
    request<ChatMessage>("/api/chat/messages", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateLanguage: (language: SupportedLanguage) =>
    request<{ language: SupportedLanguage }>("/api/settings/language", {
      method: "PUT",
      body: JSON.stringify({ language }),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ username: string; email: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  register: (payload: { username: string; email: string; password: string }) =>
    request<{ username: string; email: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
