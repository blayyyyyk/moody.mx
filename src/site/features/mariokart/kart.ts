import { add, cross, dot, scaleV, sub, type Vec3 } from '../../lib/wire-math';
import type { WireMesh } from '../../components/wireStage';
import type { Frame } from './track';

// An original low-poly kart for the diagrams: a tapered tub, a seat block with a driver, a steering
// column and four hexagonal wheels. Local axes: x right, y up, z forward, in track units.

interface Part {
  points: Vec3[];
  faces: number[][];
}

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, inset = 0, nose = 0): Part {
  return {
    points: [
      [x0, y0, z0], [x1, y0, z0], [x1, y0, z1 + nose], [x0, y0, z1 + nose],
      [x0 + inset, y1, z0 + inset], [x1 - inset, y1, z0 + inset], [x1 - inset, y1, z1 - inset], [x0 + inset, y1, z1 - inset],
    ],
    faces: [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [3, 2, 6, 7], [0, 3, 7, 4], [1, 5, 6, 2]],
  };
}

function wheel(cx: number, cy: number, cz: number, radius: number, width: number, sides = 6): Part {
  const points: Vec3[] = [];
  for (const x of [cx - width / 2, cx + width / 2])
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2 + Math.PI / sides;
      points.push([x, cy + radius * Math.cos(a), cz + radius * Math.sin(a)]);
    }
  const faces: number[][] = [Array.from({ length: sides }, (_, k) => k), Array.from({ length: sides }, (_, k) => sides + k)];
  for (let k = 0; k < sides; k++) faces.push([k, (k + 1) % sides, sides + ((k + 1) % sides), sides + k]);
  return { points, faces };
}

const PARTS: Part[] = [
  box(-52, 52, 10, 34, -70, 58, 8, 14),
  box(-24, 24, 34, 74, -56, -18, 3),
  box(-16, 16, 74, 102, -50, -24, 2),
  box(-5, 5, 34, 66, 22, 30),
  box(-26, 26, 62, 70, 14, 22),
  wheel(-62, 22, 42, 22, 18),
  wheel(62, 22, 42, 22, 18),
  wheel(-64, 26, -48, 26, 20),
  wheel(64, 26, -48, 26, 20),
];

// place the kart at a pose; faces are re-oriented in world space so culling works whatever the basis
// handedness (the game's right = forward × up makes it a mirror image of x, y, z)
export function kartMesh(pose: Frame, scale = 1): WireMesh {
  const positions: Vec3[] = [];
  const faces: number[][] = [];
  const edgeSet = new Set<string>();
  const edges: [number, number][] = [];
  const place = ([x, y, z]: Vec3): Vec3 =>
    add(pose.position, add(scaleV(pose.right, x * scale), add(scaleV(pose.up, y * scale), scaleV(pose.forward, z * scale))));
  for (const part of PARTS) {
    const base = positions.length;
    const world = part.points.map(place);
    positions.push(...world);
    const centre = scaleV(world.reduce((a, b) => add(a, b), [0, 0, 0] as Vec3), 1 / world.length);
    for (const face of part.faces) {
      const [a, b, c] = face.map((i) => world[i]);
      const normal = cross(sub(b, a), sub(c, a));
      const outward = dot(normal, sub(a, centre)) >= 0;
      const ordered = (outward ? face : [...face].reverse()).map((i) => base + i);
      faces.push(ordered);
      ordered.forEach((v, k) => {
        const w = ordered[(k + 1) % ordered.length];
        const key = v < w ? `${v}-${w}` : `${w}-${v}`;
        if (!edgeSet.has(key)) {
          edgeSet.add(key);
          edges.push([v, w]);
        }
      });
    }
  }
  return { positions, edges, faces };
}
