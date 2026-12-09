import {
  MATERIAL_DENSITY_G_PER_CM3,
  type AnatomicalLandmarks,
  type CompareVariant,
  type ComputedOrthosis,
  type HandSide,
  type OrthosisDesignState,
  type PatientMeasurements,
  type Point2D,
  type RegionGeometryResult,
  type RegionKey,
  type StrapSlot,
  type TEllipseFeature,
  type VentilationHole,
} from '../types/orthosis';
import {
  clipPolygonToYBand,
  computeClippedUnionArea,
  createEllipsePolygon,
  createHexagonPolygon,
  createRoundedSlotPolygon,
  horizontalBoundsAtY,
  polygonArea,
  polygonBounds,
  polygonPerimeter,
  polygonsOverlapOrTooClose,
  polygonStrictlyInsideWithMargin,
} from './polygon2d';

/**
 * DOCUMENTED PARAMETRIC GEOMETRY ASSUMPTIONS
 *
 * The supplied FoRTE screenshots define the 11 clinical parameters, landmark names,
 * and visual relationships, but do not expose the original proprietary CAD equations.
 * All geometric approximations are isolated in this module and documented below:
 *
 * 1. Coordinate System (2D CAD Pattern Space):
 *    - X: transverse axis across hand and forearm (X = 0 is the anatomical midline).
 *      For Right Hand: -X is radial (thumb side), +X is ulnar (fifth digit side).
 *      For Left Hand: geometry is mirrored across X = 0 (x -> -x, angles negated).
 *    - Y: longitudinal axis running from the distal palm (smaller Y) toward the
 *      proximal forearm (larger Y).
 *    - Z: shell thickness normal to the pattern surface.
 *
 * 2. Anatomical Cross-Section Widths (e, h, i):
 *    - Inner anatomical reference lines represent the projected cross-sectional
 *      diameter from circumference: coreWidth = circumference / PI.
 *      At wrist (e): wristCoreHalf = e / (2 * PI).
 *      At forearm (h): forearmCoreHalf = h / (2 * PI).
 *    - The lateral offset parameter `i` adds the medial/lateral shell wrap flange
 *      beyond the core reference line: outerHalf = coreHalf + i.
 *      On the radial palm (thenar side), an additional anatomical flare proportional
 *      to `0.35 * i` accommodates the thumb web and `t`-ellipse clearance.
 *
 * 3. Distal Hand Landmarks (M II, M V):
 *    - `yWrist` is placed at `max(eM2Distance, eMVDistance) + 14 mm` so the entire
 *      outline lies in positive Y coordinates.
 *    - `yM2 = yWrist - eM2Distance`, `yM5 = yWrist - eMVDistance`.
 *    - Horizontal spacing `dx = sqrt(max(9, m2m5Distance^2 - (eM2Distance - eMVDistance)^2))`,
 *      giving exact Euclidean distance `|M II - M V| = m2m5Distance` (e.g. 16-63-65 triple).
 *    - M II sits at `-0.35 * dx` and M V at `+0.65 * dx` relative to the third-digit midline.
 *
 * 4. Forearm Length (AB) & 2/3 AB Landmark:
 *    - `yForearmEnd = yWrist + AB`.
 *    - `yTwoThirdsAB = yWrist + (2 / 3) * AB`, marking the proximal-to-mid forearm
 *      transition station along the longitudinal axis.
 *
 * 5. Independent t-Ellipse Feature:
 *    - Positioned inside the radial palm/thenar region at `y_t = yWrist - 0.44 * eM2Distance`,
 *      laterally aligned inside the radial palm margin with `2*i` clearance reference.
 *    - Dimensions use `tMajorAxis` (longitudinal at 0 deg) and `tMinorAxis` (transverse),
 *      rotated by `tAngle` degrees (mirrored for left hand).
 */

function mirrorX(pt: Point2D, side: HandSide): Point2D {
  return side === 'left' ? { x: -pt.x, y: pt.y } : pt;
}

function mirrorPoly(poly: Point2D[], side: HandSide): Point2D[] {
  if (side === 'right') return poly;
  // Reverse order after X negation to preserve consistent winding
  return [...poly].reverse().map((p) => ({ x: -p.x, y: p.y }));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1)));
  return t * t * (3 - 2 * t);
}

/**
 * Generates an upright (0 deg = majorAxis vertical/longitudinal) ellipse or hexagon polygon.
 */
function createOrientedEllipse(
  cx: number,
  cy: number,
  majorAxis: number,
  minorAxis: number,
  angleDeg: number,
  segments = 24
): Point2D[] {
  // Swap rx/ry relative to createEllipsePolygon so 0 deg places majorAxis along longitudinal Y
  return createEllipsePolygon(cx, cy, minorAxis, majorAxis, angleDeg, segments);
}

function createOrientedHexagon(
  cx: number,
  cy: number,
  majorAxis: number,
  minorAxis: number,
  angleDeg: number
): Point2D[] {
  return createHexagonPolygon(cx, cy, minorAxis, majorAxis, angleDeg);
}

interface RightHandOutlineData {
  outline: Point2D[];
  innerCoreLeft: Point2D[];
  innerCoreRight: Point2D[];
  landmarks: AnatomicalLandmarks;
  palmEnd: number;
  wristEnd: number;
  forearmEnd: number;
}

function buildRightHandOutline(meas: PatientMeasurements): RightHandOutlineData {
  const {
    wristCircumference: e,
    forearmCircumference: h,
    iOffset: iVal,
    forearmLength: ab,
    eMVDistance,
    m2m5Distance,
    eM2Distance,
  } = meas;

  const yWrist = Math.max(eM2Distance, eMVDistance) + 14;
  const yForearmEnd = yWrist + ab;
  const yTwoThirdsAB = yWrist + (2 / 3) * ab;

  const yM2 = yWrist - eM2Distance;
  const yM5 = yWrist - eMVDistance;
  const dyM = yM5 - yM2; // positive when e-M II > e-M V
  const dxM = Math.sqrt(Math.max(9, m2m5Distance * m2m5Distance - dyM * dyM));

  const m2: Point2D = { x: -0.35 * dxM, y: yM2 };
  const m5: Point2D = { x: 0.65 * dxM, y: yM5 };

  const wristCoreHalf = e / (2 * Math.PI);
  const forearmCoreHalf = h / (2 * Math.PI);
  const wristHalf = wristCoreHalf + iVal;
  const forearmHalf = forearmCoreHalf + iVal;

  const palmEnd =
    yWrist - Math.max(14, Math.min(24, 0.22 * Math.min(eM2Distance, eMVDistance)));
  const wristEnd = yWrist + Math.max(24, Math.min(36, 0.12 * ab));

  // Slope of M II -> M V distal border
  const slope = (m5.y - m2.y) / (m5.x - m2.x);
  const radialCornerPad = Math.max(16, iVal * 1.15);
  const ulnarCornerPad = Math.max(14, iVal * 0.85);
  const radialPalmMaxX = -(wristHalf + iVal * 0.35);

  const radialEdgeX = (y: number): number => {
    if (y <= yWrist) {
      const t = Math.max(0, Math.min(1, (y - yM2) / Math.max(1, yWrist - yM2)));
      const topX = Math.min(m2.x - radialCornerPad, -wristHalf * 0.9);
      const midBulge = Math.sin(t * Math.PI) * (radialPalmMaxX - (topX * (1 - t) - wristHalf * t));
      return topX * (1 - t) - wristHalf * t + midBulge * 0.85;
    }
    // Forearm taper from wristHalf at yWrist to forearmHalf at yForearmEnd (smooth transition across 2/3 AB)
    const u = smoothstep(yWrist, yForearmEnd, y);
    return -(wristHalf + (forearmHalf - wristHalf) * u);
  };

  const ulnarEdgeX = (y: number): number => {
    if (y <= yWrist) {
      const t = Math.max(0, Math.min(1, (y - yM5) / Math.max(1, yWrist - yM5)));
      const topX = Math.max(m5.x + ulnarCornerPad, wristHalf * 0.95);
      const ulnarBulge = Math.sin(t * Math.PI) * (iVal * 0.22);
      return topX * (1 - t) + wristHalf * t + ulnarBulge;
    }
    const u = smoothstep(yWrist, yForearmEnd, y);
    return wristHalf + (forearmHalf - wristHalf) * u;
  };

  const pts: Point2D[] = [];

  // 1. Top-left radial rounded corner leading into M II
  const xRadialTop = radialEdgeX(yM2 + 12);
  const yRadialSlopeCorner = m2.y + slope * (xRadialTop - m2.x);
  const rTL = 12;
  for (let s = 0; s <= 6; s++) {
    const a = Math.PI + (s / 6) * (Math.PI * 0.5);
    pts.push({
      x: xRadialTop + rTL + rTL * Math.cos(a),
      y: yRadialSlopeCorner + rTL + rTL * Math.sin(a),
    });
  }

  // 2. Exact M II and M V distal metacarpal segment
  pts.push({ x: m2.x, y: m2.y });
  pts.push({ x: m5.x, y: m5.y });

  // 3. Top-right ulnar rounded corner after M V
  const xUlnarTop = ulnarEdgeX(yM5 + 12);
  const yUlnarSlopeCorner = m5.y + slope * (xUlnarTop - m5.x);
  const rTR = 12;
  for (let s = 0; s <= 6; s++) {
    const a = -Math.PI * 0.5 + (s / 6) * (Math.PI * 0.5);
    pts.push({
      x: xUlnarTop - rTR + rTR * Math.cos(a),
      y: yUlnarSlopeCorner + rTR + rTR * Math.sin(a),
    });
  }

  // 4. Right (ulnar) descending edge from palm to proximal forearm
  const yRightStart = yUlnarSlopeCorner + rTR + 2;
  const rBot = Math.min(18, forearmHalf * 0.3);
  const yBotStraight = yForearmEnd - rBot;
  const rightSteps = 28;
  for (let s = 1; s <= rightSteps; s++) {
    const y = yRightStart + (s / rightSteps) * (yBotStraight - yRightStart);
    pts.push({ x: ulnarEdgeX(y), y });
  }

  // 5. Bottom-right corner -> proximal edge -> bottom-left corner
  const xBotRight = ulnarEdgeX(yForearmEnd);
  for (let s = 1; s <= 6; s++) {
    const a = (s / 6) * (Math.PI * 0.5);
    pts.push({
      x: xBotRight - rBot + rBot * Math.cos(a),
      y: yBotStraight + rBot * Math.sin(a),
    });
  }
  const xBotLeft = radialEdgeX(yForearmEnd);
  for (let s = 0; s <= 6; s++) {
    const a = Math.PI * 0.5 + (s / 6) * (Math.PI * 0.5);
    pts.push({
      x: xBotLeft + rBot + rBot * Math.cos(a),
      y: yBotStraight + rBot * Math.sin(a),
    });
  }

  // 6. Left (radial) ascending edge from proximal forearm back to top-left corner
  const yLeftEnd = yRadialSlopeCorner + rTL + 2;
  const leftSteps = 28;
  for (let s = 1; s < leftSteps; s++) {
    const y = yBotStraight - (s / leftSteps) * (yBotStraight - yLeftEnd);
    pts.push({ x: radialEdgeX(y), y });
  }

  // Inner anatomical core reference lines (dashed lines in FoRTE diagram)
  const innerCoreLeft: Point2D[] = [];
  const innerCoreRight: Point2D[] = [];
  for (let s = 0; s <= 16; s++) {
    const y = yWrist + (s / 16) * ab;
    const u = smoothstep(yWrist, yForearmEnd, y);
    const hw = wristCoreHalf + (forearmCoreHalf - wristCoreHalf) * u;
    innerCoreLeft.push({ x: -hw, y });
    innerCoreRight.push({ x: hw, y });
  }

  return {
    outline: pts,
    innerCoreLeft,
    innerCoreRight,
    landmarks: {
      yWrist,
      yForearmEnd,
      yTwoThirdsAB,
      wristCoreLeftX: -wristCoreHalf,
      wristCoreRightX: wristCoreHalf,
      forearmCoreLeftX: -forearmCoreHalf,
      forearmCoreRightX: forearmCoreHalf,
      m2,
      m5,
      wristToPalmTopY: Math.min(yM2, yM5),
      wristToForearmStartY: wristEnd,
      twoThirdsABDistanceFromWrist: (2 / 3) * ab,
    },
    palmEnd,
    wristEnd,
    forearmEnd: yForearmEnd,
  };
}

function computeTEllipse(
  meas: PatientMeasurements,
  outlineRight: Point2D[],
  landmarks: AnatomicalLandmarks,
  side: HandSide
): TEllipseFeature {
  const { tMajorAxis, tMinorAxis, tAngle, eM2Distance, iOffset } = meas;
  const yCenter = landmarks.yWrist - 0.44 * eM2Distance;
  const span = horizontalBoundsAtY(outlineRight, yCenter) ?? { l: -55, r: 55 };

  // Place inside the radial/thenar half of the palm, referencing M II and 2*i clearance
  const minSafeX = span.l + tMinorAxis * 0.5 + 6;
  const maxSafeX = span.r - tMinorAxis * 0.5 - 6;
  const desiredX = Math.min(
    landmarks.m2.x * 0.95 - 2,
    span.l + Math.max(iOffset * 1.45, tMinorAxis * 0.5 + 8)
  );
  const cxRight = Math.max(minSafeX, Math.min(maxSafeX, desiredX));

  const cx = side === 'left' ? -cxRight : cxRight;
  const angleDeg = side === 'left' ? -tAngle : tAngle;
  const fullOutline = mirrorPoly(outlineRight, side);

  const polygon = createOrientedEllipse(
    cx,
    yCenter,
    tMajorAxis,
    tMinorAxis,
    angleDeg,
    28
  );
  const insideShell = polygonStrictlyInsideWithMargin(polygon, fullOutline, 1.5);

  return {
    cx,
    cy: yCenter,
    majorAxis: tMajorAxis,
    minorAxis: tMinorAxis,
    angleDeg,
    polygon,
    area: (Math.PI * tMajorAxis * tMinorAxis) / 4,
    insideShell,
  };
}

function regionOfY(y: number, palmEnd: number, wristEnd: number): RegionKey {
  if (y < palmEnd) return 'palm';
  if (y < wristEnd) return 'wrist';
  return 'forearm';
}

function computeStrapSlots(
  state: OrthosisDesignState,
  outline: Point2D[],
  landmarks: AnatomicalLandmarks,
  tEllipse: TEllipseFeature,
  palmEnd: number,
  wristEnd: number,
  forearmEnd: number
): { strapSlots: StrapSlot[]; strapAnchorsY: number[] } {
  const { straps, measurements, side } = state;
  const count = Math.max(1, Math.min(4, Math.round(straps.count)));
  const ab = measurements.forearmLength;
  const eMV = measurements.eMVDistance;
  const bounds = polygonBounds(outline);

  let baseAnchors: number[];
  if (count === 1) {
    baseAnchors = [landmarks.yWrist + 0.14 * ab];
  } else if (count === 2) {
    baseAnchors = [landmarks.yWrist - 0.04 * eMV, landmarks.yWrist + 0.68 * ab];
  } else if (count === 3) {
    baseAnchors = [
      landmarks.yWrist + 0.02 * ab,
      landmarks.yWrist + 0.42 * ab,
      landmarks.yWrist + 0.80 * ab,
    ];
  } else {
    baseAnchors = [
      landmarks.yWrist - 0.22 * eMV,
      landmarks.yWrist + 0.05 * ab,
      landmarks.yWrist + 0.44 * ab,
      landmarks.yWrist + 0.82 * ab,
    ];
  }

  const slotW = straps.slotWidth;
  const slotL = straps.slotLength;
  const minYAllowed = bounds.minY + slotL * 0.5 + 8;
  const maxYAllowed = forearmEnd - slotL * 0.5 - 10;
  const strapSlots: StrapSlot[] = [];
  const strapAnchorsY: number[] = [];

  for (let i = 0; i < count; i++) {
    const manualOffset = straps.autoPosition ? 0 : straps.manualOffsetsMm[i] ?? 0;
    let cy = Math.max(minYAllowed, Math.min(maxYAllowed, baseAnchors[i] + manualOffset));

    const tryBuildPair = (testY: number): StrapSlot[] | null => {
      const topSpan = horizontalBoundsAtY(outline, testY - slotL * 0.5);
      const botSpan = horizontalBoundsAtY(outline, testY + slotL * 0.5);
      if (!topSpan || !botSpan) return null;

      const leftInner = Math.max(topSpan.l, botSpan.l);
      const rightInner = Math.min(topSpan.r, botSpan.r);
      const edgeInset = 7 + slotW * 0.5;
      const cxLeft = leftInner + edgeInset;
      const cxRight = rightInner - edgeInset;
      if (cxRight - cxLeft < slotW * 2 + 12) return null;

      const leftPoly = createRoundedSlotPolygon(cxLeft, testY, slotW, slotL);
      const rightPoly = createRoundedSlotPolygon(cxRight, testY, slotW, slotL);

      const leftValid =
        polygonStrictlyInsideWithMargin(leftPoly, outline, 3.5) &&
        !polygonsOverlapOrTooClose(leftPoly, tEllipse.polygon, 3.0);
      const rightValid =
        polygonStrictlyInsideWithMargin(rightPoly, outline, 3.5) &&
        !polygonsOverlapOrTooClose(rightPoly, tEllipse.polygon, 3.0);

      if (!leftValid || !rightValid) return null;

      const reg = regionOfY(testY, palmEnd, wristEnd);
      const slotArea = polygonArea(leftPoly);
      const radialCx = side === 'right' ? cxLeft : cxRight;
      const ulnarCx = side === 'right' ? cxRight : cxLeft;
      const radialPoly = side === 'right' ? leftPoly : rightPoly;
      const ulnarPoly = side === 'right' ? rightPoly : leftPoly;

      return [
        {
          strapIndex: i,
          side: 'radial',
          region: reg,
          cx: radialCx,
          cy: testY,
          width: slotW,
          length: slotL,
          polygon: radialPoly,
          area: slotArea,
          valid: true,
        },
        {
          strapIndex: i,
          side: 'ulnar',
          region: reg,
          cx: ulnarCx,
          cy: testY,
          width: slotW,
          length: slotL,
          polygon: ulnarPoly,
          area: slotArea,
          valid: true,
        },
      ];
    };

    let pair = tryBuildPair(cy);
    if (!pair) {
      // Search nearby longitudinal coordinates (favoring moving away from t-ellipse)
      for (let delta = 4; delta <= 60; delta += 4) {
        const candDown = Math.min(maxYAllowed, cy + delta);
        pair = tryBuildPair(candDown);
        if (pair) {
          cy = candDown;
          break;
        }
        const candUp = Math.max(minYAllowed, cy - delta);
        pair = tryBuildPair(candUp);
        if (pair) {
          cy = candUp;
          break;
        }
      }
    }

    strapAnchorsY.push(cy);
    if (pair) {
      strapSlots.push(...pair);
    }
  }

  return { strapSlots, strapAnchorsY };
}

function generateRegionVentilation(
  region: RegionKey,
  regionPoly: Point2D[],
  outline: Point2D[],
  tEllipse: TEllipseFeature,
  strapSlots: StrapSlot[],
  alreadyAccepted: VentilationHole[],
  state: OrthosisDesignState
): { holes: VentilationHole[]; averageSpacing: number } {
  const cfg = state.ventilation[region];
  if (!cfg.enabled || regionPoly.length < 3) {
    return { holes: [], averageSpacing: 0 };
  }

  const rBounds = polygonBounds(regionPoly);
  const rWidth = rBounds.maxX - rBounds.minX;
  const rHeight = rBounds.maxY - rBounds.minY;
  if (rWidth < 8 || rHeight < 8) {
    return { holes: [], averageSpacing: 0 };
  }

  // Apply longitudinal boundary insets inside region
  const yBandStart = rBounds.minY + Math.max(0, cfg.boundaryOffsetStart);
  const yBandEnd = rBounds.maxY - Math.max(0, cfg.boundaryOffsetEnd);
  if (yBandEnd <= yBandStart + 2) {
    return { holes: [], averageSpacing: 0 };
  }

  const activeRegionPoly = clipPolygonToYBand(regionPoly, yBandStart, yBandEnd);
  if (activeRegionPoly.length < 3) {
    return { holes: [], averageSpacing: 0 };
  }

  const actBounds = polygonBounds(activeRegionPoly);
  const centerX = (actBounds.minX + actBounds.maxX) * 0.5;
  const centerY = (actBounds.minY + actBounds.maxY) * 0.5;

  const density = Math.max(0.5, Math.min(2.0, cfg.density));
  const effGapX = Math.max(1.2, cfg.spacingX / density);
  const effGapY = Math.max(1.2, cfg.spacingY / density);

  const pitchX = Math.max(4, cfg.minorAxis + effGapX);
  const pitchY =
    cfg.pattern === 'hexagon'
      ? Math.max(4, (cfg.majorAxis + effGapY) * 0.866)
      : Math.max(4, cfg.majorAxis + effGapY);

  const effAngle = state.side === 'left' ? -cfg.angle : cfg.angle;
  const rad = (effAngle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const diag = Math.hypot(
    actBounds.maxX - actBounds.minX,
    actBounds.maxY - actBounds.minY
  );
  const maxCols = Math.ceil(diag / pitchX) + 2;
  const maxRows = Math.ceil(diag / pitchY) + 2;

  const minHoleWall = Math.max(1.0, Math.min(effGapX, effGapY) * 0.45);
  const regionHoles: VentilationHole[] = [];

  for (let r = -maxRows; r <= maxRows; r++) {
    const stagger = (Math.abs(r) % 2 === 1 ? 0.5 : 0) * pitchX;
    const ly = r * pitchY;
    for (let c = -maxCols; c <= maxCols; c++) {
      const lx = c * pitchX + stagger;
      const cx = centerX + lx * cos - ly * sin;
      const cy = centerY + lx * sin + ly * cos;

      if (
        cx < actBounds.minX ||
        cx > actBounds.maxX ||
        cy < actBounds.minY ||
        cy > actBounds.maxY
      ) {
        continue;
      }

      const holePoly =
        cfg.pattern === 'hexagon'
          ? createOrientedHexagon(cx, cy, cfg.majorAxis, cfg.minorAxis, effAngle)
          : createOrientedEllipse(cx, cy, cfg.majorAxis, cfg.minorAxis, effAngle, 20);

      // 1. Must stay inside active region polygon & full outline with edgeMargin
      if (
        !polygonStrictlyInsideWithMargin(
          holePoly,
          outline,
          cfg.edgeMargin,
          activeRegionPoly
        )
      ) {
        continue;
      }

      // 2. Must not intersect t-ellipse feature
      if (polygonsOverlapOrTooClose(holePoly, tEllipse.polygon, 3.0)) {
        continue;
      }

      // 3. Must not intersect any strap slot
      if (
        strapSlots.some((slot) =>
          polygonsOverlapOrTooClose(holePoly, slot.polygon, 3.5)
        )
      ) {
        continue;
      }

      // 4. Must not overlap existing ventilation holes (same or adjacent region)
      if (
        alreadyAccepted.some((h) =>
          polygonsOverlapOrTooClose(holePoly, h.polygon, minHoleWall)
        ) ||
        regionHoles.some((h) =>
          polygonsOverlapOrTooClose(holePoly, h.polygon, minHoleWall)
        )
      ) {
        continue;
      }

      regionHoles.push({
        id: `${region}-${regionHoles.length}`,
        region,
        pattern: cfg.pattern,
        cx,
        cy,
        majorAxis: cfg.majorAxis,
        minorAxis: cfg.minorAxis,
        angleDeg: effAngle,
        polygon: holePoly,
        area: polygonArea(holePoly),
      });
    }
  }

  // Average nearest-neighbor center-to-center spacing
  let averageSpacing = 0;
  if (regionHoles.length >= 2) {
    let sumNearest = 0;
    for (let i = 0; i < regionHoles.length; i++) {
      let best = Infinity;
      for (let j = 0; j < regionHoles.length; j++) {
        if (i === j) continue;
        const d = Math.hypot(
          regionHoles[i].cx - regionHoles[j].cx,
          regionHoles[i].cy - regionHoles[j].cy
        );
        if (d < best) best = d;
      }
      sumNearest += best;
    }
    averageSpacing = sumNearest / regionHoles.length;
  }

  return { holes: regionHoles, averageSpacing };
}

export function computeOrthosis(state: OrthosisDesignState): ComputedOrthosis {
  const { measurements: meas, side, thickness, material, plaInsertAtWrist } = state;

  const rightData = buildRightHandOutline(meas);
  const outline = mirrorPoly(rightData.outline, side);
  const innerCoreLeft = rightData.innerCoreLeft.map((p) => mirrorX(p, side));
  const innerCoreRight = rightData.innerCoreRight.map((p) => mirrorX(p, side));

  const landmarks: AnatomicalLandmarks = {
    ...rightData.landmarks,
    wristCoreLeftX:
      side === 'left'
        ? -rightData.landmarks.wristCoreRightX
        : rightData.landmarks.wristCoreLeftX,
    wristCoreRightX:
      side === 'left'
        ? -rightData.landmarks.wristCoreLeftX
        : rightData.landmarks.wristCoreRightX,
    forearmCoreLeftX:
      side === 'left'
        ? -rightData.landmarks.forearmCoreRightX
        : rightData.landmarks.forearmCoreLeftX,
    forearmCoreRightX:
      side === 'left'
        ? -rightData.landmarks.forearmCoreLeftX
        : rightData.landmarks.forearmCoreRightX,
    m2: mirrorX(rightData.landmarks.m2, side),
    m5: mirrorX(rightData.landmarks.m5, side),
  };

  const b = polygonBounds(outline);
  const bounds = {
    minX: b.minX,
    maxX: b.maxX,
    minY: b.minY,
    maxY: b.maxY,
    width: b.maxX - b.minX,
    length: b.maxY - b.minY,
  };

  const tEllipse = computeTEllipse(meas, rightData.outline, rightData.landmarks, side);

  const { strapSlots, strapAnchorsY } = computeStrapSlots(
    state,
    outline,
    landmarks,
    tEllipse,
    rightData.palmEnd,
    rightData.wristEnd,
    rightData.forearmEnd
  );

  const regionDefs: Array<{
    key: RegionKey;
    label: string;
    yStart: number;
    yEnd: number;
  }> = [
    { key: 'palm', label: 'Palm / Hand', yStart: b.minY - 0.5, yEnd: rightData.palmEnd },
    { key: 'wrist', label: 'Wrist', yStart: rightData.palmEnd, yEnd: rightData.wristEnd },
    {
      key: 'forearm',
      label: 'Forearm',
      yStart: rightData.wristEnd,
      yEnd: b.maxY + 0.5,
    },
  ];

  // Generate ventilation across all enabled regions cleanly
  const acceptedAllHoles: VentilationHole[] = [];
  const holesByRegion: Record<RegionKey, { holes: VentilationHole[]; avg: number }> = {
    palm: { holes: [], avg: 0 },
    wrist: { holes: [], avg: 0 },
    forearm: { holes: [], avg: 0 },
  };
  const regionPolys: Record<RegionKey, Point2D[]> = {
    palm: [],
    wrist: [],
    forearm: [],
  };

  // Order: forearm -> palm -> wrist (so primary forearm/palm patterns stabilize first)
  const regionOrder: RegionKey[] = ['forearm', 'palm', 'wrist'];
  for (const def of regionDefs) {
    regionPolys[def.key] = clipPolygonToYBand(outline, def.yStart, def.yEnd);
  }
  for (const key of regionOrder) {
    const res = generateRegionVentilation(
      key,
      regionPolys[key],
      outline,
      tEllipse,
      strapSlots,
      acceptedAllHoles,
      state
    );
    holesByRegion[key] = { holes: res.holes, avg: res.averageSpacing };
    acceptedAllHoles.push(...res.holes);
  }

  const allSlotPolys = strapSlots.map((s) => s.polygon);
  const allVentPolys = acceptedAllHoles.map((h) => h.polygon);

  const regions = {} as Record<RegionKey, RegionGeometryResult>;
  let grossAreaTotal = 0;
  let netFlatAreaTotal = 0;
  let shellVolumeTotal = 0;
  let totalCutoutWallArea = 0;

  for (const def of regionDefs) {
    const rPoly = regionPolys[def.key];
    const grossArea = polygonArea(rPoly);
    const rHoles = holesByRegion[def.key].holes;
    const rVentPolys = rHoles.map((h) => h.polygon);

    // Compute union areas clipped to this exact region polygon to prevent double-counting
    const openArea = computeClippedUnionArea(rPoly, rVentPolys, 0.25);
    const slotArea = computeClippedUnionArea(rPoly, allSlotPolys, 0.25);
    const tEllipseArea = computeClippedUnionArea(rPoly, [tEllipse.polygon], 0.25);

    // Combined union of ALL cutouts (ventilation + strap slots + t-ellipse) in this region
    const combinedCutouts = [...rVentPolys, ...allSlotPolys, tEllipse.polygon];
    const totalCutoutArea = computeClippedUnionArea(rPoly, combinedCutouts, 0.25);

    const netArea = Math.max(0, grossArea - totalCutoutArea);
    const rThickness = thickness[def.key];
    const volume = netArea * rThickness;

    grossAreaTotal += grossArea;
    netFlatAreaTotal += netArea;
    shellVolumeTotal += volume;

    for (const h of rHoles) {
      totalCutoutWallArea += polygonPerimeter(h.polygon) * rThickness;
    }

    regions[def.key] = {
      region: def.key,
      label: def.label,
      yStart: def.yStart,
      yEnd: def.yEnd,
      thickness: rThickness,
      polygon: rPoly,
      grossArea,
      openArea,
      slotArea,
      tEllipseArea,
      netArea,
      volume,
      holes: rHoles,
      ventStats: {
        region: def.key,
        enabled: state.ventilation[def.key].enabled,
        pattern: state.ventilation[def.key].pattern,
        holeCount: rHoles.length,
        totalOpenArea: openArea,
        openAreaRatio: grossArea > 0 ? (openArea / grossArea) * 100 : 0,
        majorAxis: state.ventilation[def.key].majorAxis,
        minorAxis: state.ventilation[def.key].minorAxis,
        angleDeg: state.ventilation[def.key].angle,
        averageSpacing: holesByRegion[def.key].avg,
      },
    };
  }

  const totalOpenArea = computeClippedUnionArea(outline, allVentPolys, 0.25);
  const overallOpenAreaRatio =
    grossAreaTotal > 0 ? (totalOpenArea / grossAreaTotal) * 100 : 0;

  // Optional PLA reinforcement insert over wrist region
  const wristNetArea = regions.wrist.netArea;
  const plaInsertVolume = plaInsertAtWrist
    ? wristNetArea * state.plaInsertThickness
    : 0;
  const totalVolume = shellVolumeTotal + plaInsertVolume;

  const avgThickness =
    (thickness.forearm + thickness.wrist + thickness.palm) / 3;
  const outerWallArea = polygonPerimeter(outline) * avgThickness;
  const tWallArea = polygonPerimeter(tEllipse.polygon) * thickness.palm;
  const slotWallArea = strapSlots.reduce(
    (acc, s) => acc + polygonPerimeter(s.polygon) * thickness[s.region],
    0
  );
  const surfaceArea =
    2 * netFlatAreaTotal +
    outerWallArea +
    totalCutoutWallArea +
    tWallArea +
    slotWallArea;

  const baseDensity = MATERIAL_DENSITY_G_PER_CM3[material];
  const massGrams =
    (shellVolumeTotal / 1000) * baseDensity +
    (plaInsertVolume / 1000) * MATERIAL_DENSITY_G_PER_CM3.PLA;

  const warnings: string[] = [];
  if (meas.forearmCircumference < meas.wristCircumference) {
    warnings.push(
      'Forearm circumference (h) is smaller than wrist circumference (e). Check patient measurements.'
    );
  }
  const dyM = Math.abs(meas.eM2Distance - meas.eMVDistance);
  if (meas.m2m5Distance <= dyM + 2) {
    warnings.push(
      'M II - M V distance must be larger than the vertical difference |e - M II − e - M V|.'
    );
  }
  if (!tEllipse.insideShell) {
    warnings.push(
      'The t-ellipse exceeds the current radial palm boundary. Reduce t axes or increase wrist/i dimensions.'
    );
  }

  return {
    side,
    outline,
    innerCoreLeft,
    innerCoreRight,
    bounds,
    landmarks,
    tEllipse,
    strapSlots,
    strapAnchorsY,
    regions,
    totals: {
      grossArea: grossAreaTotal,
      netFlatArea: netFlatAreaTotal,
      surfaceArea,
      volume: totalVolume,
      shellVolume: shellVolumeTotal,
      plaInsertVolume,
      massGrams,
      holeCount: acceptedAllHoles.length,
      totalOpenArea,
      overallOpenAreaRatio,
      strapSlotCount: strapSlots.length,
    },
    warnings,
  };
}

/**
 * Generates 9 comparison variants anchored to the user's current patient measurements,
 * hand side, strap configuration, material, and regional ventilation settings.
 */
export function computeCompareVariants(
  state: OrthosisDesignState
): CompareVariant[] {
  const thicknesses = [2, 3, 4];
  const majorAxes = [12, 16, 20];
  const baseForearmMajor = Math.max(1, state.ventilation.forearm.majorAxis);

  const variants: CompareVariant[] = [];
  for (const t of thicknesses) {
    for (const major of majorAxes) {
      const scale = major / baseForearmMajor;
      const variantState: OrthosisDesignState = {
        ...state,
        thickness: { forearm: t, wrist: t, palm: t },
        ventilation: {
          forearm: {
            ...state.ventilation.forearm,
            majorAxis: major,
            minorAxis: Math.max(5, Math.round(state.ventilation.forearm.minorAxis * scale)),
          },
          wrist: {
            ...state.ventilation.wrist,
            majorAxis: Math.max(6, Math.round(state.ventilation.wrist.majorAxis * scale)),
            minorAxis: Math.max(4, Math.round(state.ventilation.wrist.minorAxis * scale)),
          },
          palm: {
            ...state.ventilation.palm,
            majorAxis: Math.max(6, Math.round(state.ventilation.palm.majorAxis * scale)),
            minorAxis: Math.max(5, Math.round(state.ventilation.palm.minorAxis * scale)),
          },
        },
      };
      const res = computeOrthosis(variantState);
      variants.push({
        thickness: t,
        majorAxis: major,
        volumeCm3: res.totals.volume / 1000,
        openAreaRatio: res.totals.overallOpenAreaRatio,
        holeCount: res.totals.holeCount,
        massGrams: res.totals.massGrams,
      });
    }
  }
  return variants;
}
