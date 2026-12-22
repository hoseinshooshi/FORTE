import * as THREE from 'three';
import type { ComputedOrthosis, OrthosisDesignState, Point2D, RegionKey } from '../types/orthosis';
import { polygonToSvgPath } from './polygon2d';

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadPatternSvg(state: OrthosisDesignState, computed: ComputedOrthosis) {
  const { bounds, outline, tEllipse, strapSlots, regions } = computed;
  const pad = 10;
  const x = (bounds.minX - pad).toFixed(2);
  const y = (bounds.minY - pad).toFixed(2);
  const w = (bounds.width + pad * 2).toFixed(2);
  const h = (bounds.length + pad * 2).toFixed(2);

  const holesSvg = (['forearm', 'wrist', 'palm'] as RegionKey[])
    .flatMap((rk) => regions[rk].holes)
    .map((hole) => `<path d="${polygonToSvgPath(hole.polygon)}" fill="none" stroke="#1B2B29" stroke-width="0.4" />`)
    .join('\n  ');

  const slotsSvg = strapSlots
    .map((s) => `<path d="${polygonToSvgPath(s.polygon)}" fill="none" stroke="#6A4FB8" stroke-width="0.4" />`)
    .join('\n  ');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="${x} ${y} ${w} ${h}">
  <path d="${polygonToSvgPath(outline)}" fill="none" stroke="#1B2B29" stroke-width="0.6" />
  <path d="${polygonToSvgPath(tEllipse.polygon)}" fill="none" stroke="#7A1E3A" stroke-width="0.5" />
  ${holesSvg}
  ${slotsSvg}
</svg>`;

  triggerDownload(`hand-orthosis-cad-${state.side}-pattern.svg`, svg, 'image/svg+xml');
}

function signedArea(poly: Point2D[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s * 0.5;
}

export function downloadOrthosisStl(state: OrthosisDesignState, computed: ComputedOrthosis) {
  const lines: string[] = ['solid FoRTE_Orthosis'];

  (['forearm', 'wrist', 'palm'] as RegionKey[]).forEach((rk) => {
    const reg = computed.regions[rk];
    if (reg.polygon.length < 3) return;
    const outer = signedArea(reg.polygon) < 0 ? [...reg.polygon].reverse() : reg.polygon;
    const shape = new THREE.Shape();
    shape.moveTo(outer[0].x, outer[0].y);
    for (let i = 1; i < outer.length; i++) shape.lineTo(outer[i].x, outer[i].y);
    shape.closePath();

    const holePolys: Point2D[][] = reg.holes.map((h) => h.polygon);
    for (const s of computed.strapSlots) {
      if (s.region === rk) holePolys.push(s.polygon);
    }
    if (rk === 'palm') holePolys.push(computed.tEllipse.polygon);

    for (const hp of holePolys) {
      if (hp.length < 3) continue;
      const pts = signedArea(hp) > 0 ? [...hp].reverse() : hp;
      const p = new THREE.Path();
      p.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) p.lineTo(pts[i].x, pts[i].y);
      p.closePath();
      shape.holes.push(p);
    }

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: reg.thickness,
      bevelEnabled: false,
      curveSegments: 10,
    });
    const nonIdx = geo.toNonIndexed();
    nonIdx.computeVertexNormals();
    const pos = nonIdx.attributes.position;
    const norm = nonIdx.attributes.normal;
    for (let i = 0; i < pos.count; i += 3) {
      lines.push(
        `  facet normal ${norm.getX(i).toFixed(4)} ${norm.getY(i).toFixed(4)} ${norm.getZ(i).toFixed(4)}`
      );
      lines.push('    outer loop');
      for (let k = 0; k < 3; k++) {
        lines.push(
          `      vertex ${pos.getX(i + k).toFixed(3)} ${pos.getY(i + k).toFixed(3)} ${pos.getZ(i + k).toFixed(3)}`
        );
      }
      lines.push('    endloop');
      lines.push('  endfacet');
    }
    geo.dispose();
    nonIdx.dispose();
  });

  lines.push('endsolid FoRTE_Orthosis');
  triggerDownload(`hand-orthosis-cad-${state.side}.stl`, lines.join('\n'), 'model/stl');
}

export function downloadDesignJson(state: OrthosisDesignState, computed: ComputedOrthosis) {
  const payload = {
    application: 'FoRTE',
    exportedAt: new Date().toISOString(),
    side: state.side,
    material: state.material,
    measurementsMm: state.measurements,
    regionalThicknessMm: state.thickness,
    plaInsertAtWrist: state.plaInsertAtWrist,
    boundsMm: computed.bounds,
    totals: computed.totals,
    regions: {
      forearm: computed.regions.forearm.ventStats,
      wrist: computed.regions.wrist.ventStats,
      palm: computed.regions.palm.ventStats,
    },
  };
  triggerDownload(
    `hand-orthosis-cad-${state.side}-report.json`,
    JSON.stringify(payload, null, 2),
    'application/json'
  );
}
