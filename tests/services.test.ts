import { beforeEach, describe, it, expect, vi } from "vitest";
const memory = vi.hoisted(() => new Map<string, string>());
vi.mock("@capacitor/preferences", () => ({
  Preferences: {
    get: vi.fn(async ({ key }: { key: string }) => ({
      value: memory.get(key) ?? null,
    })),
    set: vi.fn(async ({ key, value }: { key: string; value: string }) => {
      memory.set(key, value);
    }),
  },
}));
vi.mock("@capacitor/local-notifications", () => ({ LocalNotifications: {} }));
import { readData, saveData } from "../src/storage";
import { recognize } from "../src/platform";
describe("local persistence and privacy boundary", () => {
  beforeEach(() => {
    memory.clear();
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("fetch", vi.fn());
  });
  it("keeps demo and personal stores separate and survives reread", async () => {
    const demo = await readData("demo");
    const real = await readData("personal");
    await saveData("demo", demo, 0);
    await saveData(
      "personal",
      { ...real, profile: { ...real.profile, weight: 70 } },
      0,
    );
    expect((await readData("personal")).profile.weight).toBe(70);
    expect((await readData("demo")).profile.weight).toBe(60);
  });
  it("rejects stale tab writes", async () => {
    const d = await readData("personal");
    await saveData("personal", d, 0);
    await expect(saveData("personal", d, 0)).rejects.toThrow("另一窗口");
  });
  it("does not overwrite corrupted stored data", async () => {
    memory.set("yueji-v1-personal", "broken-json");
    await expect(readData("personal")).rejects.toThrow();
    expect(memory.get("yueji-v1-personal")).toBe("broken-json");
  });
  it("blocks insecure endpoints before any network call", async () => {
    await expect(
      recognize(
        "data:image/jpeg;base64,AA",
        { endpoint: "http://example.com", model: "vision", key: "test-only" },
        new AbortController().signal,
      ),
    ).rejects.toThrow("HTTPS");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("uses only user-supplied endpoint and rejects malformed results", async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [] }),
    } as Response);
    await expect(
      recognize(
        "data:image/jpeg;base64,AA",
        {
          endpoint: "https://example.com/v1/chat/completions",
          model: "vision",
          key: "test-only",
        },
        new AbortController().signal,
      ),
    ).rejects.toThrow("未返回");
    expect(vi.mocked(fetch).mock.calls[0][1]?.redirect).toBe("error");
  });
  it("preserves useful service error status without leaking response body", async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 401 } as Response);
    await expect(
      recognize(
        "data:image/jpeg;base64,AA",
        {
          endpoint: "https://example.com/v1/chat/completions",
          model: "vision",
          key: "test-only",
        },
        new AbortController().signal,
      ),
    ).rejects.toThrow("401");
  });
});
