import catalog from "./release-catalog.json";
import type { SceneDefinition, SceneField } from "./scene-config";

import { currentRelease, previewSlugs } from "./release-players.mjs";
export { currentRelease };
const covers = (version?: string) => version === "0.5.0" || version === "0.5.1" || version === currentRelease;
export const hasAdvancedControls = (version?: string) => version === "preview" || version === "0.4.0" || covers(version);
export const supportsTour = (version?: string) => version === "0.3.0" || version === "0.4.0" || covers(version);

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
  if (scene.gallery === "life" && !hasAdvancedControls(version)) {
    fields = fields.filter(f => ["seed","speed","density","fps","paused","motion","keepalive","fullscreen"].includes(f.name));
  }
  if (scene.gallery === "rain" && !hasAdvancedControls(version)) {
    fields = fields.filter(f => ["seed","speed","fps","paused","motion","keepalive","fullscreen"].includes(f.name));
    fields = [...fields, {name:"density",label:"Density",type:"number",min:.45,max:1.6,step:.01,default:"1"}];
  }
  if (scene.gallery === "golf" && !supportsTour(version)) {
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

function backgroundFields(scene: SceneDefinition): SceneField[] {
  if (!["rain", "life", "maze", "fractal", "pipes", "starliner", "tank"].includes(scene.gallery)) return [];
  const fields: SceneField[] = [
    { name: "fit", label: "Layout", type: "select", default: "preview", options: ["preview", "cover"] },
    { name: "pixel-ratio", label: "Pixel ratio", type: "select", default: "auto", options: ["auto", "1", "1.25", "1.5", "2"] },
    { name: "pixel-budget", label: "Cover pixel limit", type: "number", min: 1, max: 8294400, integer: true, step: 1,
      default: scene.gallery === "maze" ? "1024000" : "1600000" },
  ];
  if (["tank", "pipes", "fractal"].includes(scene.gallery)) {
    fields.push({ name: "power-preference", label: "GPU preference", type: "select", default: "high-performance",
      options: ["high-performance", "default", "low-power"] });
  }
  if (scene.gallery === "fractal") {
    fields.push({ name: "fallback", label: "Without WebGL", type: "select", default: "auto",
      options: ["auto", "animate", "still"] });
  }
  return fields;
}

export function releaseDefinitions(scene: SceneDefinition) {
  // Poker uses its own Train and Tavern edition picker.
  if (scene.versions) return [scene];
  const versions = releases.filter(([,slugs]) => slugs.includes(scene.slug)).map(([version]) => version);
  if (!versions.length) return [scene];
  const preview = previewSlugs.has(scene.slug);
  if (preview) versions.unshift("preview");
  return versions.map((version):SceneDefinition => {
    const field:SceneField = {name:"release",label:"Release",type:"select",options:versions,default:version};
    const fields = [field,...fieldsFor(scene,version)];
    const canonicalTag = scene.tag;
    const native = preview ? version==="preview" : version===currentRelease;
    if (native || covers(version)) fields.push(...backgroundFields(scene));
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
