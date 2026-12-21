import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
} from "three";

export type Tide = { value: number };

/** Project the same wave pattern through the fish, corals and sand. */
export const caustics = `
  float caustic(vec3 p, float time) {
    vec2 q = (p.xz + p.y * vec2(0.37, -0.28)) * 3.5;
    vec3 v = vec3(q, time * 0.34);
    mat3 spin = mat3(-0.8,0.6,0., -0.36,-0.48,0.8, 0.48,0.64,0.6);
    v += 0.85 * sin(v.yzx * 1.33 + v.zxy * 0.43);
    v = spin * v;
    v += 0.63 * sin(v.yzx * 2.0 - v.zxy);
    v = spin * v;
    vec3 folds = abs(sin(1.5 * v + sin(v.zxy * 2.1)));
    float line = min(folds.x, min(folds.y, folds.z));
    return 0.09 / (0.09 + line * line * 9.0);
  }
`;

const noise = `
  float hash(vec2 p) {
    vec3 h = fract(p.xyx * vec3(0.1031,0.1030,0.0973));
    h += dot(h, h.yzx + 33.33);
    return fract((h.x + h.y) * h.z);
  }
  float noise(vec2 p) {
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 i = floor(p);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
               mix(hash(i + vec2(0,1)), hash(i + 1.), f.x), f.y);
  }
`;

const backdrop = `
  uniform float time;
  varying vec2 vUv;
  uniform mat4 projectionMatrix;
  ${noise}
  void main() {
    vec2 uv = vUv;
    float depth = 1.0 - uv.y;
    float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
    float x = (uv.x - 0.5) * min(aspect, 2.4);
    float source = x + 0.19 * min(aspect, 1.8);
    // Refracted sunlight fans out from a small opening above the reef.
    float beam = (source - 0.44 * depth) / (0.72 + depth * 0.75);
    float pool = exp(-beam * beam * 2.8);
    float wide = noise(vec2(beam * 8., time * 0.11));
    float fine = noise(vec2(beam * 37., time * 0.17 + 15.));
    float streaks = noise(vec2(beam * 104., time * 0.23));
    float rays = wide * 0.85 + fine * 0.4 + streaks * 0.16;
    vec3 deep = vec3(0.012,0.081,0.229);
    vec3 color = mix(deep, vec3(0.0,0.51,0.66), exp(-depth * 3.1));
    color += vec3(0.0,0.30,0.35) * exp(-depth * 1.7 - x*x*1.5);
    color += vec3(0.26,0.56,0.47) * pool * exp(-depth * 2.3) * (rays * rays - 0.25);
    color += vec3(0.008,0.16,0.19) * (rays - 0.46) * (1.0 - depth);
    float sunlight = exp(-source * source * 9. - depth * 7.4);
    color += vec3(0.68,0.34,0.22) * sunlight;

    // The underside of the surface foreshortens and dissolves into the blue.
    if (depth < 0.29) {
      vec2 st = vec2(x * 4.7, 4.9) / (0.35 - depth);
      float swell = noise(st * 0.63 + time * vec2(-0.14,0.24));
      st += swell * 1.7;
      float wave = noise(st + vec2(time * 0.34,0.)) * 0.58
                 + noise(st * 2.3 - time * 0.37) * 0.29
                 + noise(st * 5.4 + time * 0.29) * 0.13;
      float light = smoothstep(0.46,0.74,wave) + 0.7 * smoothstep(0.61,0.75,wave);
      vec3 glaze = vec3(0.22,0.34,0.31) * (light - 0.6)
                 + vec3(0.52,0.44,0.36) * light * (sunlight + 0.14);
      color += glaze * (1.0 - smoothstep(0.0,0.23,depth));
    }
    float dither = (hash(gl_FragCoord.xy) - 0.5) / 190.;
    gl_FragColor = vec4(color + dither,1.);
  }`;

export function sandHeight(x: number, z: number) {
  return -2.65 + Math.sin(x * 0.58 + z * 0.33) * 0.09 + Math.sin(z * 3 + x * 0.45) * 0.025;
}

export function addWater(scene: Scene, time: Tide, width: Tide, random: () => number) {
  const sky = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: { time },
      vertexShader: `varying vec2 vUv; void main() {
      vUv = uv; gl_Position = vec4(position.xy,1.,1.);
    }`,
      fragmentShader: backdrop,
      depthWrite: false,
    }),
  );
  sky.frustumCulled = false;
  // Draw last among opaque surfaces so the GPU can skip hidden water pixels.
  sky.renderOrder = 1;
  scene.add(sky);

  const ground = new PlaneGeometry(56, 32, 60, 64);
  ground.rotateX(-Math.PI / 2);
  ground.translate(0, 0, -7);
  const vertices = ground.getAttribute("position");
  for (let i = 0; i < vertices.count; i++) {
    vertices.setY(i, sandHeight(vertices.getX(i), vertices.getZ(i)));
  }
  scene.add(
    new Mesh(
      ground,
      new ShaderMaterial({
        uniforms: { time, width },
        vertexShader: `varying vec3 p; void main() {
      p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`,
        fragmentShader: `
      varying vec3 p;
      uniform float time;
      uniform float width;
      ${noise}
      ${caustics}
      void main() {
        float x = p.x / width;
        float z = p.z;
        vec2 q = p.xz;
        float grain = hash(gl_FragCoord.xy) - 0.5;
        float dunes = noise(q * 1.8);
        float r = z * 18. + sin(p.x * 1.9 + z) * 1.8 + 3. * dunes;
        float ripple = (sin(r) + 0.52 * cos(r*2.)) * smoothstep(-5., 2., z);
        float pool = exp(-0.078 * pow(abs(x - 0.55*sin(z)), 2.) - 0.04 * (z-1.) * (z-1.));
        float shade = smoothstep(0.02, 0.95, pool + dunes * 0.19 - 0.11);
        float bands = noise(q * 0.55 + vec2(time*0.08,0.));
        float light = caustic(p,time);
        vec3 color = mix(vec3(0.019,0.18,0.30),vec3(0.75,0.83,0.72), shade);
        color *= 0.82 + bands * 0.25 + grain * 0.085 + ripple * 0.037;
        color += vec3(0.80,1.,0.92) * (0.06 + 0.175 * shade) * light * (0.4 + bands);
        color = mix(color, vec3(0.015,0.28,0.43),smoothstep(2.,14.,-z));
        gl_FragColor = vec4(color, 1.0);
      }`,
      }),
    ),
  );

  const count = 560;
  const positions = new Float32Array(count * 3),
    phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions.set([(random() - 0.5) * 21, -2.55 + random() * 9, -9 + random() * 15], i * 3);
    phases[i] = random() * Math.PI * 2;
  }
  const dust = new BufferGeometry();
  dust.setAttribute("position", new Float32BufferAttribute(positions, 3));
  dust.setAttribute("phase", new Float32BufferAttribute(phases, 1));
  scene.add(
    new Points(
      dust,
      new ShaderMaterial({
        uniforms: { time },
        vertexShader: `uniform float time; attribute float phase; varying float fade;
      void main() {
        vec3 p = position;
        p.x += sin(time * 0.21 + phase) * 0.65;
        p.y += cos(time * 0.24 + phase + p.x) * 0.28;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((36. + 18.*sin(phase)) / -mv.z, 1.0, 7.0);
        fade = 0.31 + 0.23 * sin(time * 0.64 + phase + p.y);
      }`,
        fragmentShader: `varying float fade; void main() {
      float d = length(gl_PointCoord - 0.5);
      gl_FragColor = vec4(0.73,1.,0.98, (1.0 - smoothstep(0.,0.5,d)) * fade);
    }`,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    ),
  );
}
