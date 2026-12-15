import { add, cross, normalize, scaleV, sub, lerpV, type Vec3 } from '../../lib/wire-math';
import type { WireMesh } from '../../components/wireStage';
import { curvature, xz } from './vector';

// A stylised figure-8 circuit drawn for these diagrams: a lemniscate of Gerono at roughly game scale, with
// one pass climbing over the other on a bridge. Nothing here comes from the game's files; it only exists
// so the real sensing math has a believable track to run on.

export const SAMPLES = 256;
export const HALF_WIDTH = 260;
export const WALL_HEIGHT = 70;
const RX = 2600;
const RZ = 2000;
const BRIDGE = 300;
const BRIDGE_SPREAD = 0.62;

export interface Frame {
  position: Vec3;
  forward: Vec3;
  right: Vec3;
  up: Vec3;
}

function centre(t: number): Vec3 {
  // shortest angular distance to t = 0, where the bridge pass crosses over the other
  const wrapped = Math.atan2(Math.sin(t), Math.cos(t));
  const height = BRIDGE * Math.exp(-((wrapped / BRIDGE_SPREAD) ** 2));
  return [RX * Math.sin(t), height, RZ * Math.sin(t) * Math.cos(t)];
}

export const centreline: Vec3[] = Array.from({ length: SAMPLES }, (_, i) => centre((i / SAMPLES) * Math.PI * 2));

export const frames: Frame[] = centreline.map((position, i) => {
  const ahead = centreline[(i + 1) % SAMPLES];
  const behind = centreline[(i - 1 + SAMPLES) % SAMPLES];
  const forward = normalize(sub(ahead, behind));
  // right = forward × up, the same convention as the game's driver matrix
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = normalize(cross(right, forward));
  return { position, forward, right, up };
});

export const leftEdge = frames.map((f) => sub(f.position, scaleV(f.right, HALF_WIDTH)));
export const rightEdge = frames.map((f) => add(f.position, scaleV(f.right, HALF_WIDTH)));

// road boundary segments, the raw material of the wall rays
export const boundary: [Vec3, Vec3][] = frames.flatMap((_, i) => {
  const j = (i + 1) % SAMPLES;
  return [
    [leftEdge[i], leftEdge[j]],
    [rightEdge[i], rightEdge[j]],
  ] as [Vec3, Vec3][];
});

// checkpoint gates span the road, one every 16 samples
export const GATE_STEP = 16;
export const gates = Array.from({ length: SAMPLES / GATE_STEP }, (_, k) => {
  const i = k * GATE_STEP;
  return { index: i, p0: leftEdge[i], p1: rightEdge[i] };
});

const wrapIndex = (i: number) => ((i % SAMPLES) + SAMPLES) % SAMPLES;

// sample the centreline at fractional progress s in [0, 1)
export function sampleCentre(s: number): Vec3 {
  const x = (((s % 1) + 1) % 1) * SAMPLES;
  const i = Math.floor(x);
  return lerpV(centreline[wrapIndex(i)], centreline[wrapIndex(i + 1)], x - i);
}

export function frameAt(s: number): Frame {
  const x = (((s % 1) + 1) % 1) * SAMPLES;
  const i = Math.floor(x);
  const a = frames[wrapIndex(i)];
  const b = frames[wrapIndex(i + 1)];
  const t = x - i;
  const forward = normalize(lerpV(a.forward, b.forward, t));
  const right = normalize(cross(forward, [0, 1, 0]));
  return { position: lerpV(a.position, b.position, t), forward, right, up: normalize(cross(right, forward)) };
}

// a kart pose on the track: lateral offset in half-widths, yaw in radians off the track direction
export function poseAt(s: number, lateral = 0, yaw = 0): Frame {
  const f = frameAt(s);
  const forward = normalize(add(scaleV(f.forward, Math.cos(yaw)), scaleV(f.right, Math.sin(yaw))));
  const right = normalize(cross(forward, f.up));
  return { position: add(f.position, scaleV(f.right, lateral * HALF_WIDTH)), forward, right, up: f.up };
}

// signed curvature of the centreline at progress s, probing ±0.02 like the agent's lookahead
export function curvatureAt(s: number, half = 0.02): number {
  return curvature(xz(sampleCentre(s - half)), xz(sampleCentre(s)), xz(sampleCentre(s + half)));
}

export const nextGate = (s: number, lookahead = 1) => {
  const index = Math.floor((((s % 1) + 1) % 1) * gates.length);
  return gates[(index + lookahead) % gates.length];
};

// the road as wire: two ground rails and two wall-top rails with posts, plus faint rungs across
export const roadMesh: WireMesh = (() => {
  const positions: Vec3[] = [];
  const edges: [number, number][] = [];
  frames.forEach((f, i) => {
    positions.push(leftEdge[i], rightEdge[i], add(leftEdge[i], scaleV(f.up, WALL_HEIGHT)), add(rightEdge[i], scaleV(f.up, WALL_HEIGHT)));
  });
  for (let i = 0; i < SAMPLES; i++) {
    const a = i * 4;
    const b = ((i + 1) % SAMPLES) * 4;
    edges.push([a, b], [a + 1, b + 1], [a + 2, b + 2], [a + 3, b + 3]);
    if (i % 4 === 0) edges.push([a, a + 2], [a + 1, a + 3]);
  }
  return { positions, edges };
})();

export const rungMesh: WireMesh = (() => {
  const positions: Vec3[] = [];
  const edges: [number, number][] = [];
  for (let i = 0; i < SAMPLES; i += 2) {
    positions.push(leftEdge[i], rightEdge[i]);
    edges.push([positions.length - 2, positions.length - 1]);
  }
  return { positions, edges };
})();
