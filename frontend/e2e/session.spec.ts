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

test("sign in, refresh the profile, then open the closet and stylist on demand", async ({ page, baseURL, isMobile }) => {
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
    if (path === "/api/data/messages") return route.fulfill({ json: [] });
    if (path === "/api/chat/stylist") {
      expect(request.postDataJSON()).toEqual({ text: "What should I wear today?", language: "en" });
      return route.fulfill({ json: { messages: [
        { id: "1", text: "What should I wear today?", sender: "me" },
        { id: "2", text: "Add a warm sweater.", sender: "them" },
      ] } });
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
  const entry = isMobile ? page.getByRole("button", { name: "AI Stylist" }) : page.getByRole("link", { name: "Chat" });
  await entry.click();
  await expect(page).toHaveURL(/\/chat$/);
  await page.getByText("What should I wear today?").click();
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Add a warm sweater.")).toBeVisible();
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

test("closet layout adapts without losing filters, scroll position or native-style mobile navigation", async ({ page, baseURL, isMobile }) => {
  const email = "layout@example.invalid";
  await page.addInitScript(({ email, token }) => {
    localStorage.setItem("closet-plus-language", "en");
    localStorage.setItem("closet-plus-auth-token", token);
    localStorage.setItem("closet-plus-auth-email", email);
  }, { email, token: randomUUID() });
  const items = Array.from({ length: 36 }, (_, i) => ({
    id: String(i + 1), name: `Shirt ${i + 1}`, category: "Tops", season: i ? "Spring" : "Winter",
    price: 10, currency: "USD", color: "Blue", purchaseDate: "2026-01-01", wearCount: 0, image: "",
    condition: "Good", isFavorite: true, distance: "2 km",
  }));
  await page.route(baseURL + "/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/data/summary") return route.fulfill({ json: {
      profile: { id: 1, email, username: "Demo", totalItems: items.length, favorites: 0, listings: 0 },
      settings: { language: "en" }, items: [], outfits: [], messages: [], marketplaceItems: [],
    } });
    if (path === "/api/data/outfits") return route.fulfill({ json: [] });
    if (path === "/api/data/closet" || path === "/api/data/marketplace") {
      return route.fulfill({ json: { items, hasMore: false } });
    }
    return route.abort();
  });

  await page.goto("/closet");
  const main = page.getByRole("main");
  const nav = page.getByRole("navigation");
  const add = page.getByRole("button", { name: "Add Item", exact: true });
  const grid = main.locator(".catalog-grid");
  await expect(grid.locator("img")).toHaveCount(36);
  const columns = () => grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  if (isMobile) {
    expect(await columns()).toBe(2);
    await expect(nav.getByRole("link")).toHaveCount(5);
    await add.click();
    await expect(page).toHaveURL(/\/add-item$/);
    await expect(nav).toBeHidden();
    await expect(page.getByRole("heading", { name: "Add Item" })).toBeVisible();
    await page.goBack();
  } else {
    for (const [width, count] of [[768, 3], [1024, 4], [1536, 6], [1280, 5]]) {
      await page.setViewportSize({ width, height: 800 });
      await expect.poll(columns).toBe(count);
      await expect(nav.getByRole("link")).toHaveCount(width >= 1024 ? 7 : 5);
      expect(await main.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    await page.getByRole("button", { name: "Spring", exact: true }).click();
    await main.evaluate(el => { el.scrollTop = 460; });
    await add.click();
    const drawer = page.getByRole("dialog", { name: "Add Item" });
    await expect(drawer).toBeVisible();
    // Visibility can precede Radix focus transfer and keyboard layer registration.
    await expect(drawer.getByRole("button", { name: "Cancel", exact: true }).first()).toBeFocused();
    await drawer.evaluate(panel => Promise.all(panel.getAnimations().map(animation => animation.finished)).then(() => undefined));
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(grid.locator("img")).toHaveCount(35);
    expect(await main.evaluate(el => el.scrollTop)).toBe(460);
    await add.click();
    await expect(drawer).toBeVisible();
    await page.goBack();
    await expect(drawer).toHaveCount(0);
  }
  await grid.locator("img").first().click();
  const detail = page.locator(".detail-layout");
  await expect(detail).toBeVisible();
  expect(await detail.evaluate(el => getComputedStyle(el).display)).toBe(isMobile ? "block" : "grid");
  expect(await main.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  if (isMobile) {
    await page.goBack();
    await expect(grid.locator("img")).toHaveCount(36);
  } else {
    await nav.getByRole("link", { name: "Shop", exact: true }).click();
    await expect(page).toHaveURL(/\/marketplace$/);
    await expect(grid.locator("img")).toHaveCount(36);
    expect(await columns()).toBe(5);
  }

  await nav.getByRole("link", { name: "Favorites", exact: true }).click();
  await expect(page).toHaveURL(/\/favorites$/);
  await expect(grid.locator("img")).toHaveCount(36);
  const sizes = isMobile ? [[390, 2]] : [[768, 3], [1024, 4], [1280, 5], [1536, 6]];
  for (const [width, count] of sizes) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(columns).toBe(count);
    const cards = await grid.locator("img").evaluateAll(images => images.map(image => ({
      height: image.getBoundingClientRect().height,
      priceTop: image.nextElementSibling!.getBoundingClientRect().top,
    })));
    // Fractional column widths can differ by a subpixel.
    for (const [index, card] of cards.entries()) {
      expect(Math.abs(card.height - cards[0].height)).toBeLessThan(1);
      expect(Math.abs(card.priceTop - cards[index - index % count].priceTop)).toBeLessThan(1);
    }
  }
});
