// GLSL source for field.glsl
const fieldGlsl = `uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_pointer;
uniform float u_pointerStrength;
// rises while the pointer moves, decays when it rests
uniform float u_pointerAgitation;
uniform float u_pointerRadius;
uniform float u_waveScale;
uniform float u_warpStrength;
uniform float u_paletteMix;

#include "noise.glsl"

vec3 field(vec2 p, float t) {
  // first warp layer bends the domain slowly
  vec2 q = vec2(
    snoise(vec3(p * 0.7, t * 0.55)),
    snoise(vec3(p * 0.7 + vec2(5.2, 1.3), t * 0.55 + 7.1))
  );
  vec2 w = p + u_warpStrength * q;

  float n = 0.7 * snoise(vec3(w * 0.9, t)) + 0.22 * snoise(vec3(w * 2.1 + 3.7, t * 1.3));

  // curved harmonics stretch the noise into long rolling crests
  float crest = sin(dot(w, vec2(1.6, 0.9)) + n * 2.4 + t * 1.7);
  float h = n + 0.32 * crest;

  // x: height, y: highlight tint, z: shadow shade
  return vec3(h, 0.5 + 0.5 * q.x, 0.5 + 0.5 * q.y);
}

vec4 sampleField(vec2 fragCoord) {
  float unit = min(u_resolution.x, u_resolution.y);
  vec2 uv = (fragCoord - 0.5 * u_resolution) / unit;

  // the pointer disturbs only a small lens around itself: a swirl, plus a fast noise boil and a push in
  // time that grow while it moves; outside the lens the field is exactly the undisturbed animation
  vec2 toPointer = uv - u_pointer;
  float lens = exp(-dot(toPointer, toPointer) / (u_pointerRadius * u_pointerRadius));
  float influence = u_pointerStrength * lens;
  float stir = influence * (0.35 + u_pointerAgitation);
  uv += vec2(-toPointer.y, toPointer.x) * influence * 1.1;
  uv += stir * 0.09 * vec2(snoise(vec3(uv * 7.0, u_time * 9.0)), snoise(vec3(uv * 7.0 + 4.3, u_time * 9.0 + 2.1)));
  float t = u_time + stir * 0.35;

  vec2 p = uv * u_waveScale;
  float texel = u_waveScale / unit;
  vec3 fv = field(p, t);

  // one-pixel finite differences give a smooth gradient, quad derivatives would block up
  vec2 grad = vec2(field(p + vec2(texel, 0.0), t).x, field(p + vec2(0.0, texel), t).x) - fv.x;

  // storing height relative to the threshold keeps half-float precision where crests are drawn
  float threshold = mix(0.75, -0.75, u_paletteMix);
  return vec4(fv.x - threshold, max(length(grad), 1e-6), fv.yz);
}
`;

export default fieldGlsl;
