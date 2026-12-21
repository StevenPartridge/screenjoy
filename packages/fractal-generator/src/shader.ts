export const VERTEX_SHADER: string = `
  attribute vec2 a_position;

  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

export const FRAGMENT_SHADER: string = `
  precision highp float;

  uniform vec2 u_resolution;
  uniform vec2 u_center;
  uniform vec2 u_julia;
  uniform vec2 u_axis;
  uniform vec2 u_focus;
  uniform float u_mode;
  uniform vec4 u_linear;
  uniform vec4 u_cubic;
  uniform vec4 u_prefix;
  uniform float u_phase;
  uniform vec3 u_mid;
  uniform vec3 u_light;
  uniform vec3 u_fire;

  const float TAU = 6.283185307;
  const vec3 ink = vec3(0.009, 0.012, 0.041);

  vec2 product(vec2 a, vec2 b) {
    return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
  }

  // A continuous enamel ramp. Keep the hot end narrow so that the
  // warm ridges read as veins of metal against deeper, cooler stone.
  vec3 enamel(float t) {
    float a = 0.5 - 0.5 * cos(TAU * t);
    vec3 mineral = mix(ink, u_mid, smoothstep(0.04, 0.44, a));
    mineral = mix(mineral, u_light, smoothstep(0.39, 0.83, a));
    mineral = mix(mineral, u_fire, smoothstep(0.82, 0.96, a));
    return mix(mineral, vec3(1.0, 0.88, 0.59), smoothstep(0.96, 1.0, a));
  }

  void main() {
    bool julia = u_mode == 1.0;
    bool ship = u_mode == 2.0;
    float scale = length(u_axis);
    vec2 uv = (2.0 * gl_FragCoord.xy - u_resolution) / min(u_resolution.x, u_resolution.y);
    vec2 plane = uv - u_focus;
    if (ship) plane.y = -plane.y;
    vec2 p = u_center + product(u_axis, plane);
    vec2 z = julia ? p : vec2(0.0);
    vec2 c = julia ? u_julia : p;

    float skipped = u_prefix.y;
    vec2 slope = vec2(0.0);
    if (skipped > 0.0) {
      vec2 w = product(u_axis, plane) / u_prefix.x;
      vec2 a = u_linear.zw, b = u_cubic.xy, d = u_cubic.zw;
      z = u_linear.xy + product(w, a + product(w, b + product(w, d)));
      slope = (a + product(w, 2.0*b + product(w, 3.0*d))) / u_prefix.x;
    }

    // Differentiate the orbit along both axes. The fold in the Burning
    // Ship breaks complex differentiability, but its real Jacobian works.
    vec2 dx = julia ? vec2(1.0, 0.0) : slope;
    vec2 dy = vec2(-dx.y, dx.x);
    vec2 dc = julia ? vec2(0.0) : vec2(1.0, 0.0);
    float escape = 0.0;
    float radius2 = 0.0;
    float trap = u_prefix.z;
    float stripe = u_prefix.w;
    float facet = 0.0;
    float detail = 0.0;
    float pixel = 2.0 * scale / min(u_resolution.x, u_resolution.y);
    float footprint = 0.0;
    for (int i = 0; i < 180; i++) {
      float iteration = float(i) + 1.0 + skipped;
      if (iteration > 180.0) break;
      vec2 square = product(z, z);
      dx = 2.0 * product(z, dx) + dc;
      if (ship) {
        dy = 2.0 * product(z, dy);
        if (square.y < 0.0) {
          square.y = -square.y;
          dx.y = -dx.y;
          dy.y = -dy.y;
        }
        dy.y += 1.0;
      }
      z = square + c;
      radius2 = dot(z, z);
      trap = min(trap, radius2);
      // Average the third angular harmonic before escape. Taper the
      // weight to zero so changing the bailout iteration leaves no seam.
      vec2 w = z * inversesqrt(0.038 + radius2);
      float turn = w.y * (3.0 * w.x * w.x - w.y * w.y);
      stripe = mix(stripe, turn, 0.46 * (1.0 - smoothstep(0.6, 5.0, radius2)));

      // Record the last resolved scales before adjacent pixels diverge.
      // This also gives the finest branches a stable color in motion.
      float spread = pixel * sqrt(ship ? max(dot(dx, dx), dot(dy, dy)) : dot(dx, dx));
      float filterWidth = smoothstep(0.018, 0.17, spread);
      float weight = (1.0 - footprint) * filterWidth;
      detail += weight * (iteration + 2.6 * stripe);
      facet += weight * turn;
      footprint += weight;
      if (spread > 72.0 && radius2 < 256.0) break;
      if (radius2 > 256.0) {
        escape = iteration;
        break;
      }
    }

    float stone = log2(1.0 + 30.0 * sqrt(trap));
    float ring = 0.5 + 0.5 * cos(stone * 5.0 + TAU * u_phase);
    vec3 core = ink + (0.074 + 0.35 * ring * ring) * u_mid;
    core += 0.17 * u_light * pow(ring, 14.0);
    detail /= max(footprint, 0.0001);
    float gleam = 0.5 + 0.5 * cos(0.81 * detail + 1.2 * facet);
    vec3 lace = enamel(0.038 * detail + u_phase + 0.13 * facet);
    lace *= 0.24 + 0.53 * gleam;
    lace += (0.022 + 0.27 * pow(gleam, 10.0)) * u_light;
    float glint = 1.0 - abs(facet - 0.34);
    lace += vec3(1.0, 0.77, 0.44) * pow(max(0.0, glint), 8.0) * (0.14 + 0.31 * gleam);
    vec3 color = mix(core, lace, footprint);
    if (escape > 0.0) {
      float logR = 0.5 * log(radius2);
      float potential = escape - log2(logR);
      if (!ship) dy = vec2(-dx.y, dx.x);
      vec2 gradient = vec2(dot(z, dx), dot(z, dy));
      float g = max(1.0e-12, length(gradient));
      vec2 normal = product(gradient / g, vec2(u_axis.x, -u_axis.y) / scale);
      if (ship) normal.y = -normal.y;

      // Distance to the boundary in units of half the shorter frame axis.
      float d = radius2 * logR / (g * scale);
      float pixels = d * 0.5 * min(u_resolution.x, u_resolution.y);
      float relief = -log2(max(0.00001, d));
      float wave = 0.067 * potential + 0.065 * relief + u_phase + 0.27 * stripe;
      float flute = TAU * (0.52 * relief + 0.23 * potential + 1.52 * stripe);
      float ridge = 0.5 + 0.5 * cos(flute);
      vec3 base = enamel(wave);
      float key = clamp(dot(normal, vec2(-0.6, 0.8)), -1.0, 1.0);
      float bevel = 0.5 + 0.5 * sin(flute) * key;
      float rim = 0.5 + 0.5 * key;
      float luster = 0.5 + 0.5 * cos(flute * 2.0 + 0.43);
      float grain = 0.5 + 0.5 * cos(flute * 5.0 + 7.8 * stripe);
      float crisp = smoothstep(1.0, 9.0, pixels);
      vec3 surface = base * (0.095 + 0.78 * bevel + 0.24 * rim - 0.10 * grain * crisp);
      surface += u_light * (0.02 + 0.12 * ridge) * (1.0 - rim);
      surface += vec3(0.85, 0.95, 1.0) * pow(bevel, 7.0) * (0.24 + 0.81 * ridge);
      surface += crisp * (0.15 + 0.78 * rim) * vec3(1.0, 0.68, 0.31) * pow(ridge, 64.0);
      surface += smoothstep(7.0, 18.0, pixels) * (0.07 + 0.11 * bevel) * vec3(1.0, 0.78, 0.48) * pow(grain, 6.0);
      surface += (0.04 + 0.32 * rim) * u_light * pow(luster, 8.0) * crisp;
      color = mix(color, surface, smoothstep(0.32, 3.1, pixels));
    }

    vec2 edge = gl_FragCoord.xy / u_resolution - 0.5;
    color *= (1.35 - 1.18 * dot(edge, edge)) / (1.0 + 0.32 * color);
    gl_FragColor = vec4(color, 1.0);
  }
`;
