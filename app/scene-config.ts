/** One configuration contract for the hosted scene, URL builder, and docs. */
export type SceneField = { name: string; label: string; type: 'number' | 'text' | 'boolean' | 'select'; default: string; min?: number; max?: number; step?: number; integer?: boolean; options?: readonly string[]; hint?: string };
export type SceneDefinition = { slug: string; gallery: string; tag: string; title: string; fields: SceneField[]; load: () => Promise<void> };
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
const definitions: SceneDefinition[] = [
  { slug: 'atlas-quest', gallery: 'quest', tag: 'atlas-quest', title: 'Atlas Quest', fields: [seed('1996'), { ...speed('1'), label: 'Walking speed', hint: 'Set to 0 to visit gates without walking. Puzzles have no time limit.' }], load: async () => { (await import('@screenjoy/atlas-quest/element')).registerAtlasQuest(); } },
  { slug: 'brick-maze', gallery: 'maze', tag: 'brick-maze', title: 'Brick Maze', fields: [seed('1995'), speed('1', true)], load: async () => { (await import('@screenjoy/brick-maze/element')).registerBrickMaze(); } },
  { slug: 'code-rain', gallery: 'rain', tag: 'code-rain', title: 'Code Rain', fields: [seed('10101'), speed('1'), { name: 'density', label: 'Density', type: 'number', default: '1', min: 0.45, max: 1.6, step: 0.05 }], load: async () => { (await import('@screenjoy/code-rain/element')).registerCodeRain(); } },
  { slug: 'downhill-ski', gallery: 'ski', tag: 'downhill-ski', title: 'Downhill Ski', fields: [seed('1991'), speed('1'), choice('mode', 'Run', 'free-ride', ['free-ride', 'slalom', 'freestyle', 'tree-slalom'])], load: async () => { (await import('@screenjoy/downhill-ski/element')).registerDownhillSki(); } },
  { slug: 'fishtank', gallery: 'tank', tag: 'fish-tank', title: 'Fishtank', fields: [seed('728'), speed('0.8'), { name: 'population', label: 'Fish', type: 'number', default: '11', min: 4, max: 18, step: 1, integer: true }], load: async () => { (await import('@screenjoy/fishtank/element')).registerFishTank(); } },
  { slug: 'fractal-generator', gallery: 'fractal', tag: 'fractal-generator', title: 'Fractal Generator', fields: [seed('314159'), speed('0.65'), choice('mode', 'Fractal', 'mandelbrot', ['mandelbrot', 'julia', 'burning-ship'])], load: async () => { (await import('@screenjoy/fractal-generator/element')).registerFractalGenerator(); } },
  { slug: 'game-of-life', gallery: 'life', tag: 'game-of-life', title: 'Game of Life', fields: [seed('1970'), speed('1'), { name: 'density', label: 'Initial density', type: 'number', default: '0.28', min: 0.12, max: 0.48, step: 0.01 }], load: async () => { (await import('@screenjoy/game-of-life/element')).registerGameOfLife(); } },
  { slug: 'pipes', gallery: 'pipes', tag: 'pipes-saver', title: '3D Pipes', fields: [seed('95'), speed('1'), choice('mode', 'Pipes', 'classic', ['classic', 'single']), { name: 'density', label: 'Density', type: 'number', default: '1', min: 0.5, max: 1.5, step: 0.05 }], load: async () => { (await import('@screenjoy/pipes/element')).registerPipesSaver(); } },
  { slug: 'starliner', gallery: 'starliner', tag: 'star-liner', title: 'Starliner', fields: [seed('2026'), speed('1'), choice('mode', 'Flight', 'ftl', ['cruise', 'ftl'])], load: async () => { (await import('@screenjoy/starliner/element')).registerStarliner(); } },
  { slug: 'pocket-golf', gallery: 'golf', tag: 'pocket-golf', title: 'Pocket Golf', fields: [seed('2026'), { name: 'hole-index', label: 'Hole index (starts at 0)', type: 'number', default: '0', min: 0, max: 999999, step: 1, integer: true }, { name: 'review', label: 'Review mode (session scores)', type: 'boolean', default: 'false' }, { name: 'show-route', label: 'Show landing route', type: 'boolean', default: 'false' }, choice('version', 'Course version', 'g4', ['g1', 'g2', 'g3', 'g4']), choice('layout', 'Course layout', 'mixed', ['mixed', 'straight', 'bend', 'dogleg', 'islands']), choice('hazards', 'Hazards', 'mixed', ['mixed', 'none', 'water', 'sand']), { name: 'hole', label: 'Shared hole address (overrides course fields)', type: 'text', default: '' }], load: async () => { (await import('@screenjoy/pocket-golf/element')).registerPocketGolf(); } },
];
export const SCENES = definitions.map(scene => ({ ...scene, fields: [...scene.fields, ...common] }));
export function sceneForSlug(slug: string) { return SCENES.find(scene => scene.slug === slug); }
export function sceneForGallery(gallery: string) { return SCENES.find(scene => scene.gallery === gallery)!; }
export function defaultSceneValues(scene: SceneDefinition) { return Object.fromEntries(scene.fields.map(field => [field.name, field.default])); }

export function parseSceneParameters(scene: SceneDefinition, params: URLSearchParams) {
  const values = defaultSceneValues(scene);
  const errors: string[] = [];
  for (const key of new Set(params.keys())) {
    const field = scene.fields.find(field => field.name === key);
    if (!field) { errors.push(`Unknown parameter: ${key}.`); continue; }
    if (params.getAll(key).length !== 1) { errors.push(`Use ${key} only once.`); continue; }
    let value = params.get(key)!;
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
  return { values, errors };
}
export function sceneSourceUrl(scene: SceneDefinition, values: Record<string, string>, origin = 'https://screenjoy.didish.art') {
  const url = new URL(`/scene/${scene.slug}`, origin);
  for (const field of scene.fields) {
    const value = values[field.name] ?? field.default;
    if (value !== field.default || field.name === 'fullscreen' || field.name === 'keepalive' || field.name === 'speed' || field.name === 'seed') url.searchParams.set(field.name, value);
  }
  return url.href;
}
