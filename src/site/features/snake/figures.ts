import { h, svgNs } from '../../lib/dom';
import type { Vec3 } from '../../lib/wire-math';
import { wireStage, type Scene, type Tone, type WireMesh } from '../../components/wireStage';
import { seeded } from '../../components/poster';
import { animator, plate, range, readoutCells, toggle } from '../plates';
import { bodyProximity, foodAngles, hueColor, identity, makeSnake, rotate, stepSnake, TURN, wallDistances, wHue, type Frame, type Snake, type VecN } from './nd';

// Snake-ML's N-dimensional geometry, drawn. Points with more than three coordinates are shown by their
// first three, and the fourth becomes hue, as in the paper's Fig. 2c.

const L = 10;
const S = 60; // world units per game unit in the drawings

// N-D point → drawing space: 2D boards lie flat, higher dimensions use x, y, z
const to3 = (p: VecN): Vec3 => (p.length === 2 ? [p[0] * S, 0, -p[1] * S] : [p[0] * S, p[2] * S, -p[1] * S]);

function boxMesh(n: number): WireMesh {
  const e = L * S;
  if (n === 2) {
    const positions: Vec3[] = [[-e, 0, -e], [e, 0, -e], [e, 0, e], [-e, 0, e]];
    return { positions, edges: [[0, 1], [1, 2], [2, 3], [3, 0]] };
  }
  const positions: Vec3[] = [];
  for (let i = 0; i < 8; i++) positions.push([i & 1 ? e : -e, i & 2 ? e : -e, i & 4 ? e : -e]);
  const edges: [number, number][] = [];
  for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) edges.push([i, i | b]);
  return { positions, edges };
}

const fmtDeg = (rad: number) => `${((rad * 180) / Math.PI).toFixed(1)}°`;

// Fig. 1 — a frame that turns
export function frameTurn(): HTMLElement {
  const stage = wireStage(1.25, 'A snake head with its three basis arrows, turning in one plane that contains its forward arrow');
  const state = { k: 1, theta: TURN, phase: 0, manual: false };
  const readout = readoutCells(['u (forward)', 'w₁', 'w₂']);
  const draw = () => {
    const base = identity(3);
    const turned = rotate(base, state.k, state.theta);
    const arrow = (v: VecN, len = 7): Vec3 => to3(v.map((x) => x * len));
    const plane = [base[0], base[state.k]];
    const corners: Vec3[] = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => to3(plane[0].map((x, i) => (x * a + plane[1][i] * b) * 4.5)));
    const arc: Vec3[] = Array.from({ length: 17 }, (_, i) => arrow(rotate(base, state.k, (state.theta * i) / 16)[0], 4));
    const names = ['u', 'w₁', 'w₂'];
    const tones: Tone[] = ['red', 'blue', 'ink'];
    stage.render({
      camera: { kind: 'persp', eye: [1050, 820, 1250], target: [0, 60, 0], fov: 38 },
      polys: [{ points: corners, tone: 'yellow', opacity: 0.16 }],
      lines: [
        ...base.map((v) => ({ a: [0, 0, 0] as Vec3, b: arrow(v), tone: 'faint' as Tone, width: 1.4, dash: true })),
        ...turned.map((v, i) => ({ a: [0, 0, 0] as Vec3, b: arrow(v), tone: tones[i], width: 3, arrow: true })),
        ...arc.slice(1).map((p, i) => ({ a: arc[i], b: p, tone: 'red' as Tone, width: 2.4 })),
      ],
      labels: turned.map((v, i) => ({ p: arrow(v, 7.6), text: names[i], tone: (i === 0 ? 'red' : i === 1 ? 'blue' : 'ink') as Tone, size: 26 })),
    });
    readout.set(turned.map((row) => `[${row.map((x) => x.toFixed(2)).join(', ')}]`));
  };
  const anim = animator(
    stage.root,
    (dt) => {
      state.phase += dt * 0.9;
      state.theta = TURN * 2 * Math.sin(state.phase);
    },
    draw,
  );
  const planes = toggle(['Turn in u–w₁', 'Turn in u–w₂'], 0, (i) => {
    state.k = i + 1;
    anim.poke();
  });
  const angle = range('Turn angle', -1.5, 1.5, 0.01, state.theta, (v) => ((state.theta = v), anim.poke()));
  draw();
  return plate({
    id: 'fig-snake-frame',
    no: 1,
    title: 'A frame that turns',
    view: '3D · perspective',
    stage: stage.root,
    controls: [planes.root, h('span', { class: 'plate__excluded' }, 'w₁–w₂ · barrel roll, excluded'), angle],
    readout: readout.root,
    caption:
      'The snake carries its own set of directions: forward (u) and one sideways direction for every extra dimension. To turn, it rotates in a plane that contains forward, so every turn really changes where it goes. A plane without forward (w₁–w₂) would only spin it in place, so it is never offered. All the directions rotate together, which keeps the frame upright.',
    formula: ['u′ = u·cos θ + w_k·sin θ', 'w_k′ = −u·sin θ + w_k·cos θ', 'k ∈ {1, …, N−1};  θ = ±22.5° per step in the code'],
  });
}

// Fig. 2 — where the food is, as angles
function foodFigure(): HTMLElement {
  const stage = wireStage(1.25, 'The snake head, its forward arrow, the food, and the two angles that locate the food in the snake’s own frame');
  const state = { phase: 0.6 };
  const readout = readoutCells(['θ₁ in u–w₁', 'θ₂ in u–w₂', 'Distance']);
  const draw = () => {
    let frame = identity(3);
    frame = rotate(frame, 1, 0.35);
    frame = rotate(frame, 2, -0.25);
    const head = [0, 0, 0];
    const food = [6 * Math.cos(state.phase), 5 * Math.sin(state.phase * 1.3), 4 * Math.sin(state.phase * 0.7) + 1.5];
    const { local, angles } = foodAngles(frame, head, food);
    const world = (coeffs: number[]): Vec3 => to3(frame[0].map((_, i) => coeffs.reduce((sum, c, r) => sum + c * frame[r][i], 0)));
    const inPlane = (k: number) => world([local[0], k === 1 ? local[1] : 0, k === 2 ? local[2] : 0]);
    const arc = (k: number) =>
      Array.from({ length: 17 }, (_, i) => {
        const a = (angles[k - 1] * i) / 16;
        const r = k === 1 ? 2.2 : 3.4;
        return world([Math.cos(a) * r, k === 1 ? Math.sin(a) * r : 0, k === 2 ? Math.sin(a) * r : 0]);
      });
    const lines: NonNullable<Scene['lines']> = [
      { a: to3(head), b: world([7, 0, 0]), tone: 'red', width: 3, arrow: true },
      { a: to3(head), b: world([0, 4, 0]), tone: 'faint', width: 1.6, arrow: true },
      { a: to3(head), b: world([0, 0, 4]), tone: 'faint', width: 1.6, arrow: true },
      { a: to3(head), b: to3(food), tone: 'pink', width: 2.2, dash: true },
      { a: to3(food), b: inPlane(1), tone: 'blue', width: 1.4, dash: true },
      { a: to3(food), b: inPlane(2), tone: 'ink', width: 1.4, dash: true },
      { a: to3(head), b: inPlane(1), tone: 'blue', width: 2.2 },
      { a: to3(head), b: inPlane(2), tone: 'ink', width: 2.2 },
    ];
    for (const k of [1, 2]) {
      const points = arc(k);
      points.slice(1).forEach((p, i) => lines.push({ a: points[i], b: p, tone: k === 1 ? 'blue' : 'ink', width: 2.6 }));
    }
    stage.render({
      camera: { kind: 'persp', eye: [820, 560, 900], target: [80, 40, 0], fov: 40 },
      lines,
      points: [{ p: to3(food), tone: 'pink', r: 9 }, { p: to3(head), tone: 'ink', r: 6 }],
      labels: [
        { p: to3(food), text: 'food', tone: 'pink', size: 24 },
        { p: world([7.4, 0, 0]), text: 'u', tone: 'red', size: 26 },
        { p: arc(1)[8], text: 'θ₁', tone: 'blue', size: 24 },
        { p: arc(2)[8], text: 'θ₂', tone: 'ink', size: 24 },
      ],
    });
    readout.set([fmtDeg(angles[0]), fmtDeg(angles[1]), Math.hypot(...local).toFixed(2)]);
  };
  const anim = animator(stage.root, (dt) => (state.phase += dt * 0.45), draw);
  const move = range('Move the food', 0, 6.28, 0.01, state.phase, (v) => ((state.phase = v), anim.poke()));
  draw();
  return plate({
    id: 'fig-snake-food',
    no: 2,
    title: 'Where is the food?',
    view: '3D · perspective',
    stage: stage.root,
    controls: [move],
    readout: readout.root,
    caption:
      'Rather than coordinates, the snake gets one angle per turning plane: how far to turn in that plane to face the food. Dropping the food onto each plane (dashed) and measuring from forward gives those angles. Because they are taken in the snake’s frame, the same situation anywhere in the world reads the same.',
    formula: ['v = R (r_food − r_head)          (Eq. 1)', 'θ_k = atan2(v · w_k, v · u)       (Eq. 2, per plane)', 'N − 1 angles in N dimensions'],
  });
}

// Fig. 3 — distance to the walls of the box
function wallFigure(): HTMLElement {
  const stage = wireStage(1.25, 'A wire cube with the snake inside, a ray along its forward direction, and where that ray meets each pair of walls');
  const state = { yaw: 0.5, pitch: 0.3, phase: 0 };
  const readout = readoutCells(['t_x', 't_y', 't_z', 'Nearest']);
  const draw = () => {
    const head = [-3, -2, -1];
    const u = [Math.cos(state.pitch) * Math.cos(state.yaw), Math.cos(state.pitch) * Math.sin(state.yaw), Math.sin(state.pitch)];
    const walls = wallDistances(head, u, L);
    const at = (t: number) => head.map((v, i) => v + t * u[i]);
    const names = ['x', 'y', 'z'];
    const lines: NonNullable<Scene['lines']> = [{ a: to3(head), b: to3(at(walls.nearest)), tone: 'red', width: 3.2 }];
    const points: NonNullable<Scene['points']> = [];
    const labels: NonNullable<Scene['labels']> = [];
    walls.t.forEach((t, j) => {
      if (!Number.isFinite(t)) return;
      const p = at(Math.min(t, 40));
      if (j !== walls.axis) lines.push({ a: to3(at(walls.nearest)), b: to3(p), tone: 'faint', width: 1.4, dash: true });
      points.push({ p: to3(p), tone: j === walls.axis ? 'red' : 'ink', r: j === walls.axis ? 9 : 6 });
      labels.push({ p: to3(p), text: `t_${names[j]}`, tone: j === walls.axis ? 'red' : 'ink', size: 22 });
    });
    // shade the wall that is hit
    const e = L;
    const sgn = Math.sign(u[walls.axis]) || 1;
    const face: VecN[] = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => {
      const p = [0, 0, 0];
      p[walls.axis] = sgn * e;
      const others = [0, 1, 2].filter((i) => i !== walls.axis);
      p[others[0]] = a * e;
      p[others[1]] = b * e;
      return p;
    });
    stage.render({
      camera: { kind: 'persp', eye: [2000, 1450, 2250], target: [0, 0, 0], fov: 40 },
      meshes: [{ mesh: boxMesh(3), tone: 'ink' }],
      polys: [{ points: face.map(to3), tone: 'yellow', opacity: 0.3 }],
      lines,
      points: [...points, { p: to3(head), tone: 'ink', r: 7 }],
      labels: [...labels, { p: to3(head), text: 'snake', tone: 'ink', size: 22 }],
    });
    readout.set([...walls.t.map((t) => (Number.isFinite(t) ? t.toFixed(1) : '∞')), `t_${names[walls.axis]} = ${walls.nearest.toFixed(1)}`]);
  };
  const anim = animator(stage.root, (dt) => ((state.phase += dt * 0.5), (state.yaw = 0.5 + 1.1 * Math.sin(state.phase)), (state.pitch = 0.45 * Math.sin(state.phase * 0.7))), draw);
  const aim = range('Aim the snake', -3.14, 3.14, 0.01, state.yaw, (v) => ((state.yaw = v), anim.poke()));
  draw();
  return plate({
    id: 'fig-snake-walls',
    no: 3,
    title: 'Distance to the walls',
    view: '3D · perspective',
    stage: stage.root,
    controls: [aim],
    readout: readout.root,
    caption:
      'The world is a box with two walls per dimension, 2N in all. Following its forward direction, the snake works out how far it is to the wall of each axis. The smallest of those is the wall it will actually reach (red).',
    formula: ['x(t) = r + t · u                    (Eq. 3)', 't_j = (sign(u_j) · L − r_j) / u_j    (Eq. 4)', 'Δt = [t_1, …, t_N]                 (Eq. 5)'],
  });
}

// Fig. 4 — many snakes, any number of dimensions, the fourth as colour
export function swarmStage(n0: number, count: number, label: string): { root: SVGSVGElement; setN: (n: number) => void; snakes: () => Snake[]; draw: () => void; step: (dt: number) => void } {
  const stage = wireStage(1.2, label);
  const random = seeded(`swarm ${n0} ${count}`);
  let n = n0;
  let snakes: Snake[] = [];
  let orbit = 0.7;
  let clock = 0;
  const reset = () => (snakes = Array.from({ length: count }, (_, i) => makeSnake(n, L, random, i / count)));
  reset();
  const colour = (s: Snake, p: VecN) => (n >= 4 ? hueColor(wHue(p[3] / 2.5)) : hueColor(s.colour, 0.6));
  const draw = () => {
    const lines: NonNullable<Scene['lines']> = [];
    const points: NonNullable<Scene['points']> = [];
    for (const s of snakes) {
      const chain = [s.head, ...s.body];
      chain.slice(1).forEach((p, i) => lines.push({ a: to3(chain[i]), b: to3(p), tone: 'ink', width: 8, color: colour(s, chain[i]) }));
      points.push({ p: to3(s.head), tone: 'ink', r: 9, color: colour(s, s.head) });
      points.push({ p: to3(s.food), tone: 'ink', r: 5, color: n >= 4 ? colour(s, s.food) : undefined });
    }
    const r = 2500;
    stage.render({
      camera: n === 2 ? { kind: 'ortho', eye: [0, 3000, 0.01], target: [0, 0, 0], up: [0, 0, -1], span: L * S * 1.15 } : { kind: 'persp', eye: [Math.cos(orbit) * r, 1500, Math.sin(orbit) * r], target: [0, 0, 0], fov: 40 },
      meshes: [{ mesh: boxMesh(n), tone: 'ink' }],
      lines,
      points,
    });
  };
  const step = (dt: number) => {
    orbit += dt * 0.12;
    clock += dt;
    while (clock > 0.11) {
      clock -= 0.11;
      snakes.forEach((s) => stepSnake(s, L, random, 26));
    }
  };
  return {
    root: stage.root,
    setN: (next) => {
      n = next;
      reset();
      draw();
    },
    snakes: () => snakes,
    draw,
    step,
  };
}

export function swarmFigure(): HTMLElement {
  const swarm = swarmStage(4, 6, 'Six snakes moving inside a wire box; in four dimensions their colour shows the hidden fourth coordinate');
  const readout = readoutCells(['Dimensions', 'Turning planes', 'Walls', 'Inputs']);
  const legend = h('div', { class: 'hue-legend', 'aria-hidden': 'true' }, h('span', {}, 'w = −L'), h('i', {}), h('span', {}, 'w = +L'));
  let n = 4;
  const show = () => readout.set([`N = ${n}`, String(n - 1), String(2 * n), String(3 * n - 1)]);
  const anim = animator(swarm.root, swarm.step, swarm.draw);
  const pick = toggle(['2D', '3D', '4D', '5D'], 2, (i) => {
    n = i + 2;
    swarm.setN(n);
    legend.hidden = n < 4;
    show();
    anim.poke();
  });
  show();
  swarm.draw();
  return plate({
    id: 'fig-snake-swarm',
    no: 4,
    title: 'More dimensions, same senses',
    view: 'Projected to 3D',
    stage: swarm.root,
    controls: [pick.root, legend],
    readout: readout.root,
    caption:
      'Only three dimensions fit on a screen, so the first three coordinates set where a snake is drawn and the fourth sets its colour. Two snakes that seem to overlap but differ in colour are apart in the fourth dimension. These snakes follow a hand-written steering rule built from the same angles and distances, an illustration rather than the trained network.',
    formula: ['hue = (sin(w) + 1) / 2              (Fig. 2c)', 'turning planes: N − 1   ·   walls: 2N', 'inputs: (N − 1) angles + N wall distances + N body cues = 3N − 1'],
  });
}

// Fig. 5 — the input vector and the little network
function networkFigure(): HTMLElement {
  const swarm = swarmStage(3, 1, 'One snake used to read off the network inputs');
  const cells = h('div', { class: 'inputs', role: 'img', 'aria-label': 'The network inputs for the current snake, grouped as food angles, wall distances and body cues' });
  const net = document.createElementNS(svgNs, 'svg');
  net.setAttribute('class', 'net');
  net.setAttribute('viewBox', '0 0 600 260');
  net.setAttribute('role', 'img');
  let n = 3;
  const drawNet = () => {
    const ins = 3 * n - 1;
    const outs = n - 1;
    const hidden = 24;
    const col = (count: number, x: number) => Array.from({ length: count }, (_, i) => [x, 20 + ((i + 0.5) / count) * 220]);
    const a = col(ins, 60);
    const b = col(hidden, 300);
    const c = col(outs, 540);
    const links = [...a.flatMap((p) => b.map((q) => [p, q])), ...b.flatMap((p) => c.map((q) => [p, q]))]
      .map(([p, q]) => `M${p[0]} ${p[1]}L${q[0]} ${q[1]}`)
      .join('');
    const nodes = (pts: number[][], cls: string) => pts.map(([x, y]) => `<rect class="${cls}" x="${x - 4}" y="${y - 4}" width="8" height="8"/>`).join('');
    net.setAttribute('aria-label', `A network with ${ins} inputs, 24 hidden units and ${outs} outputs`);
    net.innerHTML = `<path class="net__links" d="${links}"/>${nodes(a, 'net__in')}${nodes(b, 'net__hidden')}${nodes(c, 'net__out')}
      <text x="60" y="256" text-anchor="middle">${ins} in</text><text x="300" y="256" text-anchor="middle">24 · tanh</text><text x="540" y="256" text-anchor="middle">${outs} out</text>`;
  };
  const drawInputs = () => {
    const s = swarm.snakes()[0];
    const { angles } = foodAngles(s.frame, s.head, s.food);
    const walls = wallDistances(s.head, s.frame[0], L).t.map((t) => (Number.isFinite(t) ? Math.min(1, t / (2 * L)) : 1));
    const body = bodyProximity(s.frame as Frame, s.head, s.body.slice(2));
    const group = (title: string, values: number[], tone: string) =>
      h(
        'div',
        { class: `inputs__group inputs__group--${tone}` },
        h('span', {}, title),
        h(
          'div',
          {},
          ...values.map((raw) => {
            const v = Math.max(-1, Math.min(1, raw));
            const size = `${(Math.abs(v) * 50).toFixed(1)}%`;
            return h('i', {}, h('b', { style: v >= 0 ? `bottom:50%;height:${size}` : `top:50%;height:${size}` }));
          }),
        ),
      );
    cells.replaceChildren(group(`Food angles ÷ π · ${n - 1}`, angles.map((a) => a / Math.PI), 'pink'), group(`Walls · ${n}`, walls, 'blue'), group(`Body · ${n}`, body, 'ink'));
  };
  const step = (dt: number) => swarm.step(dt);
  const draw = () => {
    swarm.draw();
    drawInputs();
  };
  const anim = animator(cells, step, draw);
  const pick = toggle(['2D', '3D', '4D', '5D'], 1, (i) => {
    n = i + 2;
    swarm.setN(n);
    drawNet();
    anim.poke();
  });
  drawNet();
  draw();
  const stageWrap = h('div', { class: 'net-stage' }, cells, net);
  const figure = plate({
    id: 'fig-snake-net',
    no: 5,
    title: 'What the network sees',
    view: 'Live readings',
    stage: swarm.root,
    controls: [pick.root],
    formula: ['input = [θ (N−1) ‖ Δt (N) ‖ Δh (N)]  →  3N − 1 values', 'FC(3N−1 → 24), tanh   →   FC(24 → N−1), tanh      (Table 1)', 'Δh = min over body segments in the snake’s frame, then ÷ ‖·‖₂   (Eq. 6–8)'],
    caption:
      'Everything the snake knows fits in one short row of numbers, and the row only grows by three for each added dimension. Two small layers turn it into N − 1 outputs, one per turning plane.',
  });
  figure.querySelector('.plate__stage')!.replaceChildren(swarm.root, stageWrap);
  return figure;
}

export function snakePlates(): HTMLElement[] {
  return [frameTurn(), foodFigure(), wallFigure(), swarmFigure(), networkFigure()];
}

export function snakeHero(): SVGSVGElement {
  const swarm = swarmStage(4, 5, 'Five snakes moving through a four-dimensional box, drawn in three dimensions with the fourth as colour');
  animator(swarm.root, swarm.step, swarm.draw);
  swarm.draw();
  return swarm.root;
}
