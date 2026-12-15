import { cross, dot, normalize, scaleV, sub, add, type Vec3 } from '../../lib/wire-math';

// One-to-one ports of the MarI/O Kart sensing math (github.com/blayyyyyk/marIOkart), so the figures
// compute exactly what the agent computes. Python sources are noted on each function.

export type Vec2 = [number, number];

// utils/vector.py generate_plane_vectors: a fan of n rays sweeping `sweepDeg` across the kart's
// forward/right plane, v = forward·cos(θ) + right·sin(θ), θ evenly spaced in [−sweep/2, +sweep/2].
export function generatePlaneVectors(n: number, sweepDeg: number, forward: Vec3, right: Vec3): { angles: number[]; directions: Vec3[] } {
  const half = sweepDeg / 2;
  const angles = Array.from({ length: n }, (_, i) => (n === 1 ? 0 : -half + (sweepDeg * i) / (n - 1)));
  const directions = angles.map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return normalize(add(scaleV(forward, Math.cos(rad)), scaleV(right, Math.sin(rad))));
  });
  return { angles, directions };
}

// utils/vector.py project_to_plane: flatten points onto the plane through `planePoint` with normal n,
// p' = p − ((p − o)·n̂)n̂, then express them in a (u, v) basis built from n̂ × the axis least aligned with n̂.
export function projectToPlane(points: Vec3[], normal: Vec3, planePoint: Vec3): { projected: Vec3[]; local: Vec2[] } {
  const n = normalize(normal);
  const projected = points.map((p) => sub(p, scaleV(n, dot(sub(p, planePoint), n))));
  const abs = n.map(Math.abs);
  const axis = abs.indexOf(Math.min(...abs));
  const arbitrary: Vec3 = [0, 0, 0];
  arbitrary[axis] = 1;
  const u = normalize(cross(n, arbitrary));
  const v = cross(n, u);
  const local = projected.map((p) => {
    const d = sub(p, planePoint);
    return [dot(d, u), dot(d, v)] as Vec2;
  });
  return { projected, local };
}

const cross2 = (a: Vec2, b: Vec2) => a[0] * b[1] - a[1] * b[0];

// utils/vector.py raycast_2d: ray P + tR against segment A + uS. With den = R×S,
// t = (A−P)×S / den and u = (A−P)×R / den; a hit needs |den| > 1e−8, t ≥ 0 and 0 ≤ u ≤ 1.
// Returns the nearest t per ray (Infinity on a miss) and which segment it hit.
export function raycast2d(segments: [Vec2, Vec2][], origin: Vec2, dirs: Vec2[]): { t: number; segment: number }[] {
  return dirs.map((R) => {
    let best = Infinity;
    let hit = -1;
    segments.forEach(([A, B], index) => {
      const S: Vec2 = [B[0] - A[0], B[1] - A[1]];
      const delta: Vec2 = [A[0] - origin[0], A[1] - origin[1]];
      const den = cross2(R, S);
      if (Math.abs(den) <= 1e-8) return;
      const t = cross2(delta, S) / den;
      const u = cross2(delta, R) / den;
      if (t >= 0 && u >= 0 && u <= 1 && t < best) {
        best = t;
        hit = index;
      }
    });
    return { t: best, segment: hit };
  });
}

// utils/collision.py compute_collision_dists: keep boundary segments with an endpoint within the
// elevation band of the kart's plane, flatten everything into that plane, cast the fan, clip to range.
export function collisionDistances(
  boundary: [Vec3, Vec3][],
  position: Vec3,
  basis: { right: Vec3; up: Vec3; forward: Vec3 },
  nRays: number,
  maxDist = 3000,
  elevation = 100,
): { kept: [Vec3, Vec3][]; dropped: [Vec3, Vec3][]; directions: Vec3[]; t: number[] } {
  const n = normalize(basis.up);
  const kept: [Vec3, Vec3][] = [];
  const dropped: [Vec3, Vec3][] = [];
  for (const seg of boundary) {
    const near = Math.min(Math.abs(dot(sub(seg[0], position), n)), Math.abs(dot(sub(seg[1], position), n)));
    (near < elevation ? kept : dropped).push(seg);
  }
  const { directions } = generatePlaneVectors(nRays, 180, basis.forward, basis.right);
  const flatSegs = kept.map((seg) => projectToPlane(seg, n, position).local as [Vec2, Vec2]);
  const flatDirs = projectToPlane(directions.map((d) => add(d, position)), n, position).local;
  const hits = raycast2d(flatSegs, [0, 0], flatDirs);
  const t = hits.map((hit) => Math.min(Math.max(hit.t, 0), maxDist));
  return { kept, dropped, directions, t };
}

// wrappers/checkpoint_wrapper.py checkpoint_angle_signed: drop the kart onto the gate line,
// t = (pos − p1)·(p0 − p1)/‖p0 − p1‖², p* = p1 + t(p0 − p1), then measure the unit direction to p* in the
// kart's frame: angle = atan2(right·d̂, forward·d̂)/π. 0 means dead ahead, ±1 means behind.
export function checkpointAngleSigned(position: Vec3, p0: Vec3, p1: Vec3, basis: { right: Vec3; forward: Vec3 }): { angle: number; foot: Vec3 } {
  const d0 = sub(position, p1);
  const d1 = sub(p0, p1);
  const t = dot(d0, d1) / dot(d1, d1);
  const foot = add(p1, scaleV(d1, t));
  const displacement = sub(foot, position);
  const dist = Math.hypot(...displacement);
  if (dist < 1e-7) return { angle: 0, foot };
  const d = scaleV(displacement, 1 / dist);
  return { angle: Math.atan2(dot(basis.right, d), dot(basis.forward, d)) / Math.PI, foot };
}

// utils/checkpoint.py signed_angle: atan2(det[u; v], u·v) on the ground plane (x, z).
export function signedAngle(u: Vec2, v: Vec2): number {
  return Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]);
}

// utils/checkpoint.py curvature: the turn between the incoming and outgoing chords through three
// points on the centreline, normalised by π into [−1, 1].
export function curvature(before: Vec2, middle: Vec2, after: Vec2): number {
  const incoming: Vec2 = [middle[0] - before[0], middle[1] - before[1]];
  const outgoing: Vec2 = [after[0] - middle[0], after[1] - middle[1]];
  if (Math.hypot(...incoming) <= 1e-8 || Math.hypot(...outgoing) <= 1e-8) return 0;
  return Math.max(-1, Math.min(1, signedAngle(incoming, outgoing) / Math.PI));
}

// environments/env.py _inertia_observation: the slip between where the kart points and where it moves.
export function slipAngle(direction: Vec2, velocity: Vec2): number {
  return Math.hypot(...velocity) > 1e-8 ? signedAngle(direction, velocity) / Math.PI : 0;
}

export const xz = (p: Vec3): Vec2 => [p[0], p[2]];
