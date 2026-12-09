import type { Point2D } from '../types/orthosis';

export function polygonArea(poly: Point2D[]): number {
  if (poly.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

export function polygonPerimeter(poly: Point2D[]): number {
  if (poly.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

export function polygonBounds(poly: Point2D[]): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  if (poly.length === 0) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, maxX, minY, maxY };
}

export function pointInPolygon(pt: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function distPointToSegment(p: Point2D, a: Point2D, b: Point2D): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const wx = p.x - a.x;
  const wy = p.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-12) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
  const px = a.x + t * vx;
  const py = a.y + t * vy;
  return Math.hypot(p.x - px, p.y - py);
}

export function minDistanceToPolygonEdges(p: Point2D, poly: Point2D[]): number {
  if (poly.length < 2) return Infinity;
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const d = distPointToSegment(p, poly[i], poly[(i + 1) % poly.length]);
    if (d < best) best = d;
  }
  return best;
}

function segmentsIntersect(a: Point2D, b: Point2D, c: Point2D, d: Point2D): boolean {
  const ccw = (p1: Point2D, p2: Point2D, p3: Point2D) =>
    (p3.y - p1.y) * (p2.x - p1.x) > (p2.y - p1.y) * (p3.x - p1.x);
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

export function polygonsOverlapOrTooClose(
  polyA: Point2D[],
  polyB: Point2D[],
  minClearance = 0
): boolean {
  const bA = polygonBounds(polyA);
  const bB = polygonBounds(polyB);
  if (
    bA.maxX + minClearance < bB.minX ||
    bB.maxX + minClearance < bA.minX ||
    bA.maxY + minClearance < bB.minY ||
    bB.maxY + minClearance < bA.minY
  ) {
    return false;
  }

  for (const p of polyA) {
    if (pointInPolygon(p, polyB)) return true;
    if (minClearance > 0 && minDistanceToPolygonEdges(p, polyB) < minClearance) return true;
  }
  for (const p of polyB) {
    if (pointInPolygon(p, polyA)) return true;
    if (minClearance > 0 && minDistanceToPolygonEdges(p, polyA) < minClearance) return true;
  }

  for (let i = 0; i < polyA.length; i++) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    for (let j = 0; j < polyB.length; j++) {
      const b1 = polyB[j];
      const b2 = polyB[(j + 1) % polyB.length];
      if (segmentsIntersect(a1, a2, b1, b2)) return true;
    }
  }
  return false;
}

export function polygonStrictlyInsideWithMargin(
  inner: Point2D[],
  outer: Point2D[],
  edgeMargin: number,
  regionPoly?: Point2D[]
): boolean {
  for (const p of inner) {
    if (!pointInPolygon(p, outer)) return false;
    if (regionPoly && !pointInPolygon(p, regionPoly)) return false;
    if (edgeMargin > 0 && minDistanceToPolygonEdges(p, outer) < edgeMargin) return false;
  }
  // Also check midpoints of edges so long segments cannot clip corners
  for (let i = 0; i < inner.length; i++) {
    const a = inner[i];
    const b = inner[(i + 1) % inner.length];
    const mid = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
    if (!pointInPolygon(mid, outer)) return false;
    if (regionPoly && !pointInPolygon(mid, regionPoly)) return false;
    if (edgeMargin > 0 && minDistanceToPolygonEdges(mid, outer) < edgeMargin) return false;
  }
  return true;
}

/**
 * Sutherland-Hodgman clip of a polygon against horizontal band [yMin, yMax].
 */
export function clipPolygonToYBand(
  poly: Point2D[],
  yMin: number,
  yMax: number
): Point2D[] {
  const clipHalfPlane = (
    pts: Point2D[],
    inside: (p: Point2D) => boolean,
    intersect: (a: Point2D, b: Point2D) => Point2D
  ): Point2D[] => {
    if (pts.length === 0) return [];
    const out: Point2D[] = [];
    for (let i = 0; i < pts.length; i++) {
      const curr = pts[i];
      const prev = pts[(i + pts.length - 1) % pts.length];
      const currIn = inside(curr);
      const prevIn = inside(prev);
      if (currIn) {
        if (!prevIn) out.push(intersect(prev, curr));
        out.push(curr);
      } else if (prevIn) {
        out.push(intersect(prev, curr));
      }
    }
    return out;
  };

  const intersectY = (yLine: number) => (a: Point2D, b: Point2D): Point2D => {
    const dy = b.y - a.y;
    if (Math.abs(dy) < 1e-9) return { x: a.x, y: yLine };
    const t = (yLine - a.y) / dy;
    return { x: a.x + t * (b.x - a.x), y: yLine };
  };

  const clippedTop = clipHalfPlane(poly, (p) => p.y >= yMin, intersectY(yMin));
  return clipHalfPlane(clippedTop, (p) => p.y <= yMax, intersectY(yMax));
}

export function createEllipsePolygon(
  cx: number,
  cy: number,
  majorAxis: number,
  minorAxis: number,
  angleDeg: number,
  segments = 24
): Point2D[] {
  const rx = majorAxis * 0.5;
  const ry = minorAxis * 0.5;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const pts: Point2D[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const lx = rx * Math.cos(theta);
    const ly = ry * Math.sin(theta);
    pts.push({
      x: cx + lx * cos - ly * sin,
      y: cy + lx * sin + ly * cos,
    });
  }
  return pts;
}

export function createHexagonPolygon(
  cx: number,
  cy: number,
  majorAxis: number,
  minorAxis: number,
  angleDeg: number
): Point2D[] {
  const rx = majorAxis * 0.5;
  const ry = minorAxis * 0.5;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const pts: Point2D[] = [];
  for (let i = 0; i < 6; i++) {
    const theta = (i / 6) * Math.PI * 2;
    const lx = rx * Math.cos(theta);
    const ly = ry * Math.sin(theta);
    pts.push({
      x: cx + lx * cos - ly * sin,
      y: cy + lx * sin + ly * cos,
    });
  }
  return pts;
}

export function createRoundedSlotPolygon(
  cx: number,
  cy: number,
  width: number,
  length: number
): Point2D[] {
  const hw = width * 0.5;
  const hl = length * 0.5;
  const r = Math.min(hw, hl);
  const straightY = hl - r;
  const pts: Point2D[] = [];
  const capSteps = 6;

  // Top semicircle
  for (let i = 0; i <= capSteps; i++) {
    const a = Math.PI + (i / capSteps) * Math.PI;
    pts.push({ x: cx + r * Math.cos(a), y: cy - straightY + r * Math.sin(a) });
  }
  // Bottom semicircle
  for (let i = 0; i <= capSteps; i++) {
    const a = (i / capSteps) * Math.PI;
    pts.push({ x: cx + r * Math.cos(a), y: cy + straightY + r * Math.sin(a) });
  }
  return pts;
}

/**
 * Computes the union area of a set of polygons clipped inside a region polygon,
 * avoiding any double-counting when polygons overlap each other or cross boundaries.
 * Uses deterministic high-resolution scanline interval union (0.25 mm pitch in Y).
 */
export function computeClippedUnionArea(
  regionPoly: Point2D[],
  cutoutPolys: Point2D[][],
  stepY = 0.25
): number {
  if (regionPoly.length < 3 || cutoutPolys.length === 0) return 0;
  const rb = polygonBounds(regionPoly);
  const cutoutBounds = cutoutPolys.map((p) => polygonBounds(p));

  const scanIntervals = (poly: Point2D[], y: number): Array<[number, number]> => {
    const xs: number[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
        const t = (y - a.y) / (b.y - a.y);
        xs.push(a.x + t * (b.x - a.x));
      }
    }
    xs.sort((u, v) => u - v);
    const res: Array<[number, number]> = [];
    for (let i = 0; i + 1 < xs.length; i += 2) {
      if (xs[i + 1] > xs[i]) res.push([xs[i], xs[i + 1]]);
    }
    return res;
  };

  let area = 0;
  for (let y = rb.minY + stepY * 0.5; y < rb.maxY; y += stepY) {
    const regIntervals = scanIntervals(regionPoly, y);
    if (regIntervals.length === 0) continue;

    const rawCutouts: Array<[number, number]> = [];
    for (let k = 0; k < cutoutPolys.length; k++) {
      const cb = cutoutBounds[k];
      if (y < cb.minY || y > cb.maxY) continue;
      const segs = scanIntervals(cutoutPolys[k], y);
      for (const [x0, x1] of segs) {
        // Intersect cutout segment with each region interval
        for (const [rx0, rx1] of regIntervals) {
          const ix0 = Math.max(x0, rx0);
          const ix1 = Math.min(x1, rx1);
          if (ix1 > ix0) rawCutouts.push([ix0, ix1]);
        }
      }
    }

    if (rawCutouts.length === 0) continue;
    rawCutouts.sort((a, b) => a[0] - b[0]);
    let curStart = rawCutouts[0][0];
    let curEnd = rawCutouts[0][1];
    let lineLen = 0;
    for (let i = 1; i < rawCutouts.length; i++) {
      const [s, e] = rawCutouts[i];
      if (s <= curEnd) {
        if (e > curEnd) curEnd = e;
      } else {
        lineLen += curEnd - curStart;
        curStart = s;
        curEnd = e;
      }
    }
    lineLen += curEnd - curStart;
    area += lineLen * stepY;
  }

  return area;
}

export function polygonToSvgPath(poly: Point2D[]): string {
  if (poly.length === 0) return '';
  return (
    'M' +
    poly.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' L') +
    ' Z'
  );
}

/**
 * Computes horizontal [leftX, rightX] span at longitudinal coordinate y for an outline polygon.
 */
export function horizontalBoundsAtY(
  poly: Point2D[],
  y: number
): { l: number; r: number } | null {
  const xs: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
      const t = (y - a.y) / (b.y - a.y);
      xs.push(a.x + t * (b.x - a.x));
    }
  }
  if (xs.length < 2) return null;
  xs.sort((u, v) => u - v);
  return { l: xs[0], r: xs[xs.length - 1] };
}
