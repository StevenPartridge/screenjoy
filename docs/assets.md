# Asset and dependency notes

The maintainer's September 16, 2026 confirmation of original work with AI
assistance covers the initial release. Review later additions separately.
Screenjoy's original code and artwork use the MIT license, copyright 2026
Steven Partridge. Dependencies retain their separate terms below.

| Material | Source evidence | License / status |
| --- | --- | --- |
| Scene code and procedural art | TypeScript under `packages/*/src` | MIT |
| Atlas Quest questions and puzzles | [Editorial references](../packages/atlas-quest/REFERENCES.md) and generators under `packages/atlas-quest/src` | Original text and code under MIT. External articles and recordings are not bundled. |
| Atlas Quest · Midnight Express | [Ten interiors, vestibule and Alpine panorama](../packages/atlas-quest/assets) generated with OpenAI imagegen and encoded as WebP. [Art direction and prompts](../packages/atlas-quest/ART.md). | AI-assisted project artwork for review before public release |
| Atlas Quest · Cloud Post | [Ten horizons, ten destinations, three pilot cels, a launch cliff and cloud layers](../packages/atlas-quest/assets) generated with OpenAI imagegen and encoded as WebP. [Art direction and prompts](../packages/atlas-quest/ART.md#cloud-post-artwork). | AI-assisted project artwork for review before public release |
| Atlas Quest · LCARS | [Wayfarer console](../packages/atlas-quest/src/bridge.ts) and [ten instruments](../packages/atlas-quest/src/instruments.ts) drawn in Canvas 2D. [Design references](../packages/atlas-quest/ART.md#lcars). | Original procedural graphics and system type. No external art, fonts or audio. |
| Atlas Quest · Panel Break | [Four courier poses, visor, city skyline, landmark sheet and aerial view](../packages/atlas-quest/assets) generated with OpenAI imagegen and encoded as WebP. [Art direction and prompts](../packages/atlas-quest/ART.md#panel-break-artwork). | AI-assisted project artwork for review before public release |
| Night Train Poker | [Portrait sheet and lounge](../packages/night-train-poker/assets) generated with OpenAI imagegen, encoded as WebP. [Original prompts](../packages/night-train-poker/ART.md). | AI-assisted project artwork for review before public release |
| Seven fish GLBs | Editable models in `packages/fishtank/models`, generated from the shapes in `fish-models.ts` | MIT, original project assets |
| Social images | `public/og*.png` | MIT; included in the maintainer's original-work confirmation |
| Gallery art | Symbols in `app/scene-mark.tsx`, `screenjoy.svg` and `screenjoy.png` in `public/` | MIT, original project assets |
| Archivo | Locally served from `public/fonts/archivo.woff2` | [SIL Open Font License 1.1](../public/fonts/archivo-license.txt) |
| DM Sans | Locally served from `public/fonts/dm-sans.woff2` | [SIL Open Font License 1.1](../public/fonts/dm-sans-license.txt) |
| Three.js | Dependency of Pipes and Fishtank | [MIT](../public/licenses.txt) |
| React, React DOM, Scheduler and Vite runtime helpers | Bundled gallery scripts | [MIT](../public/licenses.txt) |
| Framework/build dependencies | Locked in `package-lock.json` | Retain their terms if redistributing bundled code |

The gallery serves [public/licenses.txt](../public/licenses.txt) at
`/licenses.txt`. It includes Screenjoy's MIT license and the notices for
the bundled libraries and fonts. The individual font licenses also ship
alongside the fonts. See [third-party notices](third-party-notices.txt)
for Next.js and Tailwind CSS.

When changing a bundled dependency or font, update the corresponding section
in `public/licenses.txt` from the installed package's license or the font's
license file. Add new dependencies to the notice check in
`scripts/site/site.test.mjs`. Run `npm run site:build` and `npm run site:check`
to compare the deployed text with the source licenses.

The npm archives include the package LICENSE and source alongside generated
code/maps. Fishtank includes its GLBs. Archives do not include demo screenshots,
fonts, app code, or private planning. When bundling Three.js in an application,
include its MIT notice with the distribution.
