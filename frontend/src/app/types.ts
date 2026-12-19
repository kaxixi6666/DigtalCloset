export type SupportedLanguage = "en" | "zh" | "ja" /* | "th" */;

export interface ClosetItem {
  id: string;
  name: string;
  category: string;
  color: string;
  brand?: string | null;
  image: string;
  price: number;
  currency: string;
  isFavorite: boolean;
  season: string;
  purchaseDate: string;
  wearCount: number;
  score: number | null;
}

export interface MarketplaceItem {
  id: string;
  itemId?: string | null;
  ownerUserId?: number | null;
  name: string;
  category: string;
  color: string;
  brand?: string | null;
  image: string;
  price: number;
  currency: string;
  seller: string;
  condition: string;
  distance: string;
  season: string;
  isFavorite: boolean;
  isNearby: boolean;
}

export interface MarketplaceListingDetail extends MarketplaceItem {
  purchaseDate: string;
  wearCount: number;
}

export interface MarketplaceMessage {
  id: string;
  listingId: string;
  authorUserId: number;
  authorName: string;
  text: string;
  createdAt: string;
}

export interface Outfit {
  id: string;
  name: string;
  itemIds: string[];
  createdDate: string;
}

export interface ChatMessage {
  id: string;
  text: string;
  sender: "me" | "them";
  picks?: Pick<ClosetItem, "id" | "name" | "image">[];
  createdAt: string;
}

export interface Profile {
  id: number;
  username: string;
  email: string;
  avatarUrl?: string | null;
  gender?: string | null;
  birthday?: string | null;
  address?: string | null;
  totalItems: number;
  listings: number;
  favorites: number;
}

export interface SettingsData {
  language: SupportedLanguage;
}

export interface MembershipInfo {
  plan: string;
  isPremium: boolean;
  status: string;
  startedAt: string | null;
  expiresAt: string | null;
  itemLimit: number;
  photoLimitPerItem: number;
}

export interface BootstrapResponse {
  items: ClosetItem[];
  marketplaceItems: MarketplaceItem[];
  outfits: Outfit[];
  messages: ChatMessage[];
  profile: Profile;
  settings: SettingsData;
  membership?: MembershipInfo;
}
