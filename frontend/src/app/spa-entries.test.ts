import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createSpaEntries, entryRoutes } from "../../scripts/create-spa-entries.mjs";

describe("GitHub Pages entry documents", () => {
  it("publishes login, profile and other routes with the same built app assets", () => {
    const directory = mkdtempSync(join(tmpdir(), "closet-pages-"));
    const html = '<div id="root"></div><script src="/DigtalCloset/assets/app.js"></script>';
    try {
      writeFileSync(join(directory, "index.html"), html);
      createSpaEntries(directory);
      for (const route of entryRoutes) {
        expect(readFileSync(join(directory, route, "index.html"), "utf8")).toBe(html);
      }
      expect(readFileSync(join(directory, "404.html"), "utf8")).toBe(html);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
