/** Match practical Japanese mobile numbers, with optional +81/0081 and separators. */
export function normalizeJapaneseMobile(value: string): string | null {
  const compact = value.trim().replace(/[\s()-]/g, "");
  if (!/^(?:0[789]0\d{8}|(?:\+81|0081)[789]0\d{8})$/.test(compact)) return null;
  if (["070", "080", "090"].some((prefix) => compact.startsWith(prefix))) return `+81${compact.slice(1)}`;
  return compact.startsWith("0081") ? `+81${compact.slice(4)}` : compact;
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
