import { MeshStandardMaterial, Object3D, Vector3 } from "three";
import { caustics } from "./water.js";

/** Bind every part of a fish to one travelling body wave, in addition to
 * its own local fin pivot. Work in the fish's moving frame so the membranes
 * and markings stay attached through a turn. */
export function bindSwim(material: MeshStandardMaterial, root: Object3D, beat: Vector3, markings: number) {
  const scales = material.name.endsWith("Scales");
  material.customProgramCacheKey = () => (scales ? "scales" : "fins");
  material.onBeforeCompile = (shader) => {
    shader.uniforms.markings = { value: markings };
    shader.uniforms.beat = { value: beat };
    shader.uniforms.fish = { value: root.matrixWorld };
    shader.vertexShader =
      `
      uniform vec3 beat;
      uniform mat4 fish;
      varying vec3 reefPoint, localPoint;
    ` +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      vec4 world = modelMatrix * vec4(transformed,1.);
      float x = dot(world.xyz - fish[3].xyz, fish[0].xyz) / dot(fish[0].xyz, fish[0].xyz);
      float bend = smoothstep(0.,1.7,0.42-x);
      world.xyz += fish[2].xyz * (bend * beat.z * sin(beat.y + x * 2.8));
      reefPoint = world.xyz;
      localPoint = position;
      vec4 mvPosition = viewMatrix * world;
      gl_Position = projectionMatrix * mvPosition;
    `,
      );
    shader.fragmentShader =
      `
      uniform vec3 beat;
      varying vec3 reefPoint, localPoint;
      uniform float markings;
      ${caustics}
    ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
          #include <color_fragment>
          ${
            scales
              ? `
            // Follow the painted flank and leave the head, ink and pale bars clear.
            vec2 uv = localPoint.xy;
            float mask = 1. - smoothstep(0.32,0.49,uv.x);
            float chroma = max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b)
              - min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b);
            mask *= smoothstep(0.10,0.36,chroma);
            if (markings == 1.) {
              vec2 cell = vec2(uv.x*7.,uv.y*8.);
              cell.x += floor(cell.y)*0.5;
              float spots = 1. - smoothstep(0.115,0.21,length(fract(cell)-0.5));
              diffuseColor.rgb = mix(diffuseColor.rgb,vec3(1.,0.91,0.54),mask*spots*0.82);
            } else if (markings == 2.) {
              float stripe = abs(uv.y + 0.03 - 0.07*cos(uv.x*4.));
              diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.84,1.,1.),mask*(1.-smoothstep(0.019,0.038,stripe))*0.89);
            } else if (markings == 3.) {
              float bars = cos(uv.x*22. + 3.*uv.y - 4.*uv.y*uv.y);
              diffuseColor.rgb *= 1. - mask * smoothstep(0.48,0.83,bars)*0.61;
            }
          `
              : ""
          }
        `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      float top = max(0.,normal.y * 0.84 + normal.z * 0.26);
      float web = caustic(reefPoint,beat.x);
      float rim = pow(1.0 - clamp(dot(normal,normalize(vViewPosition)),0.,1.), 2.);
      outgoingLight *= vec3(1.18,1.06,1.1) + 0.6*top*web;
      outgoingLight += vec3(0.10,0.37,0.56)*rim*(0.24+top);
      ${
        scales
          ? `
        // Offset every other row of scale highlights. Fade below a pixel.
        vec2 cell = localPoint.xy * vec2(20.,25.);
        float focus = 1. - smoothstep(0.32,0.78,length(fwidth(cell)));
        cell.x += 0.5*mod(floor(cell.y),2.);
        float arc = length(fract(cell)-vec2(0.92,0.5));
        float sheen = (1. - smoothstep(0.02,0.20,abs(arc-0.61))) * focus;
        outgoingLight += vec3(0.28,0.62,0.72)*sheen*(0.07+rim)*top;
      `
          : ""
      }
      #include <opaque_fragment>
    `,
        )
        .replace(
          "#include <colorspace_fragment>",
          `
      #include <colorspace_fragment>
      float depth = smoothstep(0.3,5.3,-reefPoint.z);
      gl_FragColor.rgb = mix(gl_FragColor.rgb,vec3(0.01,0.46,0.63),depth*0.46);
    `,
        );
  };
}
