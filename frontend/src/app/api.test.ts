import { afterEach, describe, expect, it, vi } from "vitest";
import { Capacitor } from "@capacitor/core";

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: vi.fn(() => false) },
  CapacitorHttp: { request: vi.fn() },
}));
vi.mock("./auth", () => ({ getAuthUserEmail: () => "maya@example.com" }));

afterEach(() => {
  vi.mocked(Capacitor.isNativePlatform).mockReturnValue(false);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("API avatar URLs", () => {
  it("loads avatar references from the API origin for Pages bootstrap and profile updates", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.com/");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ profile: { avatarUrl: "/api/profile/7/avatar/version" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ avatarUrl: "/api/profile/7/avatar/new-version" }) });
    vi.stubGlobal("fetch", fetchMock);
    const { api } = await import("./api");
    expect((await api.bootstrap()).profile.avatarUrl).toBe("https://api.example.com/api/profile/7/avatar/version");
    expect((await api.updateProfileAvatar({ avatarUrl: "data:image/png;base64,aGVsbG8=" })).avatarUrl)
      .toBe("https://api.example.com/api/profile/7/avatar/new-version");
  });

  it("resolves native login avatars against the native API origin", async () => {
    vi.stubEnv("VITE_NATIVE_API_BASE_URL", "https://native-api.example.com");
    const { Capacitor, CapacitorHttp } = await import("@capacitor/core");
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
    vi.mocked(CapacitorHttp.request).mockResolvedValue({ status: 200, data: { avatarUrl: "/api/profile/7/avatar/version" }, headers: {}, url: "" });
    const { api } = await import("./api");
    expect((await api.login({ email: "maya@example.com", password: "password" })).avatarUrl)
      .toBe("https://native-api.example.com/api/profile/7/avatar/version");
  });

  it("preserves external avatar URLs and null avatars", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.com");
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ avatarUrl: "https://images.example.com/avatar.jpg" }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ avatarUrl: null }) }));
    const { api } = await import("./api");
    expect((await api.login({ email: "maya@example.com", password: "password" })).avatarUrl).toBe("https://images.example.com/avatar.jpg");
    expect((await api.updateProfileAvatar({ avatarUrl: null })).avatarUrl).toBeNull();
  });
});
