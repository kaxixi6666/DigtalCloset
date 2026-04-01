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

export function getPreferredCurrency(language: SupportedLanguage): CurrencyCode {
  if (language === "zh") return "RMB";
  if (language === "ja") return "JPY";
  if (language === "th") return "THB";
  return "USD";
}

export function convertCurrency(value: number, from: string, to: CurrencyCode) {
  const sourceCurrency = currencyOptions.includes(from as CurrencyCode) ? (from as CurrencyCode) : "USD";
  const usdValue = value / usdExchangeRate[sourceCurrency];
  return usdValue * usdExchangeRate[to];
}

export function formatCurrency(currency: CurrencyCode, value: number) {
  return `${currencySymbols[currency]}${Math.round(value).toLocaleString()}`;
}

export function formatPriceByLanguage(value: number, from: string, language: SupportedLanguage) {
  const preferredCurrency = getPreferredCurrency(language);
  const converted = convertCurrency(value, from, preferredCurrency);
  return formatCurrency(preferredCurrency, converted);
}
