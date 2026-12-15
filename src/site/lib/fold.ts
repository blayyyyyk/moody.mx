// Paper-fold geometry shared by the poster cover and the section headings. A crease is a point and an
// angle in degrees; folding reflects the paper beyond the crease across it, so every outline stays
// physically consistent with the creases that produced it.
export type Point = [number, number];
export type Line = { at: Point; angle: number };

export function reflect([x, y]: Point, { at: [px, py], angle }: Line): Point {
  const t = (2 * angle * Math.PI) / 180;
  const dx = x - px;
  const dy = y - py;
  return [px + dx * Math.cos(t) + dy * Math.sin(t), py + dx * Math.sin(t) - dy * Math.cos(t)];
}

export function side([x, y]: Point, { at: [px, py], angle }: Line): number {
  const t = (angle * Math.PI) / 180;
  return Math.cos(t) * (y - py) - Math.sin(t) * (x - px);
}

// keeps the part of a convex polygon on the same side of the line as `keep`
export function clip(polygon: Point[], line: Line, keep: Point): Point[] {
  const sign = Math.sign(side(keep, line)) || 1;
  const out: Point[] = [];
  polygon.forEach((p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    const sp = side(p, line) * sign;
    const sq = side(q, line) * sign;
    if (sp >= 0) out.push(p);
    if (sp >= 0 !== sq >= 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
}

export const path = (polygon: Point[]) =>
  polygon.length < 3 ? 'M0 0Z' : `M${polygon.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')}Z`;

export const mirror = ({ at: [x, y], angle }: Line) =>
  `translate(${x.toFixed(3)} ${y.toFixed(3)}) rotate(${angle.toFixed(4)}) scale(1 -1) rotate(${(-angle).toFixed(4)}) translate(${(-x).toFixed(3)} ${(-y).toFixed(3)})`;

export interface Rect { left: number; right: number; top: number; bottom: number }

export const rectPolygon = ({ left, right, top, bottom }: Rect): Point[] => [
  [left, top],
  [right, top],
  [right, bottom],
  [left, bottom],
];

// Z-fold: the sheet folds up over crease 1, then back down over crease 2 (both in folded coordinates),
// leaving an upright top, a blank strip showing the back, and a flap showing the front again.
export function zFold(sheet: Rect, crease1: Line, crease2: Line) {
  const polygon = rectPolygon(sheet);
  const topCorner: Point = [sheet.left, sheet.top];
  const bottomCorner: Point = [sheet.left, sheet.bottom];
  // crease 2 as it lies on the unfolded sheet: crease 1 is its own mirror, so reflect crease 2 across it
  const crease2OnSheet: Line = { at: reflect(crease2.at, crease1), angle: 2 * crease1.angle - crease2.angle };
  const below = clip(polygon, crease1, bottomCorner);
  return {
    top: path(clip(polygon, crease1, topCorner)),
    strip: path(clip(below, crease2OnSheet, crease1.at).map((p) => reflect(p, crease1))),
    flapOnSheet: path(clip(below, crease2OnSheet, bottomCorner)),
    // SVG applies the rightmost transform first: fold up over crease 1, then back down over crease 2
    flapTransform: `${mirror(crease2)} ${mirror(crease1)}`,
  };
}

// Single dog-ear: the corner beyond the crease folds over onto the sheet.
export function cornerFold(sheet: Rect, crease: Line, corner: Point) {
  const polygon = rectPolygon(sheet);
  const centre: Point = [(sheet.left + sheet.right) / 2, (sheet.top + sheet.bottom) / 2];
  const flap = clip(polygon, crease, corner);
  return {
    body: path(clip(polygon, crease, centre)),
    flap: path(flap.map((p) => reflect(p, crease))),
    hidden: path(flap),
  };
}
