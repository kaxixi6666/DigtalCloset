import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page, baseURL }) => {
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL || url.pathname.startsWith("/api/")) return route.abort();
    return route.continue();
  });
});

test("a fresh visit to a private page opens sign-in", async ({ page }) => {
  await page.goto("/closet");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCount(0);
});

test("sign in, refresh the profile, then open the closet on demand", async ({ page, baseURL }) => {
  const profile = {
    id: 1, email: "demo@example.invalid", username: "Demo User",
    avatarUrl: null, totalItems: 0, listings: 0, favorites: 0,
  };
  const token = randomUUID();
  let closetRequests = 0;
  await page.route(baseURL + "/api/**", route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/api/auth/login" && request.method() === "POST") {
      return route.fulfill({ json: { ...profile, token } });
    }
    if (request.headers().authorization !== `Bearer ${token}`) return route.fulfill({ status: 401 });
    if (path === "/api/data/summary") {
      return route.fulfill({ json: {
        profile, settings: { language: "en" }, items: [], outfits: [], messages: [], marketplaceItems: [],
      } });
    }
    if (path === "/api/data/outfits") return route.fulfill({ json: [] });
    if (path === "/api/data/closet") {
      closetRequests++;
      return route.fulfill({ json: { items: [], hasMore: false } });
    }
    return route.abort();
  });

  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill(profile.email);
  await page.getByLabel("Password", { exact: true }).fill(randomUUID());
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByText(profile.username)).toBeVisible();
  await page.reload();
  await expect(page.getByText(profile.username)).toBeVisible();
  expect(closetRequests).toBe(0);
  await page.getByRole("link", { name: "Closet", exact: true }).click();
  await expect(page.getByRole("heading", { name: "My Closet" })).toBeVisible();
  await expect(page.getByText("No items match this filter.")).toBeVisible();
  const emptyCard = page.locator("section").filter({ hasText: "Total items" });
  await expect(emptyCard.getByText("0", { exact: true })).toHaveCount(5);
  expect(closetRequests).toBe(1);
});

for (const [language, label, currency] of [
  ["en", "Total items", "USD"],
  ["ja", "総アイテム数", "JPY"],
  ["zh", "总单品数", "RMB"],
]) {
  test(`closet totals include all seasons and support currency selection in ${language}`, async ({ page, baseURL }) => {
    const email = "demo@example.invalid";
    await page.addInitScript(({ language, email, token }) => {
      localStorage.setItem("closet-plus-language", language);
      localStorage.setItem("closet-plus-auth-token", token);
      localStorage.setItem("closet-plus-auth-email", email);
    }, { language, email, token: randomUUID() });
    const items = [
      { id: 1, name: "Coat", category: "Outerwear", season: "Winter/Fall/Autumn", price: 1100, currency: "JPY", image: "" },
      { id: 2, name: "Shirt", category: "Tops", season: "Spring/Summer", price: 10, currency: "USD", image: "" },
    ];
    await page.route(baseURL + "/api/**", route => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/api/data/summary") return route.fulfill({ json: {
        profile: { id: 1, email, username: "Demo", totalItems: items.length, favorites: 0, listings: 0 },
        settings: { language }, items: [], outfits: [], messages: [], marketplaceItems: [],
      } });
      if (path === "/api/data/outfits") return route.fulfill({ json: [] });
      if (path === "/api/data/closet") return route.fulfill({ json: { items, hasMore: false } });
      return route.abort();
    });
    await page.goto("/closet");
    const card = page.locator("section").filter({ hasText: label });
    const picker = card.getByRole("combobox");
    await expect(card.getByText("2", { exact: true })).toBeVisible();
    await expect(card.getByText("1", { exact: true })).toHaveCount(4);
    await expect(picker).toHaveValue(currency);
    await expect(picker.locator("option")).toHaveText(["JPY", "USD", "CNY"]);
    if (language === "en") {
      await page.getByRole("button", { name: "Summer", exact: true }).click();
      await expect(page.getByText("Outerwear", { exact: true })).toHaveCount(1);
      await expect(card.getByRole("button", { name: "Summer 1" })).toHaveAttribute("aria-pressed", "true");
      for (const season of ["Spring", "Summer", "Autumn", "Winter"]) {
        await card.getByRole("button", { name: `${season} 1` }).click();
        const coatVisible = season === "Autumn" || season === "Winter";
        await expect(page.getByText("Outerwear", { exact: true })).toHaveCount(coatVisible ? 2 : 1);
        await expect(page.getByText("Tops", { exact: true })).toHaveCount(coatVisible ? 1 : 2);
        await expect(card.getByText("2", { exact: true })).toBeVisible();
      }
      await card.getByRole("button", { name: "Total items 2" }).click();
      await expect(page.getByText("Tops", { exact: true })).toHaveCount(2);
      await expect(page.getByText("Outerwear", { exact: true })).toHaveCount(2);
    }
    for (const [value, amount] of [["USD", "$20"], ["JPY", "¥2,200"], ["RMB", "CN¥142"]]) {
      await picker.selectOption(value);
      await expect(card.getByText(amount, { exact: true })).toBeVisible();
    }
  });
}
