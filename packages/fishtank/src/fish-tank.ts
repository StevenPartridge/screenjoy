import { pickRandom, randomSeed, normalizeSpeed, SaverElement, clamp, createRandom, seedFrom } from "@screenjoy/runtime";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FISH_ARCHETYPES, FISH_PROFILE, createFishModel, type FishArchetype } from "./fish-models.js";
import {
  ACESFilmicToneMapping,
  DynamicDrawUsage,
  Euler,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Points,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { colorFish, stockTank, type Stock } from "./stock.js";
import { bindSwim } from "./swim.js";
import { sandHeight } from "./water.js";
import { createReefEnvironment, type ReefEnvironment } from "./reef-environment.js";

type Fish = FishVisual & {
  position: Vector3;
  velocity: Vector3;
  target: Vector3;
  targetTimer: number;
  phase: number;
  tailSpeed: number;
  finSpeed: number;
  bobAmount: number;
  archetype: FishArchetype;
  school?: Stock["school"];
  jaw?: Object3D;
  bite: number;
  pursuit?: { food: Food; yaw: number; pitch: number; align: number; until: number };
  mouth: Vector3;
};

type FishVisual = {
  beat: Vector3;
  group: Object3D;
  tail: Object3D;
  fins: Object3D[];
  size: number;
  cruiseSpeed: number;
};

type Bubble = {
  x: number;
  y: number;
  z: number;
  rise: number;
  scale: number;
  phase: number;
};

type Food = { position: Vector3; phase: number };

const TAG_NAME = "fish-tank";
const BUBBLE_COUNT = 46;
const FOOD_LIMIT = 24;
const TANK = { minX: -6.1, maxX: 6.1, minY: -1.9, maxY: 3.1, minZ: -3.6, maxZ: 2.1 };
const SINK_RATE = 0.16;
const attackRotation = new Euler();
const PELLET_RADIUS = 0.046;
const jawOffset = new Vector3();
const lips = new Vector3();
const instanceHelper = new Object3D();
const tankMin = new Vector3(TANK.minX, TANK.minY, TANK.minZ);
const tankMax = new Vector3(TANK.maxX, TANK.maxY, TANK.maxZ);
const desiredVelocity = new Vector3();
const separation = new Vector3();
const delta = new Vector3();
const foodPlane = new Plane(new Vector3(0, 0, 1), -0.8);
const raycaster = new Raycaster();
const pointer = new Vector2();
const feedingPoint = new Vector3();

function fishModelUrl(archetype: FishArchetype) {
  switch (archetype) {
    case "angel":
      return new URL("./models/angel.glb", import.meta.url).href;
    case "tang":
      return new URL("./models/tang.glb", import.meta.url).href;
    case "clown":
      return new URL("./models/clown.glb", import.meta.url).href;
    case "butterfly":
      return new URL("./models/butterfly.glb", import.meta.url).href;
    case "mint":
      return new URL("./models/mint.glb", import.meta.url).href;
    case "ruby":
      return new URL("./models/ruby.glb", import.meta.url).href;
    case "tetra":
      return new URL("./models/tetra.glb", import.meta.url).href;
  }
}

function disposeObject(root: Object3D) {
  const geometries = new Set<{ dispose(): void }>();
  const materials = new Set<{ dispose(): void }>();
  const textures = new Set<Texture>();
  root.traverse((object) => {
    if (!(object instanceof Mesh) && !(object instanceof Points)) return;
    if (object instanceof InstancedMesh) object.dispose();
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if (value instanceof Texture) textures.add(value);
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}

function lerpAngle(from: number, to: number, amount: number) {
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + difference * amount;
}

export class FishTankElement extends SaverElement {
  static observedAttributes = [...SaverElement.gpuAttributes, "seed", "speed", "population"];

  private renderer?: WebGLRenderer;
  private scene?: Scene;
  private camera?: PerspectiveCamera;
  private fish: Fish[] = [];
  private stock?: Stock[];
  private fishTemplates = new Map<FishArchetype, Object3D>();
  private fishLoadPromise?: Promise<void>;
  private templateGeneration = 0;
  private bubbles: Bubble[] = [];
  private bubbleMesh?: InstancedMesh;
  private reef?: ReefEnvironment;
  private food: Food[] = [];
  private foodMesh?: InstancedMesh;
  private fishShadowMesh?: InstancedMesh;
  private lastFeed = -10;
  private random = createRandom(728);
  private elapsed = 0;
  private sceneGeneration = 0;

  protected get defaultSeed() { return "728"; }

  protected randomSettings(random: () => number) {
    return {
      seed: randomSeed(random),
      speed: pickRandom([0.5, 0.65, 0.8, 1, 1.15], random),
      population: pickRandom([5, 7, 9, 11, 14, 17], random),
    };
  }

  get speed(): number {
    return normalizeSpeed(this.getAttribute("speed"), 0.8);
  }
  set speed(value: number | string | null | undefined) {
    if (value == null || value === "") this.removeAttribute("speed");
    else this.setAttribute("speed", String(normalizeSpeed(value, 0.8)));
  }
  protected get animationStopped() {
    return this.speed === 0;
  }

  get population(): number {
    return Math.round(clamp(Number(this.getAttribute("population") ?? 11) || 11, 4, 18));
  }

  set population(value: number | string | null | undefined) {
    if (value === null || value === undefined || value === "") {
      this.removeAttribute("population");
      return;
    }
    this.setAttribute("population", String(Math.round(clamp(Number(value) || 11, 4, 18))));
  }

  regenerate(seed?: string | number) {
    if (seed !== undefined) {
      this.setAttribute("seed", String(seed));
    } else {
      this.setAttribute("seed", String(Math.floor(Math.random() * 99999)));
    }
  }

  protected get resolutionScale() {
    return 1;
  }

  protected get maxCanvasWidth() {
    return 1280;
  }

  protected get maxCanvasHeight() {
    return 800;
  }

  private contextLost = (event: Event) => this.unavailable(event);

  protected elementDidConnect() {
    try { this.initializeRenderer(); }
    catch (error) { return this.unavailable(error); }
    this.canvas.addEventListener("webglcontextlost", this.contextLost);
    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
  }

  protected resetScene() {
    if (!this.scene) return;

    this.sceneGeneration += 1;
    this.disposeScene();
    this.random = createRandom(seedFrom(this.seed));
    this.elapsed = 0;
    this.fish = [];
    this.stock = undefined;
    this.bubbles = [];
    this.food = [];
    this.lastFeed = -10;
    this.bubbleMesh = undefined;
    this.foodMesh = undefined;
    this.fishShadowMesh = undefined;
    this.reef = createReefEnvironment(this.scene, this.random);
    this.reef.resize(this.channelWidth);
    this.reef.update(0);
    this.buildBubbles();
    this.buildFood();
    this.buildFish();
    this.setAnimationSettled(false);
  }

  protected attributeDidChange(name: string) {
    if (name === "seed" || name === "population") this.resetScene();
  }

  protected canvasDidResize() {
    if (!this.renderer || !this.camera) return;
    this.renderer.setSize(this.canvasWidth, this.canvasHeight, false);
    this.camera.aspect = this.canvasWidth / this.canvasHeight;
    this.frameChannel(this.camera);
    this.reef?.resize(this.channelWidth);
    this.reef?.update(this.elapsed);
    for (const fish of this.fish) this.placeFish(fish);
    this.syncBubbles();
    this.syncFood();
    this.updateFishShadows();
  }

  // Keep simulation coordinates stable during resize, including the positions
  // of food and collision volumes. Compress the channel, never the fish.
  private get channelWidth() {
    const aspect = this.camera?.aspect ?? 1.6;
    return clamp(aspect / 1.57, 0.22, 1) + 0.4 * clamp(aspect - 1.8, 0, 1);
  }

  private get fishScale() {
    return Math.min(1, 0.51 + 0.49 * this.channelWidth);
  }

  private frameChannel(camera: PerspectiveCamera) {
    camera.fov = 38 + 9 * Math.max(0, 1 - this.channelWidth);
    camera.position.set(0, 1.35, 12.4);
    camera.lookAt(0, 0.32, -0.6);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  private placeFish(fish: Fish) {
    fish.group.position.copy(fish.position);
    fish.group.position.x *= this.channelWidth;
    fish.group.scale.setScalar(fish.size * this.fishScale);
  }

  protected elementDidDisconnect() {
    this.canvas.removeEventListener("webglcontextlost", this.contextLost);
    this.sceneGeneration += 1;
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    this.disposeScene();
    this.disposeFishTemplates();
    this.renderer?.dispose();
    this.renderer = undefined;
    this.scene = undefined;
    this.camera = undefined;
    this.fish = [];
    this.stock = undefined;
    this.bubbles = [];
    this.reef = undefined;
    this.food = [];
    this.foodMesh = undefined;
    this.fishShadowMesh = undefined;
    this.bubbleMesh = undefined;
  }

  protected updateFrame(deltaSeconds: number) {
    const scaledDelta = deltaSeconds * this.speed;
    // Substep a meal even at 8x so a bite can't skip a small sinking pellet.
    const steps = this.food.length ? Math.max(1, Math.ceil(scaledDelta * 30)) : 1;
    for (let i = 0; i < steps; i++) {
      this.elapsed += scaledDelta / steps;
      this.updateFish(scaledDelta / steps);
      this.updateFood(scaledDelta / steps);
    }
    this.updateBubbles(scaledDelta);
    this.updateFishShadows();
    this.reef?.update(this.elapsed);
  }

  protected drawFrame() {
    if (!this.renderer || !this.scene || !this.camera) return;
    try { this.renderer.render(this.scene, this.camera); }
    catch (error) { this.unavailable(error); }
  }

  private initializeRenderer() {
    if (this.renderer) return;

    const renderer = new WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: this.powerPreference,
    });
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setSize(this.canvasWidth, this.canvasHeight, false);

    const camera = new PerspectiveCamera(42, this.canvasWidth / this.canvasHeight, 0.1, 65);

    this.renderer = renderer;
    this.camera = camera;
    this.frameChannel(camera);
    this.scene = new Scene();
  }

  private buildBubbles() {
    if (!this.scene) return;
    const geometry = new SphereGeometry(0.07, 10, 6);
    const material = new ShaderMaterial({
      vertexShader: `varying vec3 vNormal; varying vec3 vView;
        void main() {
          vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying vec3 vNormal; varying vec3 vView;
        void main() {
          vec3 n = normalize(vNormal);
          float rim = pow(1.0 - abs(dot(n, normalize(vView))), 1.8);
          float shine = pow(max(0.0, dot(n, normalize(vec3(-0.5, 0.7, 0.5)))), 28.0);
          gl_FragColor = vec4(vec3(0.55, 0.94, 1.0) + shine * 0.4, rim * 0.72 + shine * 0.82);
        }`,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new InstancedMesh(geometry, material, BUBBLE_COUNT);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    this.bubbleMesh = mesh;
    for (let i = 0; i < BUBBLE_COUNT; i++) this.bubbles.push(this.createBubble(-2.4 + this.random() * 8.1));
    this.syncBubbles();
    this.scene.add(mesh);
  }

  /** Drop a small meal at normalized element coordinates, or at the surface center. */
  feed(x = 0.5, y = 0.16) {
    if (!this.scene || !this.camera || this.paused || this.elapsed - this.lastFeed < 0.7) return;
    this.lastFeed = this.elapsed;
    pointer.set(clamp(x, 0, 1) * 2 - 1, 1 - clamp(y, 0, 1) * 2);
    raycaster.setFromCamera(pointer, this.camera);
    if (!raycaster.ray.intersectPlane(foodPlane, feedingPoint)) return;
    feedingPoint.x = clamp(feedingPoint.x / this.channelWidth, -5.4, 5.4);
    feedingPoint.y = clamp(feedingPoint.y, -0.5, 3.2);
    for (let i = 0; i < 8 && this.food.length < FOOD_LIMIT; i++) {
      this.food.push({
        position: feedingPoint
          .clone()
          .add(new Vector3((this.random() - 0.5) * 0.98, this.random() * 0.32, (this.random() - 0.5) * 0.36)),
        phase: this.random() * Math.PI * 2,
      });
    }
    this.syncFood();
    this.requestDraw();
  }

  private handlePointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width && rect.height)
      this.feed((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
  };

  private buildFood() {
    const mesh = new InstancedMesh(
      new SphereGeometry(PELLET_RADIUS, 8, 6),
      new MeshStandardMaterial({ color: 0xffc14c, emissive: 0x9c4518, roughness: 0.7 }),
      FOOD_LIMIT,
    );
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.foodMesh = mesh;
    this.scene?.add(mesh);
    const shadows = new InstancedMesh(
      new PlaneGeometry(1, 1),
      new ShaderMaterial({
        vertexShader: `varying vec2 vUv; void main() { vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec2 vUv; void main() {
        float d = length((vUv - 0.5) * 2.0);
        gl_FragColor = vec4(0.035, 0.16, 0.17, pow(max(0.0, 1.0 - d), 1.7) * 0.29); }`,
        transparent: true,
        depthWrite: false,
      }),
      18,
    );
    shadows.instanceMatrix.setUsage(DynamicDrawUsage);
    shadows.frustumCulled = false;
    shadows.count = 0;
    this.fishShadowMesh = shadows;
    this.scene?.add(shadows);
  }

  private updateFishShadows() {
    if (!this.fishShadowMesh) return;
    for (let i = 0; i < this.fish.length; i++) {
      const fish = this.fish[i];
      const height = fish.position.y + 2.6;
      const x = fish.position.x * this.channelWidth + height * 0.23,
        z = fish.position.z - height * 0.16;
      const floorY = sandHeight(x, z);
      instanceHelper.position.set(x, floorY + 0.045, z);
      instanceHelper.rotation.set(-Math.PI / 2, 0, fish.group.rotation.y);
      instanceHelper.scale.set(
        fish.group.scale.x * 2.5 + height * 0.18,
        fish.group.scale.x * 0.9 + height * 0.14,
        1,
      );
      instanceHelper.updateMatrix();
      this.fishShadowMesh.setMatrixAt(i, instanceHelper.matrix);
    }
    this.fishShadowMesh.count = this.fish.length;
    this.fishShadowMesh.instanceMatrix.needsUpdate = true;
  }

  private updateFood(dt: number) {
    for (let i = this.food.length - 1; i >= 0; i--) {
      const food = this.food[i];
      food.position.y -= dt * SINK_RATE;
      food.position.x += Math.sin(this.elapsed + food.phase) * dt * 0.035;
      if (food.position.y < -2.5) this.food.splice(i, 1);
    }
    this.syncFood();
  }

  private syncFood() {
    if (!this.foodMesh) return;
    this.food.forEach((food, i) => {
      instanceHelper.position.copy(food.position);
      instanceHelper.position.x *= this.channelWidth;
      instanceHelper.rotation.set(0, food.phase, this.elapsed);
      instanceHelper.scale.setScalar(1);
      instanceHelper.updateMatrix();
      this.foodMesh!.setMatrixAt(i, instanceHelper.matrix);
    });
    this.foodMesh.count = this.food.length;
    this.foodMesh.instanceMatrix.needsUpdate = true;
  }

  private buildFish() {
    const scene = this.scene;
    const generation = this.sceneGeneration;
    if (!scene) return;

    const populate = () => {
      if (!this.scene || this.scene !== scene || this.sceneGeneration !== generation) {
        return;
      }

      const fish = Array.from({ length: this.population }, (_, index) => this.createFish(index));
      this.fish.push(...fish);
      for (const entry of fish) this.placeFish(entry);
      scene.add(...fish.map((entry) => entry.group));
      this.updateFishShadows();
      this.requestDraw();
    };

    void this.loadFishTemplates()
      .then(populate)
      .catch(() => {
        if (!this.scene || this.scene !== scene || this.sceneGeneration !== generation) {
          return;
        }

        this.useProceduralFishTemplates();
        populate();
      })
      .catch((error: unknown) => {
        if (this.sceneGeneration !== generation) return;
        this.unavailable(error);
        this.dispatchEvent(
          new CustomEvent("fish-model-error", {
            detail: error,
          }),
        );
      });
  }

  private createFish(index: number): Fish {
    this.stock ??= stockTank(this.seed, this.population);
    const entry = this.stock[index];
    const { type: archetype, direction, school } = entry;
    const position = entry.position.clone();
    const visual = this.createLoadedFishVisual(archetype, entry);
    const { group, cruiseSpeed, beat } = visual;
    const jaw = group.getObjectByName("Mouth");
    // The supplied models anchor their jaw at the aperture. Also support
    // parented Blender mouth markers and legacy meshes with no marker.
    const mouth = jaw ? group.worldToLocal(jaw.getWorldPosition(new Vector3())) : new Vector3(0.83, 0, 0);
    const velocity = new Vector3(
      direction * cruiseSpeed,
      (this.random() - 0.5) * 0.14,
      (this.random() - 0.5) * 0.22,
    );
    group.position.copy(position);
    group.scale.setScalar(entry.size * this.fishScale);
    group.rotation.order = "YXZ";
    group.rotation.y = Math.atan2(-velocity.z, velocity.x);
    group.rotation.z = Math.atan2(velocity.y, cruiseSpeed);
    const phase = this.random() * Math.PI * 2;
    beat.set(0, phase, 0.12);

    return {
      ...visual,
      school,
      jaw: group.userData.reefVariants ? jaw : undefined,
      mouth,
      bite: 0,
      position,
      velocity,
      target: this.chooseTarget(position, direction),
      targetTimer: 6 + this.random() * 6,
      phase,
      tailSpeed: 3.1 + cruiseSpeed * 5.4 + this.random() * 1.8,
      finSpeed: 2.2 + this.random() * 1.7,
      bobAmount: FISH_PROFILE[archetype].bobAmount,
      archetype,
    };
  }

  private async loadFishTemplates() {
    if (this.fishTemplates.size === FISH_ARCHETYPES.length) return;
    if (this.fishLoadPromise) return this.fishLoadPromise;

    const loader = new GLTFLoader();
    const generation = this.templateGeneration;
    this.fishLoadPromise = Promise.all(
      FISH_ARCHETYPES.map(async (archetype) => {
        let model: Object3D;
        try {
          const gltf = await loader.loadAsync(fishModelUrl(archetype));
          model = gltf.scene.getObjectByName(`Fish_${archetype}`) ?? gltf.scene;
          if (!model.getObjectByName("Tail")) {
            disposeObject(model);
            model = createFishModel(archetype).group;
          }
        } catch {
          model = createFishModel(archetype).group;
        }
        if (this.templateGeneration !== generation) disposeObject(model);
        else this.fishTemplates.set(archetype, model);
      }),
    ).then(() => undefined);

    return this.fishLoadPromise;
  }

  private createLoadedFishVisual(archetype: FishArchetype, entry?: Stock): FishVisual {
    const profile = FISH_PROFILE[archetype];
    const size = entry?.size ?? profile.scale[0] + this.random() * (profile.scale[1] - profile.scale[0]);
    const template = this.fishTemplates.get(archetype) ?? createFishModel(archetype).group;
    const group = template.clone(true);
    const beat = new Vector3();

    group.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.geometry = object.geometry.clone();
      if (entry && group.userData.reefVariants) colorFish(object, entry);
      object.material = Array.isArray(object.material)
        ? object.material.map((material) => material.clone())
        : object.material.clone();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (
          group.userData.modelVersion === 3 &&
          object.name !== "Mouth" &&
          material instanceof MeshStandardMaterial
        ) {
          bindSwim(material, group, beat, group.userData.reefVariants ? (entry?.markings ?? 0) : 0);
        }
        const properties = material as unknown as Record<string, unknown>;
        for (const [key, value] of Object.entries(properties)) {
          if (value instanceof Texture) properties[key] = value.clone();
        }
      }
    });

    const tail = group.getObjectByName("Tail");
    if (!tail) {
      throw new Error(`The ${archetype} fish model needs a Tail node.`);
    }
    const fins = ["FinDorsal", "FinVentral", "FinPectoralL", "FinPectoralR"]
      .map((name) => group.getObjectByName(name))
      .filter((object): object is Object3D => object !== undefined);
    const cruiseSpeed =
      profile.cruiseSpeed[0] + this.random() * (profile.cruiseSpeed[1] - profile.cruiseSpeed[0]);

    return { group, tail, fins, size, cruiseSpeed, beat };
  }

  private useProceduralFishTemplates() {
    this.disposeFishTemplates();
    for (const archetype of FISH_ARCHETYPES) {
      this.fishTemplates.set(archetype, createFishModel(archetype).group);
    }
  }

  private chooseTarget(from: Vector3, initial?: number) {
    const direction = initial ?? (from.x > 1.25 ? -1 : from.x < -1.25 ? 1 : this.random() > 0.5 ? 1 : -1);
    const travel = 4.1 + this.random() * 4.7;
    return new Vector3(
      clamp(from.x + travel * direction, TANK.minX + 0.35, TANK.maxX - 0.35),
      TANK.minY + 0.35 + this.random() * (TANK.maxY - TANK.minY - 0.7),
      TANK.minZ + 0.3 + this.random() * (TANK.maxZ - TANK.minZ - 0.6),
    );
  }

  private mouthDistance(fish: Fish, food: Food) {
    lips.copy(fish.mouth).multiplyScalar(fish.group.scale.x).applyEuler(fish.group.rotation);
    lips.x += (fish.position.x - food.position.x) * this.channelWidth;
    lips.y += fish.position.y - food.position.y;
    lips.z += fish.position.z - food.position.z;
    return lips.length();
  }

  private chooseDiners(dt: number) {
    let active = 0,
      occupiedSide = 0;
    for (const fish of this.fish) {
      fish.bite = Math.max(0, fish.bite - dt);
      if (!fish.pursuit) continue;
      if (!this.food.includes(fish.pursuit.food) || fish.pursuit.until < this.elapsed) {
        fish.pursuit = undefined;
        fish.bite = 0.32;
      } else {
        occupiedSide = Math.sign(Math.cos(fish.pursuit.yaw));
        active++;
      }
    }
    // Reserve a morsel through the entire approach. A small number of
    // diners keeps the bites visible and the rest of the tank swimming.
    while (active < 2 && active < this.food.length) {
      let best = Infinity,
        diner: Fish | undefined,
        meal: Food | undefined;
      for (const food of this.food) {
        if (food.position.y < -1.95 || this.fish.some((f) => f.pursuit?.food === food)) continue;
        for (const fish of this.fish) {
          if (fish.pursuit || fish.bite > 0 || fish.position.distanceTo(food.position) > 5.5) continue;
          const distance = this.mouthDistance(fish, food);
          const dx = (food.position.x - fish.position.x) * this.channelWidth;
          // Prefer an unobscured path with the fish in profile and approach
          // the second pellet from the other side of the meal if possible.
          const sameSide = occupiedSide === Math.sign(dx);
          const score =
            distance / (0.5 + fish.cruiseSpeed) +
            (sameSide ? 1.8 : 0) +
            1.4 * Math.max(0, fish.group.scale.x - Math.abs(dx));
          if (score < best) {
            best = score;
            diner = fish;
            meal = food;
          }
        }
      }
      if (!meal || !diner) break;
      delta.subVectors(meal.position, diner.position);
      delta.y -=
        SINK_RATE *
        Math.max(0, (delta.length() - diner.size * diner.mouth.length()) / (diner.cruiseSpeed * 1.8));
      delta.x *= this.channelWidth;
      // Arc in from depth, finishing side-on. Face outward near the glass
      // so the body can fit behind the mouth even on a narrow phone.
      occupiedSide = Math.abs(meal.position.x) > 4.1 ? Math.sign(meal.position.x) : Math.sign(delta.x) || 1;
      const yaw =
        (occupiedSide < 0 ? Math.PI : 0) -
        occupiedSide * clamp(Math.atan2(delta.z, Math.abs(delta.x)), -0.34, 0.54);
      const pitch = clamp(Math.atan2(delta.y, Math.hypot(delta.x, delta.z)), -0.77, 0.77);
      diner.pursuit = { food: meal, yaw, pitch, align: 0, until: this.elapsed + 9 };
      active++;
    }
  }

  private updateFish(deltaSeconds: number) {
    this.chooseDiners(deltaSeconds);
    for (const fish of this.fish) {
      fish.targetTimer -= deltaSeconds;
      if (fish.school) {
        const t = this.elapsed * 0.13 + fish.school.phase;
        fish.target
          .set(Math.sin(t + 0.37) * 4.3, 1.43 + Math.cos(t * 1.6) * 0.89, -1.2 + Math.cos(t))
          .add(fish.school.offset);
      } else if (fish.targetTimer <= 0 || fish.position.distanceTo(fish.target) < 0.65) {
        fish.target.copy(this.chooseTarget(fish.position));
        fish.targetTimer = 5 + this.random() * 7;
      }
      const push = Math.sin(this.elapsed * 1.62 + fish.phase);
      const pursuit = fish.pursuit;
      if (pursuit) {
        // Swim to the point where the *lips* intercept the sinking pellet.
        // Position is in tank units, orientation and jaw reach in world units.
        jawOffset.copy(fish.mouth).multiplyScalar(fish.group.scale.x);
        jawOffset.applyEuler(attackRotation.set(0, pursuit.yaw, pursuit.pitch, "YXZ"));
        jawOffset.x /= this.channelWidth;
        desiredVelocity.subVectors(pursuit.food.position, fish.position).sub(jawOffset);
        pursuit.align = clamp(1.7 - desiredVelocity.length() / fish.size, 0, 1);
        desiredVelocity.multiplyScalar(5.2).clampLength(0, fish.cruiseSpeed * 1.85);
        desiredVelocity.y -= SINK_RATE;
      } else {
        desiredVelocity.subVectors(fish.target, fish.position);
        desiredVelocity.y *= 0.65;
        desiredVelocity.normalize().multiplyScalar(fish.cruiseSpeed * (0.97 + push * 0.21));
      }
      separation.set(0, 0, 0);
      for (const other of this.fish) {
        if (fish === other) continue;
        delta.copy(fish.position).sub(other.position);
        const distance = delta.length();
        const spacing = (fish.size + other.size) * 0.67;
        if (distance < spacing && distance > 0.001)
          separation.addScaledVector(delta, ((spacing - distance) / (distance * spacing)) * 0.85);
        // At different depths the silhouettes can still eclipse one another.
        // Prefer a small vertical course correction to a head-on turn.
        if (!pursuit) {
          const dx = (delta.x * this.channelWidth) / this.fishScale;
          const dy = delta.y + 0.08 * delta.z;
          const overlap = 1 - Math.hypot(dx * 0.67, dy * 1.25) / spacing;
          if (overlap > 0) separation.y += Math.sign(dy) * overlap * 0.63;
        }
      }
      if (pursuit) separation.multiplyScalar(0.12);
      for (const obstacle of this.reef?.obstacles ?? []) {
        delta.copy(fish.position).sub(obstacle.center);
        const distance = delta.length(),
          margin = obstacle.radius + 0.16 + fish.size * 0.69;
        if (distance < margin && distance > 0.001)
          separation.addScaledVector(delta, ((margin - distance) / distance) * 1.8);
      }
      desiredVelocity.add(separation);
      // Soft walls turn fish before the boundaries; clamps guard large time steps.
      if (!pursuit)
        for (const axis of ["x", "y", "z"] as const) {
          const min = axis === "x" ? TANK.minX : axis === "y" ? TANK.minY : TANK.minZ;
          const max = axis === "x" ? TANK.maxX : axis === "y" ? TANK.maxY : TANK.maxZ;
          desiredVelocity[axis] +=
            Math.max(0, min + 0.65 - fish.position[axis]) * 1.4 -
            Math.max(0, fish.position[axis] - max + 0.65) * 1.4;
        }
      desiredVelocity.clampLength(0, fish.cruiseSpeed * (pursuit ? 1.95 : 1.35));
      fish.velocity.lerp(desiredVelocity, 1 - Math.exp(-deltaSeconds * (pursuit ? 7.8 : 1.65)));
      // A burst or crowded shoal can overpower steering. Cap just the
      // inward component so the fish slides around the rock at high speeds.
      for (const obstacle of this.reef?.obstacles ?? []) {
        delta.copy(fish.position).sub(obstacle.center);
        const clearance = delta.length() - obstacle.radius;
        if (clearance < 0.6) {
          delta.normalize();
          const approach = -fish.velocity.dot(delta);
          const limit = Math.max(0, clearance - 0.04) * 2;
          if (approach > limit) fish.velocity.addScaledVector(delta, approach - limit);
        }
      }
      fish.position.addScaledVector(fish.velocity, deltaSeconds);
      if (!pursuit)
        fish.position.y += Math.sin(this.elapsed * 1.25 + fish.phase) * deltaSeconds * fish.bobAmount;
      fish.position.clamp(tankMin, tankMax);
      let yaw = Math.atan2(-fish.velocity.z, fish.velocity.x * Math.sqrt(this.channelWidth));
      let pitch = clamp(
        Math.atan2(fish.velocity.y, Math.hypot(fish.velocity.x, fish.velocity.z)),
        -0.45,
        0.45,
      );
      if (pursuit) {
        const align = pursuit.align;
        yaw = lerpAngle(yaw, pursuit.yaw, align);
        pitch += (pursuit.pitch - pitch) * align;
      }
      const previousYaw = fish.group.rotation.y;
      const turn = 1 - Math.exp(-deltaSeconds * (pursuit ? 5.6 : 3.6));
      fish.group.rotation.y = lerpAngle(previousYaw, yaw, turn);
      fish.group.rotation.z += (pitch - fish.group.rotation.z) * turn;
      const yawRate = (fish.group.rotation.y - previousYaw) / Math.max(deltaSeconds, 0.001);
      fish.group.rotation.x +=
        (clamp(yawRate * 0.13, -0.22, 0.22) - fish.group.rotation.x) * Math.min(1, deltaSeconds * 2);
      this.placeFish(fish);
      // Integrate phase continuously through bursts, glides and feeding.
      const speed = fish.velocity.length() / fish.cruiseSpeed;
      const effort = 0.64 + speed * 0.29 + push * 0.22;
      fish.beat.x = this.elapsed;
      fish.beat.y += deltaSeconds * fish.tailSpeed * effort;
      fish.beat.z = 0.155 * effort;
      const stroke = fish.beat.y;
      fish.tail.rotation.y = Math.sin(stroke - 2.4) * 0.39 * effort;
      fish.tail.rotation.z = Math.cos(stroke * 0.5) * 0.036;
      for (const fin of fish.fins) {
        const side = fin.name.endsWith("R") ? -1 : 1;
        const pectoral = fin.name.startsWith("FinPectoral");
        fin.rotation.y =
          (Math.sin(this.elapsed * fish.finSpeed * (pectoral ? 1.92 : 1) + fish.phase) *
            (pectoral ? 0.34 : 0.048) +
            (pectoral ? 0.13 : 0)) *
          side;
        fin.rotation.x = Math.cos(stroke * 0.45) * 0.06 * side;
      }
      let gape = 0;
      if (pursuit) {
        const distance = this.mouthDistance(fish, pursuit.food);
        gape = clamp(1 - distance / 0.25, 0, 1);
        if (distance <= PELLET_RADIUS + 0.02 * fish.group.scale.x) {
          this.food.splice(this.food.indexOf(pursuit.food), 1);
          fish.pursuit = undefined;
          fish.bite = 0.85;
          fish.targetTimer = 0;
        }
      }
      if (fish.jaw) {
        const inhale = Math.max(gape, clamp((fish.bite - 0.62) / 0.23, 0, 1));
        fish.jaw.scale.y = 1 + 0.09 * Math.sin(this.elapsed * 3.5 + fish.phase) + 0.81 * inhale;
      }
    }
  }

  private createBubble(y?: number): Bubble {
    const emitter = this.random() > 0.46 ? 5.48 : -3.68;
    return {
      x: emitter + (this.random() - 0.5) * 0.55,
      y: y ?? -2.2 + this.random() * 5,
      z: 0.16 + this.random() * 0.65,
      rise: 0.38 + this.random() * 0.55,
      scale: 0.42 + this.random() * 1.05,
      phase: this.random() * Math.PI * 2,
    };
  }

  private updateBubbles(deltaSeconds: number) {
    for (const bubble of this.bubbles) {
      bubble.y += bubble.rise * deltaSeconds;
      if (bubble.y > 6.8) {
        Object.assign(bubble, this.createBubble(-2.25 - this.random() * 0.45));
      }
    }
    this.syncBubbles();
  }

  private syncBubbles() {
    if (!this.bubbleMesh) return;
    for (let index = 0; index < this.bubbles.length; index += 1) {
      const bubble = this.bubbles[index];
      const wobble = Math.sin(this.elapsed * 1.7 + bubble.phase) * 0.11;
      instanceHelper.position.set((bubble.x + wobble) * this.channelWidth, bubble.y, bubble.z);
      instanceHelper.quaternion.identity();
      instanceHelper.scale.setScalar(bubble.scale);
      instanceHelper.updateMatrix();
      this.bubbleMesh.setMatrixAt(index, instanceHelper.matrix);
    }
    this.bubbleMesh.count = this.bubbles.length;
    this.bubbleMesh.instanceMatrix.needsUpdate = true;
  }

  private disposeFishTemplates() {
    this.templateGeneration += 1;
    for (const model of this.fishTemplates.values()) disposeObject(model);
    this.fishTemplates.clear();
    this.fishLoadPromise = undefined;
  }

  private disposeScene() {
    if (!this.scene) return;
    disposeObject(this.scene);
    this.scene.clear();
  }
}

export function registerFishTank() {
  if (
    typeof window === "undefined" ||
    typeof customElements === "undefined" ||
    customElements.get(TAG_NAME)
  ) {
    return;
  }
  customElements.define(TAG_NAME, FishTankElement);
}

declare global {
  interface HTMLElementTagNameMap {
    "fish-tank": FishTankElement;
  }
}
