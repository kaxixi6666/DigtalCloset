import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Pages serves these real documents with HTTP 200; React still owns navigation.
export const entryRoutes = ["login", "register", "profile", "closet", "outfit", "marketplace", "favorites", "premium", "chat", "settings", "add-item", "profile/edit"];

export function createSpaEntries(outputDirectory) {
  const index = resolve(outputDirectory, "index.html");
  for (const route of entryRoutes) {
    const directory = resolve(outputDirectory, route);
    mkdirSync(directory, { recursive: true });
    copyFileSync(index, resolve(directory, "index.html"));
  }
  // Dynamic detail URLs can also render the app on Pages' fallback document.
  copyFileSync(index, resolve(outputDirectory, "404.html"));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createSpaEntries(resolve(fileURLToPath(new URL("../dist/", import.meta.url))));
}
