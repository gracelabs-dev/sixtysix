import { Color, DataTexture, MeshToonMaterial, NearestFilter, RedFormat, Vector3, type Material, type MeshToonMaterialParameters } from 'three'

/**
 * The runner's curved world: every vertex ahead of the camera drops by the
 * square of its distance (and drifts sideways a little), so the track rolls
 * away over a hill instead of running into a flat horizon. Done in the vertex
 * shader on top of three's own projection, so geometry stays straight on the
 * CPU (collisions, spawning) and only the picture bends.
 */

/** Bend per unit² of distance ahead (down) and sideways; animated by the scene. */
export const bend = { down: { value: 0.0016 }, side: { value: 0 } }

/** z behind which nothing bends (just in front of the camera). */
export const FLAT_Z = 4

/**
 * What the place's light adds in every curved material: the haze takes the
 * sun's colour towards the sun (`glow`, `sun` in view space), and the shadows
 * of clouds drift over the ground (`shade` strength, `dist` the track
 * distance, so they lie still on the ground as it goes by).
 */
export const air = { glow: { value: new Color('#fff0bf') }, sun: { value: new Vector3(0, 0, -1) }, shade: { value: 0 }, dist: { value: 0 }, time: { value: 0 } }

export function curved<M extends Material>(m: M): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.uBendDown = bend.down
    s.uniforms.uBendSide = bend.side
    s.uniforms.uGlow = air.glow
    s.uniforms.uSunView = air.sun
    s.uniforms.uShade = air.shade
    s.uniforms.uDist = air.dist
    s.uniforms.uTime = air.time
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uBendDown;\nuniform float uBendSide;\nvarying vec3 vView;\nvarying vec2 vOver;\nuniform float uDist;')
      .replace(
        '#include <project_vertex>',
        `vec4 wp = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  wp = batchingMatrix * wp;
#endif
#ifdef USE_INSTANCING
  wp = instanceMatrix * wp;
#endif
  wp = modelMatrix * wp;
  vOver = vec2( wp.x + wp.y, uDist - wp.z );
  float ahead = max( ${FLAT_Z.toFixed(1)} - wp.z, 0.0 );
  wp.y -= uBendDown * ahead * ahead;
  wp.x += uBendSide * ahead * ahead;
  vec4 mvPosition = viewMatrix * wp;
  vView = mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;`,
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vView;\nvarying vec2 vOver;\nuniform vec3 uGlow;\nuniform vec3 uSunView;\nuniform float uShade;\nuniform float uTime;')
      .replace(
        '#include <opaque_fragment>',
        `#ifdef USE_COLOR
  // Vertex colours brighter than white shine by themselves: flames, lit doorways (\`bright\`).
  outgoingLight += max( vColor.rgb - 1.0, 0.0 );
#endif
  float over = sin( vOver.x * 0.09 + sin( vOver.y * 0.05 + uTime * 0.3 ) * 1.7 ) + sin( vOver.y * 0.07 - uTime * 0.35 + sin( vOver.x * 0.11 ) * 1.3 );
  outgoingLight *= 1.0 - uShade * smoothstep( 0.2, 0.9, over );
#include <opaque_fragment>`,
      )
      .replace(
        '#include <fog_fragment>',
        `#ifdef USE_FOG
  float toSun = max( dot( normalize( vView ), uSunView ), 0.0 );
  vec3 haze = mix( fogColor, uGlow, pow( toSun, 6.0 ) * 0.55 );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, haze, smoothstep( fogNear, fogFar, vFogDepth ) );
#endif`,
      )
  }
  // One program for every curved material of the same kind.
  m.customProgramCacheKey = () => 'curved'
  return m
}

/** A colour that shines by itself, by day and night (see `curved`). */
export const bright = (color: string, k = 1.9): Color => new Color(color).multiplyScalar(k)

/** Four light bands: the cel-shaded look of the big runners, soft rather than hard. */
let ramp: DataTexture | null = null
export function toonRamp(): DataTexture {
  if (ramp) return ramp
  const t = new DataTexture(new Uint8Array([84, 150, 222, 255]), 4, 1, RedFormat)
  t.minFilter = t.magFilter = NearestFilter
  t.needsUpdate = true
  return (ramp = t)
}

/** A curved cel-shaded material with vertex colours (the props, the ground). */
export function toon(p: MeshToonMaterialParameters = {}): MeshToonMaterial {
  return curved(new MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), ...p }))
}
