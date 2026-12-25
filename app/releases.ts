import catalog from "./release-catalog.json";
import type { SceneDefinition, SceneField } from "./scene-config";

export const currentRelease = "0.3.0";
const releases = Object.entries(catalog).reverse();
const speeds: Record<string,[number,number]> = {
  maze:[.15,2.5], rain:[.2,2.5], ski:[.8,2.2], tank:[.2,3], fractal:[.1,2.5],
  life:[.25,3], pipes:[.2,3], starliner:[.2,2.5],
};
export function releaseLabel(value: string) {
  return value === "preview" ? "Preview" : value;
}

function fieldsFor(scene: SceneDefinition, version: string) {
  let fields = scene.fields;
  if (scene.gallery === "rain" && version !== "preview") {
    fields = fields.filter(f => ["seed","speed","fps","paused","motion","keepalive","fullscreen"].includes(f.name));
    fields = [...fields, {name:"density",label:"Density",type:"number",min:.45,max:1.6,step:.01,default:"1"}];
  }
  if (scene.gallery === "golf" && version !== currentRelease) {
    fields = fields.map(field => field.name === "version"
      ? {...field, default:"g3",options:["g1","g2","g3"]} : field);
  }
  if (version !== "0.1.0") return fields;
  // 0.1 predates keepalive and the wider speed range. Fullscreen still
  // works through the hosting page, independently of custom element support.
  return fields.filter(f => f.name !== "keepalive").map(field => {
    if (field.name !== "speed") return field;
    const [min,max] = speeds[scene.gallery];
    return {...field,min,max,default:scene.gallery==="maze"?"0.9":field.default,hint:`${min}× to ${max}×`};
  });
}

export function releaseDefinitions(scene: SceneDefinition) {
  const versions = releases.filter(([,slugs]) => slugs.includes(scene.slug)).map(([version]) => version);
  if (!versions.length) return [scene];
  if (scene.gallery==="rain") versions.unshift("preview");
  return versions.map((version):SceneDefinition => {
    const field:SceneField = {name:"release",label:"Release",type:"select",options:versions,default:version};
    const fields = [field,...fieldsFor(scene,version)];
    const canonicalTag = scene.tag;
    const native = scene.gallery==="rain" ? version==="preview" : version===currentRelease;
    const tag = native ? canonicalTag : canonicalTag+"-v"+version.replaceAll(".","-");
    // The URL comes only from the verified catalogue. Query values never
    // become import paths. Each older release registers in its own namespace.
    const load = native ? scene.load : async () => {
      if (customElements.get(tag)) return;
      const path = "/releases/"+version+"/"+scene.slug+".js";
      const bundle = await import(/* @vite-ignore */ path);
      bundle.register(tag, "screenjoy.archive."+version+":");
    };
    return {...scene, tag, load, canonicalTag, fields, release:version, releases:versions};
  });
}
