import { currentRelease } from "./app/release-players.mjs";
import catalog from "./app/release-catalog.json" with { type: "json" };
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const currentSlugs = catalog[currentRelease].filter(slug => slug !== "night-train-poker");
export default defineConfig({
  root: fileURLToPath(new URL("./site", import.meta.url)),
  publicDir: fileURLToPath(new URL("./public", import.meta.url)),
  // Build 0.4.0 from the source being packed. The original Train edition
  // stays pinned to its first published package and matching runtime.
  plugins: [
    react(),
    {
      name: "screenjoy-archive-runtime",
      enforce: "pre",
      resolveId(id, importer) {
        if (id === "@screenjoy/runtime" && importer?.includes("/node_modules/archive-")) {
          return this.resolve("archive-runtime-0.3.0", importer, { skipSelf: true });
        }
      },
      generateBundle() {
        if (this.environment.config.build.ssr) return;
        const modules = [...this.getModuleIds()];
        for (const slug of [...currentSlugs, "runtime"]) {
          const player = "/packages/" + slug + "/dist/";
          if (!modules.some(id => id.includes(player))) this.error("Missing release dependency " + player);
        }
        for (const slug of ["night-train-poker", "runtime"]) {
          const archive = "/node_modules/archive-" + slug + "-0.3.0/dist/";
          if (!modules.some(id => id.includes(archive))) this.error("Missing pinned Train dependency " + archive);
        }
        for (const id of modules) {
          if (!id.includes("/node_modules/archive-")) continue;
          if (this.getModuleInfo(id)?.importedIds.some(dep => dep.includes("/packages/runtime/"))) {
            this.error("Numbered player imported the workspace runtime from " + id);
          }
        }
      },
    },
  ],
  envPrefix: "SCREENJOY_PUBLIC_",
  build: {
    outDir: "../dist/site",
    emptyOutDir: true,
    sourcemap: false,
  },
  server: { watch: { ignored: ["**/outputs/**", "**/.scratch/**"] } },
});
