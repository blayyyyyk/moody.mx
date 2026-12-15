import { h, svgNs } from '../../lib/dom';
import { animator, plate, range, readoutCells, toggle } from '../plates';
import { add, dot, scaleV, sub, type Vec3 } from '../../lib/wire-math';
import { wireStage, type Scene, type Tone } from '../../components/wireStage';
import { boundary, curvatureAt, frameAt, frames, nextGate, poseAt, roadMesh, rungMesh, sampleCentre, SAMPLES, type Frame } from './track';
import { kartMesh } from './kart';
import { checkpointAngleSigned, collisionDistances, slipAngle, xz } from './vector';

// The six "math, drawn" plates. Each runs the ported sensing code on the stylised circuit every frame,
// while it is on screen, and holds still when the reader asks for reduced motion.

const RAY_MAX = 3000;
const above = (target: Vec3): Vec3 => [target[0], target[1] + 6000, target[2]];

const rayTone = (t: number): Tone => (t < RAY_MAX * 0.3 ? 'red' : t < RAY_MAX * 0.65 ? 'pink' : 'blue');
const kartAt = (pose: Frame, scale = 1.6) => ({ mesh: kartMesh(pose, scale), tone: 'ink' as Tone });
const road = (): NonNullable<Scene['meshes']> => [
  { mesh: rungMesh, tone: 'faint' },
  { mesh: roadMesh, tone: 'ink' },
];

// Fig. 1 — the wall rays
export function rayFan(): HTMLElement {
  const stage = wireStage(1.25, 'Top view of a kart on the track casting a fan of rays that stop where they meet the walls');
  const state = { s: 0.31, n: 3 };
  const readout = readoutCells(['Left', 'Ahead', 'Right']);
  const draw = () => {
    const pose = poseAt(state.s, 0.15, 0);
    const sense = collisionDistances(boundary, pose.position, pose, state.n, RAY_MAX);
    const lines: NonNullable<Scene['lines']> = [];
    const points: NonNullable<Scene['points']> = [];
    const labels: NonNullable<Scene['labels']> = [];
    sense.directions.forEach((dir, i) => {
      const t = sense.t[i];
      const end = add(pose.position, scaleV(dir, t));
      lines.push({ a: pose.position, b: end, tone: rayTone(t), width: state.n === 3 ? 2.4 : 1.4, dash: t >= RAY_MAX });
      if (t < RAY_MAX) points.push({ p: end, tone: rayTone(t), r: state.n === 3 ? 7 : 4 });
      if (state.n === 3) labels.push({ p: end, text: `t = ${Math.round(t)}`, tone: rayTone(t), dx: i === 0 ? -12 : 12, anchor: i === 0 ? 'end' : 'start' });
    });
    stage.render({
      camera: { kind: 'ortho', eye: above(pose.position), target: pose.position, up: pose.forward, span: 1700 },
      meshes: [...road(), kartAt(pose)],
      lines,
      points,
      labels,
    });
    const third = sense.t.length;
    readout.set([0, Math.floor(third / 2), third - 1].map((i) => `${Math.round(sense.t[i])} · ${(sense.t[i] / RAY_MAX).toFixed(2)}`));
  };
  const anim = animator(stage.root, (dt) => (state.s = (state.s + dt * 0.012) % 1), draw);
  const mode = toggle(['3 rays · what the agent reads', '20 rays · the debug overlay'], 0, (i) => {
    state.n = i === 0 ? 3 : 20;
    anim.poke();
  });
  const slider = range('Where on the track', 0, 0.999, 0.001, state.s, (v) => ((state.s = v), anim.poke()));
  draw();
  return plate({
    id: 'fig-rays',
    no: 1,
    title: 'Wall rays',
    view: 'Top, kart-up',
    stage: stage.root,
    controls: [mode.root, slider],
    readout: readout.root,
    caption:
      'The agent never looks at the screen. It fires invisible feelers left, ahead and right, and each one reports how far it travels before meeting the edge of the road. Three numbers stand in for everything it would otherwise have to see.',
    formula: ['dirᵢ = forward·cos θᵢ + right·sin θᵢ,   θᵢ ∈ [−90°, +90°]', 'den = R × S,   t = (A − P) × S / den,   u = (A − P) × R / den', 'hit if |den| > 1e−8, t ≥ 0, 0 ≤ u ≤ 1;   reading = min t, clipped to 3000'],
  });
}

// Fig. 2 — ignoring the other level of the figure-8
function bridge(): HTMLElement {
  const stage = wireStage(1.25, 'Perspective view of the figure-8 crossing, with the bridge deck above the lower road');
  const state = { onBridge: false, orbit: 0.6 };
  const readout = readoutCells(['Wall pieces kept', 'Ignored (other level)', 'Kart height']);
  const draw = () => {
    const s = state.onBridge ? 0 : 0.5;
    const pose = poseAt(s, 0, 0);
    const near = boundary.filter(([a]) => Math.hypot(a[0] - pose.position[0], a[2] - pose.position[2]) < 1500);
    const sense = collisionDistances(near, pose.position, pose, 3, RAY_MAX);
    const band = (offset: number): Vec3[] => {
      const c = add(pose.position, scaleV(pose.up, offset));
      const r = scaleV(pose.right, 900);
      const f = scaleV(pose.forward, 900);
      return [add(add(c, r), f), add(sub(c, r), f), sub(sub(c, r), f), sub(add(c, r), f)];
    };
    const r = 4200;
    const eye: Vec3 = [Math.cos(state.orbit) * r, 2300, Math.sin(state.orbit) * r];
    stage.render({
      camera: { kind: 'persp', eye, target: [0, 120, 0], fov: 34 },
      meshes: [...road(), kartAt(pose, 2.2)],
      polys: [
        { points: band(100), tone: 'yellow', opacity: 0.12 },
        { points: band(-100), tone: 'yellow', opacity: 0.12 },
      ],
      lines: [
        ...sense.kept.map(([a, b]) => ({ a, b, tone: 'green' as Tone, width: 2.6 })),
        ...sense.dropped.map(([a, b]) => ({ a, b, tone: 'red' as Tone, width: 2.2, dash: true })),
        ...sense.directions.map((d, i) => ({ a: pose.position, b: add(pose.position, scaleV(d, sense.t[i])), tone: rayTone(sense.t[i]), width: 2 })),
      ],
      labels: [{ p: band(100)[0], text: '±100 band', tone: 'ink', dx: 10, dy: -10 }],
    });
    readout.set([String(sense.kept.length), String(sense.dropped.length), `${Math.round(pose.position[1])}`]);
  };
  const anim = animator(stage.root, (dt) => (state.orbit += dt * 0.12), draw);
  const where = toggle(['Kart under the bridge', 'Kart on the bridge'], 0, (i) => {
    state.onBridge = i === 1;
    anim.poke();
  });
  draw();
  return plate({
    id: 'fig-bridge',
    no: 2,
    title: 'Same-floor filter',
    view: 'Perspective, orbiting',
    stage: stage.root,
    controls: [where.root],
    readout: readout.root,
    caption:
      'Figure-8 Circuit crosses over itself. Seen from straight above, the bridge railings would look like walls across the lower road. So before casting rays, the agent keeps only the edges within a thin band of its own floor (green) and ignores the other level (red).',
    formula: ['keep a wall piece if  min |(p − pos) · n̂| < 100', 'flatten into the kart’s plane:  p′ = p − ((p − o) · n̂) n̂', 'then cast the rays of Fig. 1 in that plane'],
  });
}

// Fig. 3 — the angle to the next checkpoint gate
function gateAngle(): HTMLElement {
  const stage = wireStage(1.25, 'Top view of a kart, the next checkpoint gate, and the angle between where the kart points and the gate');
  const state = { s: 0.12, yaw: 0.35, phase: 0 };
  const readout = readoutCells(['Angle ÷ π', 'In degrees', 'Gate is']);
  const draw = () => {
    const pose = poseAt(state.s, -0.2, state.yaw);
    const gate = nextGate(state.s, 1);
    const { angle, foot } = checkpointAngleSigned(pose.position, gate.p0, gate.p1, pose);
    const toFoot = sub(foot, pose.position);
    const dist = Math.hypot(...toFoot);
    const d = scaleV(toFoot, 1 / dist);
    const arc: Vec3[] = Array.from({ length: 17 }, (_, k) => {
      const a = (angle * Math.PI * k) / 16;
      return add(pose.position, add(scaleV(pose.forward, Math.cos(a) * 380), scaleV(pose.right, Math.sin(a) * 380)));
    });
    const track = frameAt(state.s);
    stage.render({
      camera: { kind: 'ortho', eye: above(pose.position), target: add(pose.position, scaleV(track.forward, 420)), up: track.forward, span: 1050 },
      meshes: [...road(), kartAt(pose, 2.2)],
      lines: [
        { a: gate.p0, b: gate.p1, tone: 'yellow', width: 5 },
        { a: pose.position, b: foot, tone: 'pink', width: 2.2, dash: true },
        { a: pose.position, b: add(pose.position, scaleV(pose.forward, 700)), tone: 'ink', width: 2.4, arrow: true },
        { a: pose.position, b: add(pose.position, scaleV(pose.right, 420)), tone: 'faint', width: 1.6, arrow: true },
        ...arc.slice(1).map((p, k) => ({ a: arc[k], b: p, tone: 'red' as Tone, width: 2.6 })),
      ],
      points: [{ p: foot, tone: 'pink', r: 7 }],
      labels: [
        { p: foot, text: 'p*', tone: 'pink' },
        { p: gate.p0, text: 'p₀', tone: 'ink' },
        { p: gate.p1, text: 'p₁', tone: 'ink' },
        { p: add(pose.position, scaleV(pose.forward, 700)), text: 'forward', tone: 'ink' },
        { p: add(pose.position, scaleV(pose.right, 420)), text: 'right', tone: 'muted' },
      ],
    });
    const side = dot(pose.right, d);
    readout.set([angle.toFixed(3), `${(angle * 180).toFixed(1)}°`, Math.abs(angle) < 0.01 ? 'dead ahead' : side > 0 ? 'to the right' : 'to the left']);
  };
  const anim = animator(stage.root, (dt) => ((state.phase += dt * 0.7), (state.yaw = 0.45 * Math.sin(state.phase))), draw);
  const yaw = range('Point the kart', -1.2, 1.2, 0.01, state.yaw, (v) => ((state.yaw = v), anim.poke()));
  const where = range('Where on the track', 0, 0.999, 0.001, state.s, (v) => ((state.s = v), anim.poke()));
  draw();
  return plate({
    id: 'fig-gate',
    no: 3,
    title: 'Next gate',
    view: 'Top, track-up',
    stage: stage.root,
    controls: [yaw, where],
    readout: readout.root,
    caption:
      'Invisible checkpoint gates span the road. The agent drops a perpendicular onto the next one, then asks a single question: how far would I have to turn to face it? Zero means straight ahead; one means it is behind me.',
    formula: ['t = (pos − p₁) · (p₀ − p₁) / ‖p₀ − p₁‖²', 'p* = p₁ + t (p₀ − p₁),   d̂ = (p* − pos) / ‖p* − pos‖', 'angle = atan2(right · d̂, forward · d̂) / π'],
  });
}

// Fig. 4 — how sharply the road bends ahead
const curvatures = frames.map((_, i) => curvatureAt(i / SAMPLES));
export function bendAhead(): HTMLElement {
  const stage = wireStage(1.6, 'Top view of the whole figure-8, the centre line coloured by how sharply it bends, with three probes ahead of the kart');
  const state = { s: 0.05 };
  const readout = readoutCells(['Near (+0.02)', 'Mid (+0.04)', 'Far (+0.06)']);
  const offsets = [0.02, 0.04, 0.06];
  const centre: Vec3 = [0, 0, 0];
  const draw = () => {
    const pose = poseAt(state.s, 0, 0);
    const lines: NonNullable<Scene['lines']> = [];
    for (let i = 0; i < SAMPLES; i++) {
      const k = curvatures[i];
      const tone: Tone = Math.abs(k) < 0.03 ? 'faint' : k < 0 ? 'blue' : 'red';
      lines.push({ a: sampleCentre(i / SAMPLES), b: sampleCentre((i + 1) / SAMPLES), tone, width: 2 + Math.min(10, Math.abs(k) * 90) });
    }
    const probes = offsets.map((o) => sampleCentre(state.s + o));
    for (const o of offsets) {
      const b = sampleCentre(state.s + o - 0.02);
      const m = sampleCentre(state.s + o);
      const a = sampleCentre(state.s + o + 0.02);
      lines.push({ a: b, b: m, tone: 'ink', width: 1.2 }, { a: m, b: a, tone: 'ink', width: 1.2 });
    }
    stage.render({
      camera: { kind: 'ortho', eye: above(centre), target: centre, up: [0, 0, -1], span: 1850 },
      meshes: [{ mesh: roadMesh, tone: 'faint' }, kartAt(pose, 2.6)],
      lines,
      points: probes.map((p) => ({ p, tone: 'ink' as Tone, r: 8 })),
      labels: probes.map((p, i) => ({ p, text: ['N', 'M', 'F'][i], tone: 'ink' as Tone, dx: 12, dy: -12, size: 24 })),
    });
    readout.set(offsets.map((o) => curvatureAt(state.s + o).toFixed(3)));
  };
  const anim = animator(stage.root, (dt) => (state.s = (state.s + dt * 0.02) % 1), draw);
  const where = range('Where on the track', 0, 0.999, 0.001, state.s, (v) => ((state.s = v), anim.poke()));
  draw();
  return plate({
    id: 'fig-bend',
    no: 4,
    title: 'Bend ahead',
    view: 'Top, whole circuit',
    stage: stage.root,
    controls: [where],
    readout: readout.root,
    caption:
      'Three probes run a little way ahead of the kart along the centre line (N, M, F). At each one, the agent compares the direction coming in with the direction going out. Blue bends one way, red the other, and thicker means sharper. On the real circuit, curves like these were where the agent lost its time (see Fig. 7).',
    formula: ['b, m, a = centre(s + o − 0.02), centre(s + o), centre(s + o + 0.02)', 'κ = signed_angle(m − b, a − m) / π  ∈ [−1, 1]', 'signed_angle(u, v) = atan2(det[u; v], u · v)'],
  });
}

// Fig. 5 — slip while snaking
export function slip(): HTMLElement {
  const stage = wireStage(1.25, 'Top view of a kart zig-zagging down a straight, with arrows for where it points and where it moves');
  const state = { phase: 0, s: 0.84, manual: null as number | null, charge: 0, lastSign: 0 };
  const readout = readoutCells(['Slip ÷ π', 'Pointing', 'Mini-turbo charge']);
  const trail: Vec3[] = [];
  const meter = h('span', { class: 'plate__meter', 'aria-hidden': 'true' }, ...Array.from({ length: 4 }, () => h('i', {})));
  const draw = () => {
    const swing = state.manual ?? 0.42 * Math.sin(state.phase);
    const lateral = 0.32 * Math.sin(state.phase - 1.1);
    const pose = poseAt(state.s, lateral, swing);
    const track = frameAt(state.s);
    // the kart moves mostly along the road while its nose swings across it
    const velocity = add(scaleV(track.forward, 1), scaleV(track.right, 0.18 * Math.cos(state.phase - 1.1)));
    const value = slipAngle(xz(pose.forward), xz(velocity));
    const a = value * Math.PI;
    const arc: Vec3[] = Array.from({ length: 13 }, (_, k) => {
      const t = (-a * k) / 12;
      return add(pose.position, add(scaleV(pose.forward, Math.cos(t) * 320), scaleV(pose.right, Math.sin(t) * 320)));
    });
    const lines: NonNullable<Scene['lines']> = [
      { a: pose.position, b: add(pose.position, scaleV(pose.forward, 650)), tone: 'ink', width: 2.6, arrow: true },
      { a: pose.position, b: add(pose.position, scaleV(velocity, 650 / Math.hypot(...velocity))), tone: 'blue', width: 2.6, arrow: true },
      ...arc.slice(1).map((p, k) => ({ a: arc[k], b: p, tone: 'red' as Tone, width: 2.4 })),
      ...trail.slice(1).map((p, k) => ({ a: trail[k], b: p, tone: 'faint' as Tone, width: 1.4, dash: true })),
    ];
    stage.render({
      camera: { kind: 'ortho', eye: above(pose.position), target: add(pose.position, scaleV(track.forward, 300)), up: track.forward, span: 1300 },
      meshes: [...road(), kartAt(pose)],
      lines,
      labels: [
        { p: add(pose.position, scaleV(pose.forward, 650)), text: 'pointing', tone: 'ink' },
        { p: add(pose.position, scaleV(velocity, 650 / Math.hypot(...velocity))), text: 'moving', tone: 'blue', anchor: 'end', dx: -10 },
      ],
    });
    const lit = Math.round(state.charge);
    meter.querySelectorAll('i').forEach((cell, k) => cell.classList.toggle('is-on', k < lit));
    readout.set([value.toFixed(3), swing > 0.05 ? 'right of the road' : swing < -0.05 ? 'left of the road' : 'along the road', lit >= 4 ? 'boost!' : `${lit} / 4`]);
  };
  const anim = animator(
    stage.root,
    (dt) => {
      state.phase += dt * 2.4;
      state.s = (state.s + dt * 0.006) % 1;
      const sign = Math.sign(Math.sin(state.phase));
      // each swing to the other side adds charge; a full meter releases a mini-turbo
      if (sign !== state.lastSign && sign !== 0) state.charge = state.charge >= 4 ? 0 : state.charge + 1;
      state.lastSign = sign;
      const pose = poseAt(state.s, 0.32 * Math.sin(state.phase - 1.1), 0);
      trail.push(pose.position);
      if (trail.length > 70) trail.shift();
      state.manual = null;
    },
    draw,
  );
  const swing = range('Swing the nose', -0.8, 0.8, 0.01, 0, (v) => ((state.manual = v), anim.poke()));
  draw();
  return plate({
    id: 'fig-slip',
    no: 5,
    title: 'Slip & snaking',
    view: 'Top, track-up',
    stage: stage.root,
    controls: [swing, h('div', { class: 'plate__meter-wrap' }, h('span', {}, 'Drift charge'), meter)],
    readout: readout.root,
    caption:
      'Speedrunners zig-zag down straights, called snaking, because every swing charges a mini-turbo. The slip angle measures how far the kart points away from the way it is actually moving. It is how the agent can tell a controlled drift from a skid.',
    formula: ['slip = signed_angle(heading_xz, velocity_xz) / π', 'drift progress = (left + right charge) / 4', 'mini-turbo on release once the charge is full'],
  });
}

// Fig. 6 — reading the road ahead to pick a specialist
function solveCubic(xs: number[], ys: number[]): number[] {
  // least squares for y = a0 + a1 x + a2 x² + a3 x³ through the normal equations
  const n = 4;
  const A = Array.from({ length: n }, () => new Array(n + 1).fill(0));
  xs.forEach((x, k) => {
    const p = [1, x, x * x, x * x * x];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) A[i][j] += p[i] * p[j];
      A[i][n] += p[i] * ys[k];
    }
  });
  for (let i = 0; i < n; i++) A[i][i] += 1e-9;
  for (let c = 0; c < n; c++) {
    let pivot = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[pivot][c])) pivot = r;
    [A[c], A[pivot]] = [A[pivot], A[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k];
    }
  }
  return A.map((row, i) => row[n] / row[i]);
}

function router(): HTMLElement {
  const stage = wireStage(1.25, 'Top view of the road ahead of the kart with a fitted curve, which decides which specialist driver takes over');
  const state = { s: 0.7 };
  const readout = readoutCells(['a₀  offset', 'a₁  heading', 'a₂  bend', 'a₃  twist']);
  const sw = document.createElementNS(svgNs, 'svg');
  sw.setAttribute('viewBox', '0 0 400 150');
  sw.setAttribute('class', 'switch');
  sw.setAttribute('role', 'img');
  sw.innerHTML = `<title>Railway switch routing control</title>
    <path class="switch__rail" d="M10 75H120"/><path class="switch__rail switch__straight" d="M120 75L300 30"/><path class="switch__rail switch__corner" d="M120 75L300 120"/>
    <rect class="switch__box" x="4" y="58" width="92" height="34"/><text x="50" y="80" text-anchor="middle">reader</text>
    <text class="switch__label switch__straight-label" x="306" y="34">straights</text><text class="switch__label switch__corner-label" x="306" y="124">corners</text>`;
  const draw = () => {
    const pose = poseAt(state.s, 0, 0);
    const ahead = Array.from({ length: 14 }, (_, k) => sampleCentre(state.s + (k / 13) * 0.07));
    const local = ahead.map((p) => {
      const d = sub(p, pose.position);
      return [dot(d, pose.forward) / 1000, dot(d, pose.right) / 1000];
    });
    const coeffs = solveCubic(local.map((p) => p[0]), local.map((p) => p[1]));
    const reach = Math.max(...local.map((p) => p[0]));
    const bend = Math.abs(coeffs[2]) * reach * reach + Math.abs(coeffs[3]) * reach ** 3;
    const corner = bend > 0.22;
    const fitted: Vec3[] = Array.from({ length: 30 }, (_, k) => {
      const x = (reach * k) / 29;
      const y = coeffs[0] + coeffs[1] * x + coeffs[2] * x * x + coeffs[3] * x ** 3;
      return add(pose.position, add(scaleV(pose.forward, x * 1000), scaleV(pose.right, y * 1000)));
    });
    stage.render({
      camera: { kind: 'ortho', eye: above(pose.position), target: add(pose.position, scaleV(pose.forward, 1200)), up: pose.forward, span: 1700 },
      meshes: [...road(), kartAt(pose)],
      lines: fitted.slice(1).map((p, k) => ({ a: fitted[k], b: p, tone: corner ? ('red' as Tone) : ('blue' as Tone), width: 3.4 })),
      points: ahead.map((p) => ({ p, tone: 'ink' as Tone, r: 5 })),
    });
    sw.dataset.route = corner ? 'corner' : 'straight';
    readout.set(coeffs.map((c) => c.toFixed(2)));
  };
  const anim = animator(stage.root, (dt) => (state.s = (state.s + dt * 0.012) % 1), draw);
  const where = range('Where on the track', 0, 0.999, 0.001, state.s, (v) => ((state.s = v), anim.poke()));
  draw();
  const figure = plate({
    id: 'fig-router',
    no: 6,
    title: 'Hierarchy router',
    view: 'Top, kart-up · simplified',
    stage: stage.root,
    controls: [where],
    readout: readout.root,
    caption:
      'One driver for everything hit a ceiling, so the road ahead is summarised as the coefficients of a small polynomial and used to flip a switch, handing the wheel to a specialist sub-policy for that kind of stretch. This drawing simplifies the routing idea to two specialists.',
    formula: ['fit  lateral(x) ≈ a₀ + a₁x + a₂x² + a₃x³  over the next stretch', 'bend = |a₂|·x² + |a₃|·x³  at the end of the window', 'route → corner specialist if bend is large, else straights'],
  });
  figure.querySelector('.plate__controls')!.after(sw);
  return figure;
}

export function mathPlates(): HTMLElement[] {
  return [rayFan(), bridge(), gateAngle(), bendAhead(), slip(), router()];
}

// the turning kart-and-track drawing at the head of the feature
export function heroStage(): SVGSVGElement {
  const stage = wireStage(1.5, 'A wireframe kart driving the stylised figure-8 circuit, firing three wall rays');
  const state = { s: 0.2, orbit: 0.9 };
  const draw = () => {
    const pose = poseAt(state.s, 0, 0);
    const sense = collisionDistances(boundary, pose.position, pose, 3, RAY_MAX);
    const r = 7600;
    stage.render({
      camera: { kind: 'persp', eye: [Math.cos(state.orbit) * r, 4200, Math.sin(state.orbit) * r], target: [0, 0, 0], fov: 38 },
      meshes: [...road(), kartAt(pose, 6)],
      lines: sense.directions.map((d, i) => ({ a: pose.position, b: add(pose.position, scaleV(d, sense.t[i])), tone: rayTone(sense.t[i]), width: 2.4 })),
    });
  };
  animator(stage.root, (dt) => ((state.s = (state.s + dt * 0.03) % 1), (state.orbit += dt * 0.05)), draw);
  draw();
  return stage.root;
}

// a small still of the kart for the story grid
export function kartStill(): SVGSVGElement {
  const stage = wireStage(1.4, 'A wireframe kart');
  const pose: Frame = { position: [0, 0, 0], forward: [0, 0, 1], right: [-1, 0, 0], up: [0, 1, 0] };
  stage.render({ camera: { kind: 'persp', eye: [260, 200, 300], target: [0, 45, 0], fov: 40 }, meshes: [kartAt(pose, 1)] });
  return stage.root;
}
