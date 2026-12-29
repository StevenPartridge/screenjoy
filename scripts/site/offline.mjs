// Build a portable single file from the same component and local artwork used in the picker.
import { build } from "esbuild";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const image = async file => "data:image/webp;base64," + (await readFile(file)).toString("base64");
const read = file => readFile(file, "utf8");
const inlineArtwork = {
  name: "poker-artwork",
  setup(api) {
    api.onLoad({ filter: /night-train-poker-0\.3\.0\/dist\/styles\.js$/ }, async ({ path }) => {
      let contents = await read(path);
      for (const filename of ["lounge.webp", "passengers.webp"]) {
        const data = await image(resolve(dirname(path), "../assets", filename));
        contents = contents.replace(`new URL("../assets/${filename}", import.meta.url).href`, JSON.stringify(data));
      }
      return { contents };
    });
    api.onLoad({ filter: /tavern\/styles\.js$/ }, async ({ path }) => {
      let contents = await read(path);
      const dir = resolve(dirname(path), "../../assets/tavern");
      for (const name of ["hearth.webp", "regulars.webp"]) {
        contents = contents.replace('new URL("../../assets/tavern/' + name + '", import.meta.url).href',
          JSON.stringify(await image(resolve(dir, name))));
      }
      for (const name of ["jersey-10", "jacquard-24", "ibm-plex-sans"]) {
        const encoded = (await readFile(resolve(dir, name + ".woff2"))).toString("base64");
        contents = contents.replace('new URL("../../assets/tavern/' + name + '.woff2", import.meta.url).href',
          JSON.stringify("data:font/woff2;base64," + encoded));
      }
      return { contents };
    });
  },
};

export async function offlinePoker(root, output, versions) {
  const folder = resolve(output, "downloads");
  await mkdir(folder, { recursive:true });
  const tavern = versions.find(v => v.tag === "tavern-poker");
  const archives = ["0.5.0", "0.5.1"].map(version => ({ ...tavern, version }));
  for (const { version, tag, title } of [...versions, ...archives]) {
    const train = tag === "night-train-poker";
    const archived = !train && version !== tavern.version;
    const tavernRoot = resolve(root, archived ? "node_modules/archive-night-train-poker-" + version : "packages/night-train-poker");
    const assets = train ? resolve(root, "public/fonts") : resolve(tavernRoot, "assets/tavern");
    const fonts = train ? ["dm-sans"] : ["jersey-10", "jacquard-24", "ibm-plex-sans"];
    const trainRoot = resolve(root, "node_modules/archive-night-train-poker-0.3.0");
    let credits = await read(resolve(trainRoot, "LICENSE"));
    let styles = "";
    if (train) {
      const encoded = (await readFile(resolve(assets, "dm-sans.woff2"))).toString("base64");
      styles = '@font-face{font-family:"DM Sans";src:url(data:font/woff2;base64,' + encoded + ') format("woff2");font-weight:100 1000;}';
    }
    for (const name of fonts) {
      credits += "\n" + await read(resolve(assets, name+(train?"-license.txt":"-LICENSE.txt")));
    }
    const result = await build({
      entryPoints: [train ? resolve(trainRoot, "dist/index.js") : archived ?
        resolve(tavernRoot, "dist/tavern/index.js") : resolve(root, "app/tavern/main.ts")],
      alias: archived ? { "@screenjoy/runtime": resolve(root, "node_modules/archive-runtime-" + version + "/dist/index.js") } : {},
      bundle:true, format:"iife", target:"es2022", minify:true, write:false, plugins:[inlineArtwork],
    });
    const js = result.outputFiles[0].text.replaceAll("</script>", "<\\/script>");
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · ${version}</title>
      <style>${styles}html,body{margin:0;background:#14130e;overflow:hidden}body{display:grid;place-items:center}
      ${tag}{display:block;width:100%;height:100dvh;max-width:220dvh}</style></head>
      <body><${tag} seed="1944"></${tag}><script>${js}</script><!--${credits.replaceAll("--","—")}--></body></html>`;
    await writeFile(resolve(folder, "poker-"+version+".html"), html);
    // Preserve direct download links to the gallery-only Tavern.
    if (version === "0.5.0") await writeFile(resolve(folder, "poker-0.4.0.html"), html);
  }
}
