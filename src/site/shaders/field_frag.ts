// GLSL source for field.frag
const fieldFrag = `#version 300 es
precision highp float;

uniform vec2 u_fieldScale;

#include "field.glsl"

out vec4 outField;

void main() {
  // each field texel stands in for the full-resolution pixel at its center
  outField = sampleField(gl_FragCoord.xy * u_fieldScale);
}
`;

export default fieldFrag;
