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
  expect(closetRequests).toBe(1);
});
