// Inline a self-contained worker. Bundlers, prebundled dev dependencies and
// portable HTML downloads can all use the same package without URL rewrites.
import { build } from "esbuild";
import { writeFile } from "node:fs/promises";

const result = await build({
  entryPoints: ["src/render.worker.ts"],
  bundle: true, write: false, format: "iife", target: "es2022",
});
await writeFile("dist/worker-source.js",
  "export const workerSource = " + JSON.stringify(result.outputFiles[0].text) + ";\n");
