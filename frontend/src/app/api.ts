import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { clearAuthSession, getAuthToken } from "./auth";
import { dataUrlToCompressedImage } from "./components/items/item-image";
import type {
  BootstrapResponse,
  ChatMessage,
  ClosetItem,
  MarketplaceItem,
  MarketplaceListingDetail,
  MarketplaceMessage,
  Outfit,
  Profile,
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

export function resolveApiUrl(path: string) {
  return buildUrl(path);
}

function resolveAvatarUrls<T>(data: T): T {
  // Avatar endpoints live on the API origin, including on Pages and native apps.
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.avatarUrl === "string" && record.avatarUrl.startsWith("/api/profile/")) {
      record.avatarUrl = buildUrl(record.avatarUrl);
    }
    if (record.profile && typeof record.profile === "object") {
      resolveAvatarUrls(record.profile);
    }
  }
  return data;
}

function formatErrorData(data: unknown): string {
  // HTML responses usually mean the frontend dev server handled an API URL.
  if (typeof data === "string") {
    if (data.trim().startsWith("<!DOCTYPE html") || data.trim().startsWith("<html")) {
      return "API request returned the frontend HTML. Check the API base URL or proxy configuration.";
    }
    // Browser fetch hands over raw text, so unwrap the API's {"detail": ...} body.
    try {
      const parsed: unknown = JSON.parse(data);
      if (parsed && typeof parsed === "object" && "detail" in parsed) return formatErrorData(parsed);
    } catch {
      // Plain text errors are shown as they are.
    }
    return data;
  }

  if (data && typeof data === "object" && "detail" in data) {
    const detail = (data as { detail?: unknown }).detail;
    return typeof detail === "string" ? detail : JSON.stringify(detail);
  }

  return data ? JSON.stringify(data) : "";
}

/** Sends an expired session back to sign-in instead of leaving the app stuck on a retry screen. */
function endExpiredSession(status: number, path: string, token: string | null) {
  // A late response from an old session must not sign out a newer one.
  if (status !== 401 || !token || path.startsWith("/api/auth/") || getAuthToken() !== token) return;
  clearAuthSession();
  const base = import.meta.env.BASE_URL;
  window.location.assign(`${base.startsWith(".") ? "/" : base}login`);
}

async function request<T>(path: string, init?: Omit<RequestInit, "headers">): Promise<T> {
  const token = getAuthToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const url = buildUrl(path);

  if (Capacitor.isNativePlatform()) {
    if (!nativeApiBaseUrl) {
      throw new Error("Native API base URL is not configured. Set VITE_NATIVE_API_BASE_URL before syncing Android.");
    }

    // CapacitorHttp accepts structured data, while browser fetch receives a JSON string body.
    const nativeBody =
      typeof init?.body === "string" && init.body.length > 0
        ? JSON.parse(init.body)
        : init?.body ?? undefined;
    const nativeResponse = await CapacitorHttp.request({
      url,
      method: init?.method ?? "GET",
      headers,
      data: nativeBody,
    });

    if (nativeResponse.status < 200 || nativeResponse.status >= 300) {
      endExpiredSession(nativeResponse.status, path, token);
      const message = formatErrorData(nativeResponse.data);
      throw new Error(message || `${init?.method ?? "GET"} ${url} failed: ${nativeResponse.status}`);
    }

    return resolveAvatarUrls(nativeResponse.data as T);
  }

  const response = await fetch(url, {
    headers,
    ...init,
  });

  if (!response.ok) {
    endExpiredSession(response.status, path, token);
    const message = await response.text();
    throw new Error(formatErrorData(message) || `${init?.method ?? "GET"} ${url} failed: ${response.status}`);
  }

  return resolveAvatarUrls(await response.json() as T);
}

async function imageThumbnail(image: string | null | undefined): Promise<string | undefined> {
  if (!image?.startsWith("data:")) return undefined;
  try {
    const thumbnail = await Promise.race([
      dataUrlToCompressedImage(image, 320),
      new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 1500)),
    ]);
    return thumbnail && thumbnail.length < image.length && thumbnail.length < 400_000 ? thumbnail : undefined;
  } catch {
    return undefined;
  }
}

/** API client methods for the backend routes used by the app. */
export const api = {
  logout: () => request<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
  bootstrap: () => request<BootstrapResponse>("/api/bootstrap"),
  summary: () => request<BootstrapResponse>("/api/data/summary", { cache: "no-store" }),
  closetPage: (offset: number, limit = 30) => request<{ items: ClosetItem[]; hasMore: boolean }>(`/api/data/closet?offset=${offset}&limit=${limit}`, { cache: "no-store" }),
  marketplacePage: (offset: number, limit = 30) => request<{ items: MarketplaceItem[]; hasMore: boolean }>(`/api/data/marketplace?offset=${offset}&limit=${limit}`, { cache: "no-store" }),
  outfits: () => request<Outfit[]>("/api/data/outfits", { cache: "no-store" }),
  messages: () => request<ChatMessage[]>("/api/data/messages", { cache: "no-store" }),
  getItem: (itemId: string) => request<ClosetItem>(`/api/items/${itemId}`),
  createItem: async (payload: {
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
      body: JSON.stringify({ ...payload, thumbnail: await imageThumbnail(payload.image) }),
    }),
  updateItem: async (
    itemId: string,
    payload: {
      name: string;
      category: string;
      color: string;
      season: string;
      purchase_date: string;
      price: number;
      currency: string;
      image?: string | null;
      wear_count?: number;
    },
  ) =>
    request<ClosetItem>(`/api/items/${itemId}`, {
      method: "PUT",
      body: JSON.stringify({ ...payload, thumbnail: await imageThumbnail(payload.image) }),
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
  askStylist: (text: string, language: SupportedLanguage) =>
    request<{ messages: ChatMessage[] }>("/api/chat/stylist", {
      method: "POST",
      body: JSON.stringify({ text, language }),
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
  updateProfileAvatar: async (payload: { avatarUrl: string | null }) =>
    request<Pick<Profile, "id" | "username" | "email" | "avatarUrl" | "gender" | "birthday" | "address">>("/api/profile/avatar", {
      method: "PUT",
      body: JSON.stringify({ ...payload, thumbnail: await imageThumbnail(payload.avatarUrl) }),
    }),
  updateProfile: (payload: { username?: string; gender?: string; birthday?: string; address?: string }) =>
    request<Pick<Profile, "id" | "username" | "email" | "avatarUrl" | "gender" | "birthday" | "address">>("/api/profile", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ id: number; username: string; email: string; avatarUrl?: string | null; token: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  sendLoginCode: (payload: { type: "email" | "phone"; email?: string; phone?: string }) =>
    request<{ ok: boolean; expiresIn: number; delivery?: "smtp" | "log" | "mock"; mockCode?: string }>("/api/auth/send-login-code", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  loginWithCode: (payload: { type: "email" | "phone"; email?: string; phone?: string; code: string }) =>
    request<{ id: number; username: string; email: string; avatarUrl?: string | null; token: string }>("/api/auth/login-with-code", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  sendRegisterCode: (payload: { type: "email" | "phone"; email?: string; phone?: string }) =>
    request<{ ok: boolean; expiresIn: number; delivery?: "smtp" | "log" | "mock"; mockCode?: string }>("/api/auth/send-register-code", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  register: (payload: { username: string; email: string; password: string }) =>
    request<{ id: number; username: string; email: string; avatarUrl?: string | null }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  registerWithCode: (payload: { type: "email" | "phone"; email?: string; phone?: string; code: string; password: string }) =>
    request<{ id: number; username: string; email: string; avatarUrl?: string | null }>("/api/auth/register-with-code", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getMembershipInfo: () => request<{ plan: string; isPremium: boolean; status: string; startedAt: string | null; expiresAt: string | null; itemLimit: number; photoLimitPerItem: number }>("/api/membership/me"),
  upgradeMembership: (plan: "quarterly" | "yearly") => request<{ message: string; startedAt: string; expiresAt: string }>("/api/membership/dev/upgrade", {
    method: "POST",
    body: JSON.stringify({ plan }),
  }),
  resetMembership: () => request<{ message: string }>("/api/membership/dev/reset", {
    method: "POST",
  }),
};
