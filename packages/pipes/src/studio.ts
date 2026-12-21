import {
  AdditiveBlending,
  Data3DTexture,
  InstancedMesh,
  LinearFilter,
  Mesh,
  PlaneGeometry,
  RedFormat,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
  Vector4,
} from "three";

// A coarse density field for soft contact shadows. Add two samples per finished
// piece. It stays fixed in sculpture space, independent of the camera and DPR.
const SIZE = 32;
const SPAN = 12;
export class LightField {
  private cells = new Uint8Array(SIZE ** 3);
  readonly texture = new Data3DTexture(this.cells, SIZE, SIZE, SIZE);

  constructor() {
    this.texture.format = RedFormat;
    this.texture.minFilter = this.texture.magFilter = LinearFilter;
    this.clear();
  }

  clear() {
    this.cells.fill(0);
    this.texture.needsUpdate = true;
  }

  add(point: Vector3) {
    const scale = SIZE / SPAN;
    const x = point.x * scale + (SIZE - 1) / 2;
    const y = point.y * scale + (SIZE - 1) / 2;
    const z = point.z * scale + (SIZE - 1) / 2;
    for (let k = Math.floor(z) - 2; k <= z + 3; k++) {
      for (let j = Math.floor(y) - 2; j <= y + 3; j++) {
        for (let i = Math.floor(x) - 2; i <= x + 3; i++) {
          const d2 = (x - i) ** 2 + (y - j) ** 2 + (z - k) ** 2;
          const index = i + SIZE * (j + SIZE * k);
          this.cells[index] = Math.min(
            255,
            this.cells[index] + 110 * Math.exp(-0.8 * d2),
          );
        }
      }
    }
    this.texture.needsUpdate = true;
  }
}

export function studio() {
  const field = new LightField();
  const pitch = { value: new Vector3(1, 1, 1) };
  const front = { value: 0 };
  const tip = { value: new Vector3() };
  const light = { value: new Vector3() };
  const lockAge = { value: -10 };
  const lockPoint = { value: new Vector3() };
  const tipB = { value: new Vector3() };
  const lightB = { value: new Vector3() };
  const circuitLength = { value: 0 };
  const wave = { value: new Vector4() };

  function surface(part: "TUBE" | "BAND" | "LENS") {
    return new ShaderMaterial({
      defines: { [part]: 1 },
      lights: true,
      fog: true,
      uniforms: {
        ...UniformsUtils.merge([UniformsLib.lights, UniformsLib.fog]),
        field: { value: field.texture },
        front,
        tip,
        light,
        pitch,
        lockAge,
        tipB,
        lightB,
        circuitLength,
        wave,
      },
      vertexShader: /* glsl */ `
        #include <fog_pars_vertex>
        uniform float front;
        uniform float circuitLength;
        uniform vec4 wave;
        uniform vec3 pitch;
        varying vec3 world, surfaceNormal, paint;
        varying vec2 local;
        varying float signalDistance;
        #ifdef TUBE
          attribute vec4 run;
        #endif
        void main() {
          vec3 p = position;
          vec3 n = normal;
          mat3 frame = mat3(instanceMatrix);
          local = vec2(uv.x, position.y);
          signalDistance = 1000.;
          #ifdef TUBE
            // Sweep the cross-section up to the cutting plane, rotating its
            // normal through the bend. Both ends meet their neighbors tangentially.
            float id = float(gl_InstanceID);
            if (circuitLength > 0. && run.z == run.w) {
              gl_Position = vec4(2.,2.,2.,1.);
              return;
            }
            float t = circuitLength > 0. ? mix(run.z, run.w, uv.y) : uv.y * clamp(front - id, 0., 1.);
            float a = t * 1.570796327;
            vec2 radial = vec2(cos(a), -sin(a));
            vec2 center = run.x > 0. ? vec2(.5, -.5) - .5 * radial :
              vec2(0., run.y == 0. ? t * .5 : t - .5);
            // Space the knots to fill wide and tall stages. Scale the
            // centerline only, keeping each section circular and normal to it.
            vec3 core = (instanceMatrix * vec4(center, 0., 1.)).xyz;
            if (run.x > 0.) {
              vec2 axes = vec2(length(instanceMatrix[0].xyz * pitch), length(instanceMatrix[1].xyz * pitch));
              radial = normalize(radial / axes);
              n.xy = n.x * radial;
              p.xy = p.x * radial;
            } else {
              p.y = 0.;
            }
            if (run.y == 0.) p *= min(1., (front - id) * 1.75);
            world = core * pitch + mat3(instanceMatrix) * p;
            local = vec2(id + t, run.y + t);
            if (circuitLength > 0.) {
              float d = mod(local.x - wave.x + circuitLength, circuitLength);
              if (d <= wave.z) signalDistance = d;
              else if (circuitLength - d <= wave.y) signalDistance = circuitLength - d;
            }
          #else
            #ifdef LENS
              p.y += .119 / .32;
            #endif
            world = pitch * instanceMatrix[3].xyz + mat3(instanceMatrix) * p;
          #endif
          surfaceNormal = frame * (n / vec3(dot(frame[0],frame[0]),
            dot(frame[1],frame[1]), dot(frame[2],frame[2])));
          paint = instanceColor;
          vec4 mvPosition = viewMatrix * vec4(world, 1.);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <fog_pars_fragment>
        uniform highp sampler3D field;
        uniform vec3 ambientLightColor, tip, light, tipB, lightB;
        uniform float circuitLength;
        uniform vec4 wave;
        uniform float front;
        uniform float lockAge;
        uniform vec3 pitch;
        varying vec3 world, surfaceNormal, paint;
        varying vec2 local;
        varying float signalDistance;

        float density(vec3 p) {
          return texture(field, .5 + p / pitch / ${SPAN.toFixed(1)}).r;
        }
        // Long overhead softboxes and a narrower, cool edge strip.
        float strip(float x, float width, float blur) {
          return 1. - smoothstep(width, width + blur + fwidth(x), abs(x));
        }

        void main() {
          vec3 N = normalize(surfaceNormal);
          vec3 V = normalize(cameraPosition - world);
          vec3 R = reflect(-V, N);
          vec3 L = normalize(vec3(-.42, .85, .5));
          float cavity = density(world + N * .42);
          float shade = density(world + N * .22 + L * .7)
                      + density(world + N * .28 + L * 1.55) * .66;
          float ao = exp(-2.6 * cavity);
          float key = exp(-3.5 * shade);
          float diffuse = max(.0, dot(N, L) * .78 + .22);
          float fresnel = pow(1. - clamp(dot(V,N), 0., 1.), 3.);
          vec3 reflected = mat3(viewMatrix) * R;
          float top = dot(reflected, normalize(vec3(-.42, .94, .28)));
          float edge = dot(reflected, normalize(vec3(.82, .24, -.6)));
          float ceiling = smoothstep(.55,.97,top);
          float left = smoothstep(.87,.99,-reflected.x);
          vec3 env = vec3(1., .94, .82) * key * (
              smoothstep(.968,.99,top) * 2.45 + ceiling * .55
            + strip(reflected.y - .735, .008, .028) * smoothstep(-.65,.35,reflected.z) * .97);
          env += vec3(.39,.6,1.) * (smoothstep(.85,.99,edge) * 1.3 + left * .97
            + strip(reflected.y + .65, .004, .06) * .31);
          env += vec3(.62, .77, 1.) * fresnel * 1.15;
          env += vec3(.37,.66,.98) * smoothstep(.73,.96,-reflected.z);

          vec3 color = paint * (ambientLightColor * (.28 + .18 * N.y)
            + key * diffuse * 1.45 + .1 * max(0., -N.y));
          color *= .48 + .55 * max(.0, dot(N,V));
          color += env * (.19 + paint * .51);
          #ifdef TUBE
            // Double pinstripes either side of the compression bands.
            float seam = abs(mod(local.y + 2., 4.) - 2.);
            float mark = strip(seam - .21, .018, .006) + strip(seam - .29, .006, .004);
            color *= 1. - .55 * (1. - smoothstep(.06,.18,seam));
            color = mix(color, color * .52 + vec3(.56,.7,.73) * (.28 + diffuse * key),
              mark * .72);
            if (circuitLength == 0.) {
              float pulse = abs(mod(local.x - front * 1.86 + 13., 26.) - 13.);
              float heat = exp(-4. * abs(front - local.x - .24));
              color += (paint * 1.6 + .32) * heat;
              color += (paint + .05) * .7 * exp(-2.2 * pulse);
            }
          #endif
          #ifdef BAND
            float h = abs(local.y);
            float groove = strip(h - .047, .008, .004);
            float contact = strip(h, .012, .005);
            vec3 metal = mix(vec3(.12,.16,.21), vec3(.65,.72,.85), smoothstep(.05,.062,h));
            color = metal * (.06 + .44 * diffuse * key + env * 1.6);
            color *= 1. - .91 * groove;
            float teeth = smoothstep(.2,.35,abs(fract(local.x * 16.) - .5));
            color += (paint * 1.6 + .25) * contact * (.35 + .65 * teeth);
          #endif
          #ifdef LENS
            float radius = abs(local.y) / .285;
            color = paint * (.013 + .18 * radius) + env * .14;
            color += (.25 + paint * 2.) * strip(radius - .76, .027, .025);
            color += paint * 1.3 * smoothstep(.96,.985,radius);
          #endif
          vec3 toTip = tip * pitch - world;
          color *= ao;
          #ifdef TUBE
            if (lockAge >= 0. && lockAge < 5.5 && signalDistance < 500.) {
              float d = (signalDistance - lockAge * wave.w) / max(1., wave.w * .095);
              vec3 charge = vec3(1.,.85,.54) * 2.4 * exp(-4. * abs(d))
                          + (paint + .04) * 1.7 * exp(-1.45 * abs(d + .55));
              color += charge * (1. - smoothstep(5.,5.5,lockAge));
            }
          #endif
          vec3 toB = tipB * pitch - world;
          color += lightB * (.2 + .65 * max(0.,dot(N, normalize(toB)))) /
            (1. + dot(toB,toB) * 7.);
          color += light * (.2 + .65 * max(0.,dot(N, normalize(toTip)))) /
            (1. + dot(toTip,toTip) * 7.);
          // Keep the silhouette legible while pushing the far tangle into ink.
          float depth = smoothstep(11., 22.5, vFogDepth);
          color = mix(color, vec3(.012,.018,.055), depth * .875);
          gl_FragColor = vec4(color, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }
      `,
    });
  }

  const backdrop = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      depthWrite: false,
      vertexShader: /* glsl */ `
      varying vec2 screen;
      void main(){
        screen = position.xy;
        gl_Position = vec4(screen, 1., 1.);
      }
    `,
      fragmentShader: /* glsl */ `
      varying vec2 screen;
      void main(){
        vec2 p = screen;
        vec3 ink = vec3(.014,.019,.043);
        ink += vec3(.025,.076,.128) * exp(-1.8 * dot(p,p));
        ink += vec3(.043,.074,.16) * exp(-2.2 * length(p + vec2(.48,-.44)));
        ink += vec3(.105,.03,.09) * exp(-2.4 * length(p + vec2(-.55,.32)));
        float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.005837))));
        gl_FragColor = vec4(ink + (grain - .5) * .014, 1.);
      }
    `,
    }),
  );
  backdrop.renderOrder = -1;
  backdrop.frustumCulled = false;

  const glow = new InstancedMesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      uniforms: { tip, light, tipB, lightB, pitch },
      vertexShader: /* glsl */ `
      uniform vec3 tip, light, tipB, lightB, pitch;
      varying vec3 tint;
      varying vec2 disc;
      void main(){
        disc = position.xy;
        bool second = gl_InstanceID >= 1;
        tint = second ? lightB : light;
        vec4 center = viewMatrix * vec4((second ? tipB : tip) * pitch, 1.);
        center.xyz += vec3(disc * 1.32, .35);
        gl_Position = projectionMatrix * center;
      }
    `,
      fragmentShader: /* glsl */ `
      varying vec3 tint;
      varying vec2 disc;
      void main(){
        float d = dot(disc,disc);
        float flare = exp(-45. * abs(disc.y) - 4. * abs(disc.x));
        gl_FragColor = vec4(tint, exp(-6. * d) * .46 + exp(-34. * d) * .41 + .42 * flare);
      }
    `,
    }),
    2,
  );
  glow.frustumCulled = false;

  const flash = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      uniforms: { lockAge, lockPoint, pitch },
      vertexShader: /* glsl */ `
        uniform vec3 lockPoint, pitch;
        varying vec2 disc;
        void main(){
          disc = position.xy;
          vec4 center = viewMatrix * vec4(lockPoint * pitch, 1.);
          center.xyz += vec3(disc * 1.75, .26);
          gl_Position = projectionMatrix * center;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float lockAge;
        varying vec2 disc;
        void main(){
          float t = lockAge / 1.2;
          float r = length(disc);
          float wave = .12 + .78 * (1. - (1. - t) * (1. - t));
          float ring = exp(-70. * abs(r - wave));
          float flare = exp(-7. * r * r) + exp(-4. * abs(disc.x) - 52. * abs(disc.y));
          gl_FragColor = vec4(vec3(1.,.73,.32), (ring * .84 + flare * 2.4 * exp(-4. * t)) * (1. - t));
        }
      `,
    }),
  );
  flash.frustumCulled = false;

  function setLockAge(seconds: number) {
    lockAge.value = seconds;
    flash.visible = seconds >= 0 && seconds < 1.2;
  }

  // Brief hot flecks around the weld. The same growth clock drives every
  // effect, so a pause or reduced motion also freezes the light and particles.
  const sparks = new InstancedMesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      uniforms: { front, tip, light, tipB, lightB, pitch },
      vertexShader: /* glsl */ `
      uniform vec3 tip, light, tipB, lightB, pitch;
      varying vec3 tint;
      uniform float front;
      varying float intensity;
      varying vec2 disc;
      void main(){
        float id = float(gl_InstanceID);
        float t = fract(front * 1.63 + id * .618);
        float a = id * 2.4 + floor(front * 1.63 + id * .618) * 2.1;
        vec2 ray = vec2(cos(a), sin(a));
        bool second = gl_InstanceID >= 24;
        tint = second ? lightB : light;
        vec4 center = viewMatrix * vec4((second ? tipB : tip) * pitch, 1.);
        center.xy += ray * (.27 + t * (.45 + .3 * fract(id * .33)));
        center.y -= .28 * t * t;
        float size = (1. - t * .72);
        center.xy += size * (position.x * ray * .061 + position.y * vec2(-ray.y, ray.x) * .021);
        center.z += .16;
        intensity = 1. - t;
        disc = position.xy;
        gl_Position = projectionMatrix * center;
      }
    `,
      fragmentShader: /* glsl */ `
      varying vec2 disc;
      varying float intensity;
      varying vec3 tint;
      void main(){
        gl_FragColor = vec4(tint * 1.7, intensity * (1. - smoothstep(.1, 1., dot(disc,disc))));
      }
    `,
    }),
    48,
  );
  sparks.frustumCulled = false;

  return {
    field,
    front,
    tip,
    light,
    pitch,
    surface,
    backdrop,
    glow,
    sparks,
    setLockAge,
    lockAge,
    lockPoint,
    tipB,
    lightB,
    circuitLength,
    wave,
    flash,
  };
}
