import { copyFile } from "node:fs/promises";
import { join } from "node:path";
import { defineConfig } from "vite";
import { pageDetails } from "./src/data/pageDetails.js";

export default defineConfig({
  base: "./",
  esbuild: { jsx: "automatic" },
  server: { host: "127.0.0.1", port: 5501, strictPort: true },
  plugins: [
    {
      name: "preserve-bookmarks",
      // Static hosts can serve bookmarked page URLs directly from the build.
      async writeBundle({ dir }) {
        const pages = Object.keys(pageDetails).filter((name) => name !== "index.html");
        await Promise.all(pages.map((name) => copyFile(join(dir, "index.html"), join(dir, name))));
      },
    },
  ],
});
