// N-dimensional snake math after Snake-ML (Moody et al., Front. Bioinform. 2026, §2.1.3–2.1.4) and its code
// (github.com/blayyyyyk/snake-ml). Vectors are plain number arrays of length N; the frame R stores the
// snake's basis vectors as rows, row 0 being the forward vector u.

export type VecN = number[];
export type Frame = VecN[];

export const TURN = Math.PI / 8; // the code's fixed turn: 22.5° per step

export const identity = (n: number): Frame => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
export const dotN = (a: VecN, b: VecN) => a.reduce((sum, v, i) => sum + v * b[i], 0);
export const subN = (a: VecN, b: VecN) => a.map((v, i) => v - b[i]);
export const addN = (a: VecN, b: VecN) => a.map((v, i) => v + b[i]);
export const scaleN = (a: VecN, s: number) => a.map((v) => v * s);
export const normN = (a: VecN) => Math.sqrt(dotN(a, a));

// §2.1.4: turn in the plane spanned by the forward vector u and basis vector w_k (a Givens rotation).
// Only planes that contain u are allowed, so the snake never "barrel-rolls" without changing direction,
// and every basis vector is rotated together so the frame keeps its handedness.
export function rotate(frame: Frame, k: number, theta: number): Frame {
  const u = frame[0];
  const w = frame[k];
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const next = frame.map((row) => [...row]);
  next[0] = addN(scaleN(u, c), scaleN(w, s));
  next[k] = addN(scaleN(u, -s), scaleN(w, c));
  return next;
}

// Eq. 1–2: the food in the snake's own coordinates, v = R(r_x − r_p), then one signed angle per plane of
// rotation, θ_k = atan2(v·w_k, v·u). Rotating or moving the whole world leaves these angles unchanged.
export function foodAngles(frame: Frame, head: VecN, food: VecN): { local: VecN; angles: number[] } {
  const d = subN(food, head);
  const local = frame.map((row) => dotN(row, d));
  return { local, angles: local.slice(1).map((v) => Math.atan2(v, local[0])) };
}

// Eq. 3–5: walk along x(t) = r + t·u until each axis-aligned wall; t_j = (sign(u_j)·L − r_j)/u_j.
// The box has 2N faces; the nearest wall ahead is the smallest t_j.
export function wallDistances(head: VecN, u: VecN, L: number): { t: number[]; nearest: number; axis: number } {
  const t = u.map((uj, j) => (Math.abs(uj) < 1e-9 ? Infinity : (Math.sign(uj) * L - head[j]) / uj));
  let axis = 0;
  t.forEach((v, j) => (v < t[axis] ? (axis = j) : null));
  return { t, nearest: t[axis], axis };
}

// Eq. 6–8: body segments in the snake's frame, H′ = R(H − r_p); keep the smallest component along each
// local axis, then normalise with an L2 norm.
export function bodyProximity(frame: Frame, head: VecN, body: VecN[]): VecN {
  if (!body.length) return frame.map(() => 0);
  const local = body.map((p) => frame.map((row) => dotN(row, subN(p, head))));
  const raw = frame.map((_, axis) => Math.min(...local.map((v) => v[axis])));
  const n = normN(raw) || 1;
  return raw.map((v) => v / n);
}

// Fig. 2c: the fourth coordinate is shown as hue, hue = (sin(w) + 1)/2
export const wHue = (w: number) => (Math.sin(w) + 1) / 2;
export const hueColor = (hue: number, light = 0.55) => `hsl(${(hue * 360).toFixed(1)} 90% ${light * 100}%)`;

// Eq. 9: reward for closing in on the food this step
export const stepScore = (prev: VecN, current: VecN, food: VecN) => normN(subN(prev, food)) - normN(subN(current, food));

// A small simulation used for the drawings. The steering is a hand-written rule standing in for the
// trained network: turn ±22.5° in the plane where the food angle is largest, or away from a close wall.
export interface Snake {
  n: number;
  frame: Frame;
  head: VecN;
  body: VecN[];
  food: VecN;
  eaten: number;
  colour: number;
}

export function makeSnake(n: number, L: number, random: () => number, colour = 0): Snake {
  const head = Array.from({ length: n }, () => (random() * 2 - 1) * L * 0.5);
  let frame = identity(n);
  for (let k = 1; k < n; k++) frame = rotate(frame, k, (random() * 2 - 1) * Math.PI);
  const snake: Snake = { n, frame, head, body: [], food: head, eaten: 0, colour };
  snake.food = placeFood(n, L, random);
  return snake;
}

export const placeFood = (n: number, L: number, random: () => number) => Array.from({ length: n }, () => (random() * 2 - 1) * L * 0.8);

export function stepSnake(s: Snake, L: number, random: () => number, length = 14): void {
  const { angles } = foodAngles(s.frame, s.head, s.food);
  const wall = wallDistances(s.head, s.frame[0], L);
  let k = 1;
  let dir = 0;
  if (wall.nearest < 2.2) {
    // pick the plane whose basis vector points most into open space
    let best = -Infinity;
    for (let j = 1; j < s.n; j++)
      for (const sign of [1, -1]) {
        const turned = rotate(s.frame, j, sign * TURN * 2);
        const room = wallDistances(s.head, turned[0], L).nearest;
        if (room > best) {
          best = room;
          k = j;
          dir = sign;
        }
      }
  } else {
    angles.forEach((a, j) => (Math.abs(a) > Math.abs(angles[k - 1]) ? (k = j + 1) : null));
    const a = angles[k - 1];
    dir = Math.abs(a) < TURN / 2 ? 0 : Math.sign(a);
    if (Math.abs(a) > Math.PI - 0.01) dir = random() < 0.5 ? -1 : 1;
  }
  if (dir) s.frame = rotate(s.frame, k, dir * TURN);
  s.body.unshift(s.head);
  if (s.body.length > length) s.body.pop();
  s.head = addN(s.head, s.frame[0]).map((v) => Math.max(-L, Math.min(L, v)));
  if (normN(subN(s.head, s.food)) <= 1) {
    s.eaten++;
    s.food = placeFood(s.n, L, random);
  }
}
