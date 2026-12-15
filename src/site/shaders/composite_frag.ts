// GLSL source for composite.frag
const compositeFrag = `#version 300 es
precision highp float;
precision highp int;

#ifdef INLINE_FIELD
#include "field.glsl"
#else
uniform vec2 u_resolution;
uniform sampler2D u_field;
#endif

uniform float u_dpr;
uniform float u_grainSeed;
uniform float u_chromaticSplit;
uniform float u_grainAmount;
uniform float u_fringeIntensity;

uniform vec3 u_shadowA;
uniform vec3 u_shadowB;
uniform vec3 u_lightA;
uniform vec3 u_lightB;

// glass ASCII layer: a glyph atlas (one row of characters, dark → light) laid over the field in cells
uniform sampler2D u_glyphs;
uniform float u_glyphCount;
uniform float u_rampCount;
uniform float u_asciiTime;
uniform float u_asciiAmount;
uniform float u_asciiCell;
uniform float u_asciiThreshold;

// character stickers: an atlas strip of head portraits and up to 8 on-screen placements, each
// (x, y, w, h) in device pixels with a bottom-left origin and the sticker's index in the strip
#define MAX_STICKERS 8
uniform sampler2D u_stickers;
uniform float u_stickerCount;
uniform float u_stickerActive;
uniform vec4 u_stickerRect[MAX_STICKERS];
uniform float u_stickerId[MAX_STICKERS];

out vec4 outColor;

const vec3 FRINGE_R = vec3(1.0, 0.22, 0.16);
const vec3 FRINGE_G = vec3(0.1, 1.0, 0.24);
const vec3 FRINGE_B = vec3(0.05, 0.5, 1.0);

uvec3 pcg3d(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return v;
}

vec3 linearToSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

vec4 fieldAt(vec2 coord) {
#ifdef INLINE_FIELD
  return sampleField(coord);
#else
  return texture(u_field, coord / u_resolution);
#endif
}

float glyphMask(float glyph, vec2 local) {
  local = clamp(local, 0.0, 1.0);
  return texture(u_glyphs, vec2((glyph + local.x) / u_glyphCount, 1.0 - local.y)).r;
}

vec4 stickerAt(float id, vec2 uv) {
  return texture(u_stickers, vec2((id + clamp(uv.x, 0.002, 0.998)) / max(u_stickerCount, 1.0), 1.0 - clamp(uv.y, 0.002, 0.998)));
}

float hash12(vec2 p) {
  uvec3 v = pcg3d(uvec3(uvec2(p + 8192.0), 977u));
  return float(v.x) * (1.0 / 4294967295.0);
}

// the field's colour at any pixel, in linear light, before grain
vec3 baseColor(vec2 coord) {
  vec4 fd = fieldAt(coord);
  float h = fd.x;
  float slope = fd.y;

  // each channel reads the field as if sampled a few pixels further along the gradient
  vec3 shiftPx = vec3(-1.0, 0.0, 1.0) * u_chromaticSplit * u_dpr;
  vec3 hc = h + slope * shiftPx;

  // broad soft body with a wider split so pastel edges carry a faint prism tint
  vec3 body = smoothstep(-0.3, 0.3, h + slope * shiftPx * 2.2);

  vec3 shadow = mix(u_shadowA, u_shadowB, fd.w);
  vec3 light = mix(u_lightA, u_lightB, smoothstep(0.3, 0.7, fd.z)) * (0.85 + 0.25 * fd.w);
  vec3 color = mix(shadow, light, body * body * (3.0 - 2.0 * body));

  // a few thin per-channel crests hugging the light/shadow boundary
  float spacing = 0.2;
  vec3 s = hc / spacing;
  vec3 distPx = abs(fract(s + 0.5) - 0.5) * spacing / slope;
  float width = u_dpr * (0.55 + 0.18 * u_chromaticSplit);
  vec3 ridges = exp(-(distPx * distPx) / (width * width));

  // crests fade quickly away from the main boundary so they read as wave edges, not contours
  float level = abs(floor(s.g + 0.5));
  float envelope = exp(-level * 1.35) * exp(-pow(h / 0.5, 2.0));
  // fade crests where they would crowd together into moire
  float crowd = smoothstep(5.0, 16.0, spacing / slope / u_dpr);
  ridges *= envelope * crowd * u_fringeIntensity;

  vec3 fringe = ridges.r * FRINGE_R + ridges.g * FRINGE_G + ridges.b * FRINGE_B;
  // crests partially replace the base so they stay saturated over pastel areas
  float coverage = max(ridges.r, max(ridges.g, ridges.b));
  color = color * (1.0 - 0.5 * coverage) + fringe * 0.95;

  return color;
}

void main() {
  vec3 color = baseColor(gl_FragCoord.xy);

  if (u_asciiAmount > 0.0) {
    // is this pixel behind a sticker? those use a finer grid (about 40 characters across a head) so
    // the portrait resolves; the grid stays fixed to the screen either way
    int hit = -1;
    for (int i = 0; i < MAX_STICKERS; i++) {
      if (float(i) >= u_stickerActive) break;
      vec4 rect = u_stickerRect[i];
      vec2 uvp = (gl_FragCoord.xy - rect.xy) / rect.zw;
      if (uvp.x >= 0.0 && uvp.y >= 0.0 && uvp.x <= 1.0 && uvp.y <= 1.0 && stickerAt(u_stickerId[i], uvp).a > 0.04) { hit = i; break; }
    }
    float baseCell = max(4.0, u_asciiCell * u_dpr);
    float cellPx = hit >= 0 ? clamp(u_stickerRect[hit].z / 40.0, 5.0 * u_dpr, baseCell) : baseCell;
    // every pixel of a cell reads the field at the cell's centre, so a cell holds one character
    vec2 cellPos = gl_FragCoord.xy / cellPx;
    vec2 id = floor(cellPos);
    vec2 local = fract(cellPos);
    vec2 centre = (id + 0.5) * cellPx;
    vec4 fc = fieldAt(centre);
    vec3 under = linearToSrgb(baseColor(centre));
    float lum = dot(under, vec3(0.2126, 0.7152, 0.0722));
    // whiteness: all three channels high, so saturated colour alone does not count
    float whiteness = min(under.r, min(under.g, under.b));
    float shine = smoothstep(u_asciiThreshold, u_asciiThreshold + 0.12, whiteness);

    float glyph;
    float edge = 1.0 - smoothstep(0.08, 0.16, abs(fc.x));
    if (edge > 0.5) {
      // contour cells: a stroke drawn along the wave, perpendicular to the field's gradient
      vec2 g = vec2(fieldAt(centre + vec2(cellPx, 0.0)).x - fieldAt(centre - vec2(cellPx, 0.0)).x,
                    fieldAt(centre + vec2(0.0, cellPx)).x - fieldAt(centre - vec2(0.0, cellPx)).x);
      float angle = mod(atan(g.y, g.x) + 1.5707963, 3.1415926);
      glyph = u_rampCount + mod(floor(angle / 0.7853982 + 0.5), 4.0);
    } else {
      // elevation bands: characters step through the ramp as the field rises, drifting slowly,
      // and darker ground only reaches the sparse end of the ramp
      float band = fract(fc.x * 2.4 + fc.z * 0.6 - u_asciiTime * 0.035);
      float reach = mix(4.0, u_rampCount - 1.0, smoothstep(0.05, 0.55, lum));
      glyph = 1.0 + floor(band * reach);
    }
    // a few shining cells catch the light and flash a random character
    float tick = floor(u_asciiTime * 3.0 + hash12(id) * 7.0);
    float spark = step(0.965, hash12(id + tick * 13.1)) * shine;
    if (spark > 0.0) glyph = 1.0 + floor(hash12(id * 1.7 + tick) * (u_rampCount - 1.0));

    // a sticker passing behind this cell takes it over: the glyph follows the portrait's ink and the
    // glass lights up in the portrait's own colours
    vec3 stickerTone = vec3(0.0);
    float stickerA = 0.0;
    if (hit >= 0) {
      vec4 rect = u_stickerRect[hit];
      float sid = u_stickerId[hit];
      vec2 uv = (centre - rect.xy) / rect.zw;
      vec4 sc = stickerAt(sid, uv);
      // brighter parts of the portrait get denser characters, so faces read like classic ASCII art on the
      // dark print; outlines add density so the features stay crisp
      vec2 step1 = vec2(cellPx) / rect.zw;
      float l0 = dot(sc.rgb, vec3(0.2126, 0.7152, 0.0722));
      float lx = dot(stickerAt(sid, uv + vec2(step1.x, 0.0)).rgb - stickerAt(sid, uv - vec2(step1.x, 0.0)).rgb, vec3(0.333));
      float ly = dot(stickerAt(sid, uv + vec2(0.0, step1.y)).rgb - stickerAt(sid, uv - vec2(0.0, step1.y)).rgb, vec3(0.333));
      // on the paper theme the portrait prints instead: darker areas take the denser characters
      float onPaper = step(0.3, dot(u_shadowA, vec3(0.2126, 0.7152, 0.0722)));
      float tone = mix(pow(l0, 1.4), pow(1.0 - l0, 1.2), onPaper);
      float ink = clamp(tone * 0.95 + length(vec2(lx, ly)) * 0.9, 0.0, 1.0);
      glyph = 1.0 + floor(ink * (u_rampCount - 1.0) - 0.001);
      stickerTone = sc.rgb;
      stickerA = smoothstep(0.04, 0.4, sc.a);
    }

    // misregistered like the cover's ink: each channel reads the glyph a hair apart
    float split = 0.07;
    vec3 mask = vec3(glyphMask(glyph, local + vec2(split, 0.0)), glyphMask(glyph, local), glyphMask(glyph, local - vec2(split, 0.0)));

    // glass that takes on the colour beneath it, brightest at its top edge
    float highlight = 0.55 + 0.45 * local.y;
    vec3 tint = mix(vec3(1.0), under * under * 1.6 + 0.2, 0.6);
    vec3 glass = color * (1.25 + 0.8 * shine) + tint * (0.06 + 0.22 * lum + 0.45 * shine + 0.6 * spark) * highlight;
    vec3 alpha = mask * u_asciiAmount * mix(0.5, 1.0, max(max(shine, edge * 0.8), lum * 0.6));
    if (stickerA > 0.0) {
      vec3 lit = pow(stickerTone, vec3(2.2));
      // a faint wash of the portrait behind its characters, then the characters glowing in its colours
      float paper = step(0.3, dot(u_shadowA, vec3(0.2126, 0.7152, 0.0722)));
      if (paper > 0.5) {
        // paper: quiet the field under the head toward the page, then print the characters in a deep
        // version of the portrait's colours
        color = mix(color, u_shadowA, stickerA * 0.6);
        color = mix(color, lit, stickerA * 0.18);
        // a deep, saturated version of the portrait's colour, printed heavier than the glass glyphs
        glass = pow(stickerTone, vec3(3.2)) * 0.7;
        // printed ink: no channel split, which on paper reads as a coloured fringe
        mask = vec3(clamp(mask.g * 1.9, 0.0, 1.0));
      } else {
        // night print: dim the field under the head so its glowing characters stand out
        color = mix(color, color * 0.32, stickerA * 0.55);
        color = mix(color, lit * 0.6 + color * 0.3, stickerA * 0.22);
        glass = lit * 3.2 + vec3(0.12) * highlight;
      }
      alpha = mask * stickerA;
    }
    color = mix(color, glass, alpha);
  }

  vec3 srgb = linearToSrgb(color);
  // film grain in display space, eased off in deep shadow so blacks stay rich
  vec2 cell = floor(gl_FragCoord.xy / max(1.0, u_dpr * 0.75));
  uvec3 r = pcg3d(uvec3(uvec2(cell + 4096.0), uint(u_grainSeed)));
  vec3 rnd = vec3(r) * (1.0 / 4294967295.0);
  float grain = rnd.x + rnd.y - 1.0;

  float lum = dot(srgb, vec3(0.2126, 0.7152, 0.0722));
  float response = mix(0.5, 1.0, smoothstep(0.02, 0.3, lum)) * (1.0 - 0.45 * smoothstep(0.75, 1.0, lum));
  srgb += grain * u_grainAmount * response;

  // triangular dither removes any residual 8-bit banding
  srgb += (rnd.zxy + rnd.yzx - 1.0) / 255.0;

  outColor = vec4(srgb, 1.0);
}
`;

export default compositeFrag;
