import type { SupportedLanguage } from "./types";

export const currencyOptions = ["JPY", "RMB", "USD", "EUR", "THB"] as const;
export type CurrencyCode = (typeof currencyOptions)[number];

export const currencySymbols: Record<CurrencyCode, string> = {
  JPY: "¥",
  RMB: "CN¥",
  USD: "$",
  EUR: "€",
  THB: "฿",
};

const usdExchangeRate: Record<CurrencyCode, number> = {
  JPY: 110,
  RMB: 7.1,
  USD: 1,
  EUR: 0.92,
  THB: 36,
};

/** Returns the default display currency for the selected language. */
export function getPreferredCurrency(language: SupportedLanguage): CurrencyCode {
  if (language === "zh") return "RMB";
  if (language === "ja") return "JPY";
  // if (language === "th") return "THB";
  return "USD";
}

/** Converts a value between supported currencies using the app's static USD rates. */
export function convertCurrency(value: number, from: string, to: CurrencyCode) {
  const sourceCurrency = currencyOptions.includes(from as CurrencyCode) ? (from as CurrencyCode) : "USD";
  const usdValue = value / usdExchangeRate[sourceCurrency];
  return usdValue * usdExchangeRate[to];
}

/** Formats a rounded currency value with its display symbol. */
export function formatCurrency(currency: CurrencyCode, value: number) {
  return `${currencySymbols[currency]}${Math.round(value).toLocaleString()}`;
}

/** Converts and formats a price for the selected language's preferred currency. */
export function formatPriceByLanguage(value: number, from: string, language: SupportedLanguage) {
  const preferredCurrency = getPreferredCurrency(language);
  const converted = convertCurrency(value, from, preferredCurrency);
  return formatCurrency(preferredCurrency, converted);
}
