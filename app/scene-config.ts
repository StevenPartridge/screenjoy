import { choices as lifeChoices } from "@screenjoy/game-of-life/settings";
import {currentRelease, releaseDefinitions} from "./releases";
import { choices, messageLimit, ranges } from "@screenjoy/code-rain/settings";

/** One configuration contract for the hosted scene, URL builder, and docs. */
export type SceneField = { name: string; label: string; type: 'number' | 'text' | 'boolean' | 'select'; default: string; min?: number; max?: number; step?: number; integer?: boolean; maxLength?: number; options?: readonly string[]; hint?: string };
type Player = { tag: string; title: string; load: () => Promise<void> };
export type SceneVersion = Player & {
  version: string;
  label: string;
  description: string;
};
export type SceneDefinition = Player & {
  slug: string;
  gallery: string;
  fields: SceneField[];
  versions?: readonly SceneVersion[];
  canonicalTag?: string;
  releases?: readonly string[];
  release?: string;
};

// The first entry is the permanent target of legacy links without a version.
// Use distinct element names so switching never redefines an existing custom element.
const pokerVersions: readonly SceneVersion[] = [
  {
    version: "0.3.0", label: "Train", title: "Night Train Poker", tag: "night-train-poker",
    description: "Play Texas Hold’em with nine passengers. Take your time and tap a portrait to talk.",
    load: async () => { (await import("archive-night-train-poker-0.3.0/element")).registerNightTrainPoker(); },
  },
  {
    version: currentRelease, label: "Tavern", title: "The Crooked Crown", tag: "tavern-poker",
    description: "Play for gold at the Crooked Crown. Meet nine regulars, collect their keepsakes and solve the mystery of the thirteenth bell.",
    load: async () => { await import("./tavern/main"); },
  },
];

// The original Tavern was gallery-only. Retain its links and save slots.
export function pokerVersion(value: string) {
  return ["0.4.0", "0.5.0", "0.5.1"].includes(value) ? currentRelease : value;
}

export function selectedVersion(scene: SceneDefinition, values: Record<string, string>) {
  return scene.versions?.find(entry => entry.version === values.version) ?? scene.versions?.[0];
}

export function playerSettings(scene: SceneDefinition, values: Record<string, string>) {
  const attributes = { ...values };
  delete attributes.release;
  if (scene.versions) delete attributes.version;
  if(scene.release==="0.1.0"){
    delete attributes.fullscreen;
    if(scene.gallery==="golf"){
      delete attributes.version;
      delete attributes.layout;
      delete attributes.hazards;
    }
  }
  return attributes;
}

export function versionLabel(version: SceneVersion) {
  return version.label + " · " + version.version;
}

// Keep the original mode values in embeds and saved seat links.
export const flightLabel = (mode: string) => mode === 'ftl' ? 'Warp' : 'Orbit';
const seed = (value: string): SceneField => ({ name: 'seed', label: 'Seed', type: 'text', default: value });
const speed = (value: string, reverse = false): SceneField => ({ name: 'speed', label: 'Speed', type: 'number', default: value, min: reverse ? -8 : 0, max: 8, step: 0.01, hint: reverse ? 'Negative looks back along the route. Zero stops motion.' : '0 stops motion · 1 is normal · up to 8×.' });
const choice = (name: string, label: string, value: string, options: string[]): SceneField => ({ name, label, type: 'select', default: value, options });
const common: SceneField[] = [
  { name: 'fps', label: 'Frame rate', type: 'number', default: '30', min: 12, max: 60, step: 1 },
  { name: 'paused', label: 'Start paused', type: 'boolean', default: 'false' },
  choice('motion', 'Reduced motion', 'auto', ['auto', 'allow']),
  { name: 'keepalive', label: 'Keep running when hidden', type: 'boolean', default: 'true', hint: 'Overrides Screenjoy visibility pausing, not browser throttling or OBS unloading.' },
  { name: 'fullscreen', label: 'Fill the source and hide page controls', type: 'boolean', default: 'true' },
];
const rainChoice = (name: keyof typeof choices, label: string): SceneField => ({
  name, label, type: 'select', default: choices[name][0], options: choices[name],
});
const rainRange = (name: keyof typeof ranges, label: string): SceneField => ({
  name, label, type: 'number', ...ranges[name], default: String(ranges[name].default),
});
export const rainGroups = {
  Look: [
    seed('10101'), rainChoice('mode', 'Mode'), rainChoice('palette', 'Palette'),
    rainChoice('glyphs', 'Alphabet'), rainRange('size', 'Glyph size'),
  ],
  Motion: [
    speed('1'), rainChoice('flow', 'Direction'), rainRange('density', 'Density'),
    rainRange('trail', 'Trail length'), rainRange('mutation', 'Glyph changes'),
    rainRange('glow', 'Glow'), rainRange('brightness', 'Brightness'),
  ],
  Signals: [
    rainChoice('signals', 'Automatic reveals'), rainRange('contrast', 'Max signal contrast'),
    rainRange('interval', 'Average interval (seconds)'),
    { name: 'message', label: 'Hidden message', type: 'text', default: '', maxLength: messageLimit,
      hint: 'Leave blank for rotating messages. Custom text appears in shared URLs.' },
  ],
} satisfies Record<string, SceneField[]>;
export const rainFields: SceneField[] = Object.values(rainGroups).flat();
const lifeChoice = (name: keyof typeof lifeChoices, label: string): SceneField => ({
  name, label, type: 'select', default: lifeChoices[name][0], options: lifeChoices[name],
});
export const lifeGroups = {
  Look: [
    lifeChoice("lens", "Lens"), lifeChoice("palette", "Palette"), lifeChoice("scale", "Cell size"),
    lifeChoice("trails", "Trails"), lifeChoice("stats", "Population graph"),
  ],
  Rules: [
    seed("1970"), lifeChoice("rule", "Rule"), lifeChoice("pattern", "Starting pattern"), speed("1"),
    { name: "density", label: "Initial density", type: "number", default: "0.28", min: 0.12, max: 0.48, step: 0.01 },
  ],
} satisfies Record<string, SceneField[]>;
export const lifeFields: SceneField[] = [...lifeGroups.Rules, ...lifeGroups.Look];

const definitions: SceneDefinition[] = [
  { slug: 'atlas-quest', gallery: 'quest', tag: 'atlas-quest', title: 'Atlas Quest', fields: [seed('1996'), { ...speed('1'), label: 'Travel speed', hint: 'Set to 0 to visit gates without motion. Puzzles have no time limit.' }], load: async () => { (await import('@screenjoy/atlas-quest/element')).registerAtlasQuest(); } },
  { slug: 'brick-maze', gallery: 'maze', tag: 'brick-maze', title: 'Brick Maze', fields: [seed('1995'), speed('1', true)], load: async () => { (await import('@screenjoy/brick-maze/element')).registerBrickMaze(); } },
  { slug: 'code-rain', gallery: 'rain', tag: 'code-rain', title: 'Code Rain', fields: rainFields, load: async () => { (await import('@screenjoy/code-rain/element')).registerCodeRain(); } },
  { slug: 'downhill-ski', gallery: 'ski', tag: 'downhill-ski', title: 'Downhill Ski', fields: [seed('1991'), speed('1'), choice('mode', 'Run', 'free-ride', ['free-ride', 'slalom', 'freestyle', 'tree-slalom'])], load: async () => { (await import('@screenjoy/downhill-ski/element')).registerDownhillSki(); } },
  { slug: 'fishtank', gallery: 'tank', tag: 'fish-tank', title: 'Fishtank', fields: [seed('728'), speed('0.8'), { name: 'population', label: 'Fish', type: 'number', default: '11', min: 4, max: 18, step: 1, integer: true }], load: async () => { (await import('@screenjoy/fishtank/element')).registerFishTank(); } },
  { slug: 'fractal-generator', gallery: 'fractal', tag: 'fractal-generator', title: 'Fractal Generator', fields: [seed('314159'), speed('0.65'), choice('mode', 'Fractal', 'mandelbrot', ['mandelbrot', 'julia', 'burning-ship'])], load: async () => { (await import('@screenjoy/fractal-generator/element')).registerFractalGenerator(); } },
  { slug: 'game-of-life', gallery: 'life', tag: 'game-of-life', title: 'Game of Life', fields: lifeFields, load: async () => { (await import('@screenjoy/game-of-life/element')).registerGameOfLife(); } },
  {
    slug: 'night-train-poker', gallery: 'poker', ...pokerVersions[0], versions: pokerVersions,
    fields: [seed('1944'), { ...speed('1'), label: 'Opponent speed', hint: 'Zero resolves turns instantly. Each version and seed has its own saved table.' }],
  },
  { slug: 'pipes', gallery: 'pipes', tag: 'pipes-saver', title: '3D Pipes', fields: [seed('95'), speed('1'), choice('mode', 'Pipes', 'classic', ['classic', 'single']), { name: 'density', label: 'Density', type: 'number', default: '1', min: 0.5, max: 1.5, step: 0.05 }], load: async () => { (await import('@screenjoy/pipes/element')).registerPipesSaver(); } },
  { slug: 'starliner', gallery: 'starliner', tag: 'star-liner', title: 'Starliner', fields: [seed('2026'), speed('1'), choice('mode', 'Flight', 'ftl', ['cruise', 'ftl'])], load: async () => { (await import('@screenjoy/starliner/element')).registerStarliner(); } },
  { slug: 'pocket-golf', gallery: 'golf', tag: 'pocket-golf', title: 'Pocket Golf', fields: [seed('2026'), { name: 'hole-index', label: 'Hole index (starts at 0)', type: 'number', default: '0', min: 0, max: 999999, step: 1, integer: true }, { name: 'review', label: 'Review mode (session scores)', type: 'boolean', default: 'false' }, { name: 'show-route', label: 'Show landing route', type: 'boolean', default: 'false' }, choice('version', 'Course version', 'g4', ['g1', 'g2', 'g3', 'g4']), choice('layout', 'Course layout', 'mixed', ['mixed', 'straight', 'bend', 'dogleg', 'islands']), choice('hazards', 'Hazards', 'mixed', ['mixed', 'none', 'water', 'sand']), { name: 'hole', label: 'Shared hole address (overrides course fields)', type: 'text', default: '' }], load: async () => { (await import('@screenjoy/pocket-golf/element')).registerPocketGolf(); } },
];
const groups = definitions.map(scene => {
  const versions = scene.versions;
  const selector = versions?.length
    ? [choice("version", "Version", versions[0].version, versions.map(item => item.version))]
    : [];
  return releaseDefinitions({ ...scene, fields: [...selector, ...scene.fields, ...common] });
});
export const SCENES = groups.map(group => group[0]);
function resolveRelease(scene: SceneDefinition, release: string) {
  // Previously shared preview URLs refer to the controls shipped in 0.4.0.
  return release === "preview" && !scene.releases?.includes("preview") &&
    (scene.gallery === "rain" || scene.gallery === "life") ? "0.4.0" : release;
}
export function sceneForSlug(slug:string,release?:string|null) {
  const group=groups.find(group=>group[0].slug===slug);
  return group && sceneForGallery(group[0].gallery,release);
}
export function sceneForGallery(gallery:string,release?:string|null) {
  const group=groups.find(group=>group[0].gallery===gallery)!;
  const selected = resolveRelease(group[0], release ?? "");
  return group.find(scene=>scene.release===selected) ?? group[0];
}
export function defaultSceneValues(scene: SceneDefinition) { return Object.fromEntries(scene.fields.map(field => [field.name, field.default])); }

export function parseSceneParameters(scene: SceneDefinition, params: URLSearchParams) {
  if (params.has("release")) scene = sceneForGallery(scene.gallery, params.get("release"));
  const values = defaultSceneValues(scene);
  const errors: string[] = [];
  for (const key of new Set(params.keys())) {
    const field = scene.fields.find(field => field.name === key);
    if (!field) { errors.push(`Unknown parameter: ${key}.`); continue; }
    if (params.getAll(key).length !== 1) { errors.push(`Use ${key} only once.`); continue; }
    let value = params.get(key)!;
    if (key === "release") value = resolveRelease(scene, value);
    if (scene.versions && key === "version") value = pokerVersion(value);
    if (field.maxLength && value.length > field.maxLength) {
      errors.push(`${key} must be at most ${field.maxLength} characters.`); continue;
    }
    if (field.type === 'boolean') {
      if (value === '' || value === '1') value = 'true';
      if (value === '0') value = 'false';
      if (value !== 'true' && value !== 'false') { errors.push(`${key} must be true or false.`); continue; }
    }
    if (field.type === 'number') {
      const number = Number(value);
      if (!value.trim() || !Number.isFinite(number) || number < field.min! || number > field.max! || (field.integer && !Number.isInteger(number))) {
        errors.push(`${key} must be ${field.integer ? 'an integer' : 'a number'} between ${field.min} and ${field.max}.`); continue;
      }
      value = String(number);
    }
    if (field.type === 'select' && !field.options!.includes(value)) { errors.push(`${key} must be ${field.options!.join(' or ')}.`); continue; }
    values[key] = value;
  }
  if (scene.gallery==="golf" && values.hole && !scene.fields.find(f=>f.name==="version")!.options!.includes(values.hole.split(":")[0]))
    errors.push("Choose a hole supported by this release.");
  return { values, errors };
}
export function sceneSourceUrl(scene: SceneDefinition, values: Record<string, string>, origin = 'https://screenjoy.didish.art') {
  if (values.release) scene = sceneForGallery(scene.gallery, values.release);
  const url = new URL(`/scene/${scene.slug}`, origin);
  for (const field of scene.fields) {
    const value = values[field.name] ?? field.default;
    if (field.name === 'release' || value !== field.default || (scene.versions && field.name === 'version') || field.name === 'fullscreen' || field.name === 'keepalive' || field.name === 'speed' || field.name === 'seed') url.searchParams.set(field.name, value);
  }
  return url.href;
}
