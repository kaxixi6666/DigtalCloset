import { afterEach, describe, expect, it, vi } from "vitest";
import { dataUrlToCompressedImage } from "./item-image";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("avatar compression", () => {
  it("reduces a large photo to 512 pixels while preserving its aspect ratio", async () => {
    vi.stubGlobal("Image", class {
      width = 4000;
      height = 2000;
      onload: (() => void) | null = null;
      set src(_value: string) { queueMicrotask(() => this.onload?.()); }
    });
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/jpeg;base64,compressed");
    const result = await dataUrlToCompressedImage("data:image/png;base64,original", 512);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 512, 256);
    expect(result).toBe("data:image/jpeg;base64,compressed");
  });
});
