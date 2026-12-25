import { build } from "esbuild";
import { readFile, writeFile, mkdir, readdir, copyFile } from "node:fs/promises";
import { resolve, basename, dirname } from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const modules = {
  "atlas-quest": "AtlasQuestElement", "brick-maze":"BrickMazeElement", "code-rain":"CodeRainElement",
  "downhill-ski":"DownhillSkiElement", fishtank:"FishTankElement", "fractal-generator":"FractalGeneratorElement",
  "game-of-life":"GameOfLifeElement", pipes:"PipesSaverElement", "pocket-golf":"PocketGolfElement", starliner:"StarlinerElement",
};

// npm aliases install immutable, integrity-checked releases alongside workspace
// packages. Resolve the runtime explicitly even if npm hoists a matching copy.
const archive = (root, slug, version) => resolve(root, "node_modules", "archive-"+slug+"-"+version);
export async function buildReleases(root, output, scenes) {
  const read = path => readFile(path,"utf8");
  const releases=JSON.parse(await read(resolve(root,"app/release-catalog.json")));
  const assets=resolve(output,"assets");
  const models=new Map();
  for(const file of await readdir(assets)) if(file.endsWith(".glb")) models.set(digest(await readFile(resolve(assets,file))),"/assets/"+file);
  const credits=(await read(resolve(output,"licenses.txt"))).replaceAll("--","—");
  const downloads=resolve(output,"downloads");
  await mkdir(downloads,{recursive:true});
  for(const [version,slugs] of Object.entries(releases)){
    const folder=resolve(output,"releases",version);
    await mkdir(folder,{recursive:true});
    const runtime = resolve(archive(root,"runtime",version),"dist/index.js");
    for(const slug of slugs){
      const scene=scenes.find(s=>s.slug===slug);
      const pkg=archive(root,slug,version);
      const manifest=JSON.parse(await read(resolve(pkg,"package.json")));
      assert.equal(manifest.name, "@screenjoy/"+slug);
      assert.equal(manifest.version, version);
      assert.equal(manifest.dependencies["@screenjoy/runtime"],version);
      const entry=resolve(pkg,manifest.exports["./element"].import);
      const inlineModels=new Map();
      // Offline copies carry their own models. The web player fetches the
      // original GLBs from the same origin, including 0.1.0's earlier fish.
      const textures={name:"fish-models",setup(api){
        api.onLoad({filter:/fish-tank\.js$/},async ({path})=>{
          let contents=await read(path);
          for(const m of contents.matchAll(/new URL\(["'](\.\/models\/[a-z]+\.glb)["'], import.meta.url\).href/g)){
            const source=resolve(dirname(path),m[1]);
            const bytes=await readFile(source), id=digest(bytes);
            if(!models.has(id)){
              const file=basename(source,".glb")+"-"+id.slice(0,14)+".glb";
              await copyFile(source,resolve(assets,file));
              models.set(id,"/assets/"+file);
            }
            const web=models.get(id);
            inlineModels.set(web,"data:model/gltf-binary;base64,"+bytes.toString("base64"));
            contents=contents.replace(m[0],JSON.stringify(web));
          }
          return { contents };
        });
      }};
      const result=await build({
        stdin:{contents:`export { ${modules[slug]} as Element } from "./${manifest.exports["./element"].import.slice(2)}";`,resolveDir:pkg},
        write:false,bundle:true,minify:true,format:"iife",target:"es2022",globalName:"archive",
        alias:{"@screenjoy/runtime":runtime}, plugins:[textures],metafile:true,define:{"globalThis.localStorage":"saves",localStorage:"saves"},
      });
      const inputs=Object.keys(result.metafile.inputs);
      assert.ok(inputs.some(file=>resolve(file)===entry));
      assert.ok(inputs.some(file=>resolve(file)===runtime),slug+" "+version+" needs its own runtime");
      if(slug==="fishtank")assert.equal(inlineModels.size,7);
      const code=result.outputFiles[0].text;
      // A release gets its own tag and storage namespace. Legacy game migrations
      // and clears therefore never touch the current game's records.
      const factory=`function register(tag,prefix){
        if(customElements.get(tag))return;
        const saves = {
          getItem(key){return localStorage.getItem(prefix+key)},
          setItem(key,value){localStorage.setItem(prefix+key,value)},
          removeItem(key){localStorage.removeItem(prefix+key)}
        };
        ${code}
        customElements.define(tag,archive.Element);
      }`;
      if(version!=="0.3.0" || slug==="code-rain")await writeFile(resolve(folder,slug+".js"),"export "+factory);
      const tag=scene.tag;
      let body=factory;
      for(const [url,data] of inlineModels)body=body.replaceAll(url,data);
      const seed=scene.fields.find(f=>f.name==="seed").default;
      const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>${scene.title} · ${version}</title><style>html,body{margin:0;overflow:hidden;background:#111}
        ${tag}{display:block;width:100%;height:100dvh;touch-action:none}</style></head>
        <body><${tag} aria-hidden="false" aria-label="${scene.title}" seed="${seed}"></${tag}>
        <script>${body.replaceAll("</script>","<\\/script>")}
        register("${tag}","screenjoy.archive.${version}:");</script><!--${credits}--></body></html>`;
      await writeFile(resolve(downloads,slug+"-"+version+".html"),html);
    }
  }
  // The 0.3.0 native gallery path keeps the original element names and save slots.
  // Fail the build before any package update can silently replace these releases.
  for(const slug of ["runtime",...releases["0.3.0"].filter(s=>s!=="code-rain")]){
    const published=resolve(archive(root,slug,"0.3.0"),"dist");
    for(const file of await readdir(published,{recursive:true}))if(/\.(js|glb)$/.test(file)){
      const current=await readFile(resolve(root,"packages",slug,"dist",file));
      assert.equal(digest(current),digest(await readFile(resolve(published,file))),"Archive 0.3.0 before changing "+slug+"/"+file);
    }
  }
}
