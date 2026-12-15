import { svgNs } from '../lib/dom';
import { dot, lookAt, multiply, normalize, orthographic, perspective, project, sub, cross, type Vec3 } from '../lib/wire-math';

// Line-art figures drawn as projected SVG rather than WebGL: the same thin, misregistered ink as the
// book on the Publications poster, but crisp labels, no extra GL contexts beside the field, and cheap
// enough to re-project every frame. Meshes carry their faces so edges facing away can be culled.

export interface WireMesh {
  positions: Vec3[];
  edges: [number, number][];
  // triangles or quads; when present, only edges of camera-facing faces are drawn
  faces?: number[][];
}

export type Tone = 'ink' | 'faint' | 'red' | 'blue' | 'pink' | 'yellow' | 'green' | 'muted';

export interface Camera {
  kind: 'ortho' | 'persp';
  eye: Vec3;
  target: Vec3;
  up?: Vec3;
  // vertical field of view for perspective, half-height in world units for orthographic
  fov?: number;
  span?: number;
}

export interface Scene {
  camera: Camera;
  meshes?: { mesh: WireMesh; tone?: Tone; split?: boolean }[];
  lines?: { a: Vec3; b: Vec3; tone: Tone; width?: number; dash?: boolean; arrow?: boolean; color?: string }[];
  polys?: { points: Vec3[]; tone: Tone; opacity?: number }[];
  points?: { p: Vec3; tone: Tone; r?: number; color?: string }[];
  labels?: { p: Vec3; text: string; tone?: Tone; dx?: number; dy?: number; anchor?: 'start' | 'middle' | 'end'; size?: number }[];
}

const W = 1000;

export function wireStage(aspect: number, label: string): { root: SVGSVGElement; render: (scene: Scene) => void; toScreen: (p: Vec3) => [number, number] } {
  const H = Math.round(W / aspect);
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('class', 'wire-stage');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  svg.innerHTML = `<g class="wire-stage__polys"></g>
    <g class="wire-stage__split wire-stage__split--a" transform="translate(-1.6 0)"></g>
    <g class="wire-stage__split wire-stage__split--b" transform="translate(1.6 0)"></g>
    <g class="wire-stage__art"></g>
    <g class="wire-stage__lines"></g>
    <g class="wire-stage__points"></g>
    <g class="wire-stage__labels"></g>`;
  const polysG = svg.querySelector('.wire-stage__polys')!;
  const art = svg.querySelector('.wire-stage__art')!;
  const splits = svg.querySelectorAll('.wire-stage__split');
  const linesG = svg.querySelector('.wire-stage__lines')!;
  const pointsG = svg.querySelector('.wire-stage__points')!;
  const labelsG = svg.querySelector('.wire-stage__labels')!;
  let matrix = multiply(orthographic(1, aspect, 0.1, 10), lookAt([0, 1, 0.001]));

  const toScreen = (p: Vec3): [number, number] => {
    const [x, y] = project(matrix, p);
    return [((x + 1) / 2) * W, ((1 - y) / 2) * H];
  };
  const fmt = (n: number) => n.toFixed(1);

  const render = (scene: Scene) => {
    const cam = scene.camera;
    const view = lookAt(cam.eye, cam.target, cam.up ?? [0, 1, 0]);
    const proj = cam.kind === 'persp' ? perspective(cam.fov ?? 40, aspect, 1, 20000) : orthographic(cam.span ?? 100, aspect, -20000, 20000);
    matrix = multiply(proj, view);
    const viewDir = normalize(sub(cam.target, cam.eye));

    // meshes: one path per tone, culling edges whose every face points away
    const byTone = new Map<Tone, string>();
    for (const { mesh, tone = 'ink' } of scene.meshes ?? []) {
      let visible: Set<string> | null = null;
      if (mesh.faces) {
        visible = new Set();
        for (const face of mesh.faces) {
          const [a, b, c] = face.map((i) => mesh.positions[i]);
          const n = cross(sub(b, a), sub(c, a));
          const toward = cam.kind === 'persp' ? dot(n, sub(cam.eye, a)) : -dot(n, viewDir);
          if (toward <= 0) continue;
          face.forEach((v, k) => {
            const w = face[(k + 1) % face.length];
            visible!.add(v < w ? `${v}-${w}` : `${w}-${v}`);
          });
        }
      }
      const screen = mesh.positions.map(toScreen);
      let d = byTone.get(tone) ?? '';
      for (const [i, j] of mesh.edges) {
        if (visible && !visible.has(i < j ? `${i}-${j}` : `${j}-${i}`)) continue;
        d += `M${fmt(screen[i][0])} ${fmt(screen[i][1])}L${fmt(screen[j][0])} ${fmt(screen[j][1])}`;
      }
      byTone.set(tone, d);
    }
    const paths = [...byTone].map(([tone, d]) => {
      const path = document.createElementNS(svgNs, 'path');
      path.setAttribute('d', d || 'M0 0');
      path.setAttribute('class', `wire-stage__mesh tone-${tone}`);
      return path;
    });
    // the misregistered fringes behind the ink, as on the cover and the book
    splits.forEach((group) => group.replaceChildren(...paths.map((path) => path.cloneNode() as SVGPathElement)));
    art.replaceChildren(...paths);

    polysG.replaceChildren(
      ...(scene.polys ?? []).map(({ points, tone, opacity = 0.18 }) => {
        const poly = document.createElementNS(svgNs, 'polygon');
        poly.setAttribute('points', points.map((p) => toScreen(p).map(fmt).join(',')).join(' '));
        poly.setAttribute('class', `wire-stage__poly tone-${tone}`);
        poly.setAttribute('fill-opacity', String(opacity));
        return poly;
      }),
    );

    linesG.replaceChildren(
      ...(scene.lines ?? []).map(({ a, b, tone, width = 1.6, dash, arrow, color }) => {
        const [x1, y1] = toScreen(a);
        const [x2, y2] = toScreen(b);
        const line = document.createElementNS(svgNs, 'line');
        line.setAttribute('x1', fmt(x1));
        line.setAttribute('y1', fmt(y1));
        line.setAttribute('x2', fmt(x2));
        line.setAttribute('y2', fmt(y2));
        line.setAttribute('class', `wire-stage__line tone-${tone}${dash ? ' is-dashed' : ''}`);
        line.setAttribute('stroke-width', String(width));
        if (color) line.style.stroke = color;
        if (!arrow) return line;
        // arrowhead as a filled triangle in the line's own tone, pulled back so the shaft ends under it
        const len = Math.hypot(x2 - x1, y2 - y1) || 1;
        const ux = (x2 - x1) / len;
        const uy = (y2 - y1) / len;
        const size = 10 + width * 3;
        const bx = x2 - ux * size;
        const by = y2 - uy * size;
        line.setAttribute('x2', fmt(bx + ux * 2));
        line.setAttribute('y2', fmt(by + uy * 2));
        const head = document.createElementNS(svgNs, 'polygon');
        head.setAttribute('points', `${fmt(x2)},${fmt(y2)} ${fmt(bx - uy * size * 0.45)},${fmt(by + ux * size * 0.45)} ${fmt(bx + uy * size * 0.45)},${fmt(by - ux * size * 0.45)}`);
        head.setAttribute('class', `wire-stage__head tone-${tone}`);
        if (color) head.style.fill = color;
        const group = document.createElementNS(svgNs, 'g');
        group.append(line, head);
        return group;
      }),
    );

    pointsG.replaceChildren(
      ...(scene.points ?? []).map(({ p, tone, r = 5, color }) => {
        const [x, y] = toScreen(p);
        const dotEl = document.createElementNS(svgNs, 'rect');
        // square markers, in keeping with the site's square vocabulary
        dotEl.setAttribute('x', fmt(x - r));
        dotEl.setAttribute('y', fmt(y - r));
        dotEl.setAttribute('width', fmt(r * 2));
        dotEl.setAttribute('height', fmt(r * 2));
        dotEl.setAttribute('class', `wire-stage__point tone-${tone}`);
        if (color) dotEl.style.fill = color;
        return dotEl;
      }),
    );

    labelsG.replaceChildren(
      ...(scene.labels ?? []).map(({ p, text, tone = 'ink', dx = 8, dy = -8, anchor = 'start', size = 19 }) => {
        const [x, y] = toScreen(p);
        const t = document.createElementNS(svgNs, 'text');
        t.setAttribute('x', fmt(x + dx));
        t.setAttribute('y', fmt(y + dy));
        t.setAttribute('text-anchor', anchor);
        t.setAttribute('font-size', String(size));
        t.setAttribute('class', `wire-stage__label tone-${tone}`);
        t.textContent = text;
        return t;
      }),
    );
  };

  return { root: svg, render, toScreen };
}
