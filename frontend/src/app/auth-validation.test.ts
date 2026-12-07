import { describe, expect, it } from "vitest";
import { isValidEmail, normalizeJapaneseMobile } from "./auth-validation";

describe("authentication targets", () => {
  it.each(["07023254683", "080-1234-5678", "090 1234 5678", "+81 90-1234-5678", "0081-90-1234-5678"])("accepts Japanese mobile %s", (phone) => {
    expect(normalizeJapaneseMobile(phone)).not.toBeNull();
  });
  it.each(["0702325468", "070232546834", "0312345678", "+8613812345678", "abc07023254683", "070/2325/4683"])("rejects invalid mobile %s", (phone) => {
    expect(normalizeJapaneseMobile(phone)).toBeNull();
  });
  it.each(["user@example.com", " user.name+tag@example.co.jp "])("accepts email %s", (email) => {
    expect(isValidEmail(email)).toBe(true);
  });
  it.each(["user", "user@", "user@example", "a b@example.com"])("rejects email %s", (email) => {
    expect(isValidEmail(email)).toBe(false);
  });
});
