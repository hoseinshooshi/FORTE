import { useState } from 'react';
import type {
  AppView,
  ComputedOrthosis,
  OrthosisDesignState,
  PatientMeasurements,
  Point2D,
} from '../types/orthosis';
import { getGuideEntry } from '../data/measurementGuide';
import { polygonToSvgPath } from '../geometry/polygon2d';

interface Props {
  state: OrthosisDesignState;
  computed: ComputedOrthosis;
  view: AppView;
  activeMeasurementKey?: keyof PatientMeasurements | null;
}

function polylinePath(pts: Point2D[]): string {
  if (pts.length === 0) return '';
  return 'M' + pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' L');
}


function offsetPoint(
  p: Point2D,
  u: Point2D,
  uScale: number,
  v: Point2D,
  vScale: number
): Point2D {
  return {
    x: p.x + u.x * uScale + v.x * vScale,
    y: p.y + u.y * uScale + v.y * vScale,
  };
}

function pointText(p: Point2D): string {
  return p.x.toFixed(2) + ',' + p.y.toFixed(2);
}

/**
 * Builds a light anatomical hand guide around the FoRTE metacarpal landmarks.
 * The four fingers are proportioned from the M II–M V span; the thumb branches
 * from the radial side. This is an instructional silhouette, not a patient scan.
 */
function buildHandSilhouette(
  m2: Point2D,
  m5: Point2D,
  wristY: number,
  forearmEndY: number,
  wristHalfWidth: number,
  forearmHalfWidth: number,
  sideDirection: number
): { outline: string; webLines: string[] } {
  const dx = m5.x - m2.x;
  const dy = m5.y - m2.y;
  const span = Math.max(24, Math.hypot(dx, dy));
  const across = { x: dx / span, y: dy / span };
  // Distal points toward the fingertips (up the drawing), mirrored by hand side.
  const distal = {
    x: sideDirection * Math.abs(across.y),
    y: -Math.abs(across.x),
  };

  const fractions = [0, 0.34, 0.67, 1];
  const widthFactors = [0.18, 0.205, 0.19, 0.165];
  const lengthFactors = [0.76, 0.96, 0.88, 0.68];
  const fingers = fractions.map((fraction, index) => {
    const base = {
      x: m2.x + dx * fraction,
      y: m2.y + dy * fraction,
    };
    return {
      base,
      width: span * widthFactors[index],
      length: span * lengthFactors[index],
    };
  });

  const webLines: string[] = [];
  let outline = '';

  fingers.forEach((finger, index) => {
    const leftBase = offsetPoint(finger.base, across, -finger.width * 0.5, distal, 3);
    const leftTip = offsetPoint(
      finger.base,
      across,
      -finger.width * 0.34,
      distal,
      finger.length
    );
    const rightTip = offsetPoint(
      finger.base,
      across,
      finger.width * 0.34,
      distal,
      finger.length * 0.985
    );
    const rightBase = offsetPoint(finger.base, across, finger.width * 0.5, distal, 3);

    const leftControl1 = offsetPoint(
      finger.base,
      across,
      -finger.width * 0.58,
      distal,
      finger.length * 0.43
    );
    const leftControl2 = offsetPoint(leftTip, across, -finger.width * 0.08, distal, -finger.width * 0.2);
    const tipControl = offsetPoint(
      finger.base,
      across,
      0,
      distal,
      finger.length + finger.width * 0.32
    );
    const rightControl1 = offsetPoint(rightTip, across, finger.width * 0.08, distal, -finger.width * 0.2);
    const rightControl2 = offsetPoint(
      finger.base,
      across,
      finger.width * 0.58,
      distal,
      finger.length * 0.43
    );

    if (index === 0) outline = 'M' + pointText(leftBase);
    outline +=
      ' C' +
      pointText(leftControl1) +
      ' ' +
      pointText(leftControl2) +
      ' ' +
      pointText(leftTip) +
      ' Q' +
      pointText(tipControl) +
      ' ' +
      pointText(rightTip) +
      ' C' +
      pointText(rightControl1) +
      ' ' +
      pointText(rightControl2) +
      ' ' +
      pointText(rightBase);

    if (index < fingers.length - 1) {
      const next = fingers[index + 1];
      const nextLeftBase = offsetPoint(
        next.base,
        across,
        -next.width * 0.5,
        distal,
        3
      );
      const valley = {
        x: (rightBase.x + nextLeftBase.x) * 0.5 - distal.x * 5,
        y: (rightBase.y + nextLeftBase.y) * 0.5 - distal.y * 5,
      };
      outline += ' Q' + pointText(valley) + ' ' + pointText(nextLeftBase);

      const webEnd = {
        x: valley.x - distal.x * 13,
        y: valley.y - distal.y * 13,
      };
      const webControl = {
        x: valley.x - distal.x * 7 + across.x * 1.5,
        y: valley.y - distal.y * 7 + across.y * 1.5,
      };
      webLines.push(
        'M' +
          pointText(valley) +
          ' Q' +
          pointText(webControl) +
          ' ' +
          pointText(webEnd)
      );
    }
  });

  const lastFinger = fingers[fingers.length - 1];
  const lastRight = offsetPoint(
    lastFinger.base,
    across,
    lastFinger.width * 0.5,
    distal,
    3
  );
  const radialSign = -sideDirection;

  // Continue around the ulnar palm, wrist and forearm.
  outline +=
    ' C' +
    pointText(offsetPoint(lastFinger.base, across, lastFinger.width * 0.72, distal, -8)) +
    ' ' +
    (sideDirection * (wristHalfWidth + 7)).toFixed(2) +
    ',' +
    (wristY - 20).toFixed(2) +
    ' ' +
    (sideDirection * wristHalfWidth).toFixed(2) +
    ',' +
    (wristY + 3).toFixed(2) +
    ' L' +
    (sideDirection * forearmHalfWidth).toFixed(2) +
    ',' +
    (forearmEndY + 8).toFixed(2) +
    ' L' +
    (radialSign * forearmHalfWidth).toFixed(2) +
    ',' +
    (forearmEndY + 8).toFixed(2) +
    ' L' +
    (radialSign * wristHalfWidth).toFixed(2) +
    ',' +
    (wristY + 3).toFixed(2);

  // Natural, outward-pointing thumb on the radial side of the palm.
  const thumbRoot = {
    x: radialSign * (wristHalfWidth * 0.92),
    y: wristY - 38,
  };
  const thumbTipOuter = {
    x: radialSign * (wristHalfWidth + Math.max(22, span * 0.36)),
    y: wristY - 61,
  };
  const thumbTipInner = {
    x: radialSign * (wristHalfWidth + Math.max(10, span * 0.22)),
    y: wristY - 35,
  };
  const indexBaseLeft = offsetPoint(
    fingers[0].base,
    across,
    -fingers[0].width * 0.5,
    distal,
    3
  );

  outline +=
    ' C' +
    (radialSign * (wristHalfWidth + 2)).toFixed(2) +
    ',' +
    (wristY - 13).toFixed(2) +
    ' ' +
    pointText(thumbRoot) +
    ' ' +
    (radialSign * (wristHalfWidth + 8)).toFixed(2) +
    ',' +
    (wristY - 47).toFixed(2) +
    ' C' +
    (radialSign * (wristHalfWidth + 15)).toFixed(2) +
    ',' +
    (wristY - 62).toFixed(2) +
    ' ' +
    (radialSign * (wristHalfWidth + 30)).toFixed(2) +
    ',' +
    (wristY - 72).toFixed(2) +
    ' ' +
    pointText(thumbTipOuter) +
    ' C' +
    (radialSign * (wristHalfWidth + 8)).toFixed(2) +
    ',' +
    (wristY - 64).toFixed(2) +
    ' ' +
    (radialSign * (wristHalfWidth + 6)).toFixed(2) +
    ',' +
    (wristY - 51).toFixed(2) +
    ' ' +
    pointText(thumbTipInner) +
    ' C' +
    (radialSign * (wristHalfWidth + 4)).toFixed(2) +
    ',' +
    (wristY - 23).toFixed(2) +
    ' ' +
    (indexBaseLeft.x - radialSign * 2).toFixed(2) +
    ',' +
    (indexBaseLeft.y + 15).toFixed(2) +
    ' ' +
    pointText(indexBaseLeft) +
    ' Z';

  return { outline, webLines };
}

export function TechnicalPattern2D({
  state,
  computed,
  view,
  activeMeasurementKey = null,
}: Props) {
  const [zoom, setZoom] = useState<1 | 1.5 | 2>(1);
  const { measurements: m, side, plaInsertAtWrist, thickness } = state;
  const { outline, innerCoreLeft, innerCoreRight, bounds, landmarks, tEllipse, strapSlots, regions } =
    computed;

  const isMeasure = view === 'measure';
  const padL = isMeasure ? 64 : 26;
  const padR = isMeasure ? 62 : 26;
  const padT = isMeasure ? 58 : 20;
  const padB = isMeasure ? 44 : 24;

  const fullVbX = Math.floor(bounds.minX - padL);
  const fullVbY = Math.floor(bounds.minY - padT);
  const fullVbW = Math.ceil(bounds.width + padL + padR);
  const fullVbH = Math.ceil(bounds.length + padT + padB);

  const dir = side === 'left' ? -1 : 1;
  const { m2, m5, yWrist, yForearmEnd } = landmarks;

  const handSilhouette = buildHandSilhouette(
    m2,
    m5,
    yWrist,
    yForearmEnd,
    wristW,
    forearmW,
    dir
  );

  // Determine zoom focal point based on active measurement landmark & dimension label
  const focusCenter = (): Point2D => {
    const cx0 = fullVbX + fullVbW * 0.5;
    const cy0 = fullVbY + fullVbH * 0.5;
    if (!isMeasure || !activeMeasurementKey) return { x: cx0, y: cy0 };
    switch (activeMeasurementKey) {
      case 'wristCircumference':
        return { x: 0, y: yWrist };
      case 'forearmCircumference':
        return { x: 0, y: yForearmEnd - 20 };
      case 'forearmLength':
        return { x: bounds.minX - 2, y: (yWrist + yForearmEnd) * 0.5 };
      case 'eM2Distance':
        return { x: (m2.x + bounds.minX - 24) * 0.5, y: (m2.y + yWrist) * 0.5 };
      case 'eMVDistance':
        return { x: (m5.x + bounds.maxX + 24) * 0.5, y: (m5.y + yWrist) * 0.5 };
      case 'm2m5Distance':
        return { x: (m2.x + m5.x) * 0.5, y: (m2.y + m5.y) * 0.5 + 10 };
      case 'iOffset':
        return { x: dir * 36, y: yWrist + m.forearmLength * 0.25 };
      case 'tMajorAxis':
      case 'tMinorAxis':
      case 'tAngle':
        return { x: tEllipse.cx, y: tEllipse.cy };
      case 'orthosisThickness':
      default:
        return { x: 0, y: yWrist - 25 };
    }
  };

  const fc = focusCenter();
  const vbW = fullVbW / zoom;
  const vbH = fullVbH / zoom;
  const vbX = Math.max(
    fullVbX,
    Math.min(fullVbX + fullVbW - vbW, fc.x - vbW * 0.5)
  );
  const vbY = Math.max(
    fullVbY,
    Math.min(fullVbY + fullVbH - vbH, fc.y - vbH * 0.5)
  );

  const gridStartX = Math.floor(fullVbX / 10) * 10;
  const gridEndX = Math.ceil((fullVbX + fullVbW) / 10) * 10;
  const gridStartY = Math.floor(fullVbY / 10) * 10;
  const gridEndY = Math.ceil((fullVbY + fullVbH) / 10) * 10;

  const gridLines: React.ReactNode[] = [];
  for (let x = gridStartX; x <= gridEndX; x += 10) {
    gridLines.push(
      <line
        key={'gx' + x}
        x1={x}
        y1={fullVbY}
        x2={x}
        y2={fullVbY + fullVbH}
        stroke="#C5D0CB"
        strokeWidth={x % 50 === 0 ? 0.55 : 0.22}
      />
    );
  }
  for (let y = gridStartY; y <= gridEndY; y += 10) {
    gridLines.push(
      <line
        key={'gy' + y}
        x1={fullVbX}
        y1={y}
        x2={fullVbX + fullVbW}
        y2={y}
        stroke="#C5D0CB"
        strokeWidth={y % 50 === 0 ? 0.55 : 0.22}
      />
    );
  }

  const outlinePath = polygonToSvgPath(outline);
  const tPath = polygonToSvgPath(tEllipse.polygon);

  const wristW = Math.abs(landmarks.wristCoreRightX - landmarks.wristCoreLeftX) * 0.5;
  const forearmW = Math.abs(landmarks.forearmCoreRightX - landmarks.forearmCoreLeftX) * 0.5;

  const dxM = m5.x - m2.x;
  const dyM = m5.y - m2.y;
  const lenM = Math.hypot(dxM, dyM) || 1;
  const ux = dxM / lenM;
  const uy = dyM / lenM;
  let nx = uy;
  let ny = -ux;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }

  const dimOffset = 14;
  const m2Dim = { x: m2.x + nx * dimOffset, y: m2.y + ny * dimOffset };
  const m5Dim = { x: m5.x + nx * dimOffset, y: m5.y + ny * dimOffset };
  const mMidDim = { x: (m2Dim.x + m5Dim.x) * 0.5, y: (m2Dim.y + m5Dim.y) * 0.5 };
  const mSlopeDeg = (Math.atan2(m5Dim.y - m2Dim.y, m5Dim.x - m2Dim.x) * 180) / Math.PI;
  const readableMTextDeg =
    mSlopeDeg > 90 || mSlopeDeg < -90 ? mSlopeDeg + 180 : mSlopeDeg;

  const eM2DimX = bounds.minX - 18;
  const eMVDimX = bounds.maxX + 18;
  const abDimX = bounds.minX - 34;
  const twoThirdsDimX = bounds.minX - 20;

  const yISample = yWrist + m.forearmLength * 0.25;
  const iCoreX =
    dir *
    (Math.abs(landmarks.wristCoreRightX) +
      (Math.abs(landmarks.forearmCoreRightX) - Math.abs(landmarks.wristCoreRightX)) * 0.25);
  const iOuterX = dir * (Math.abs(iCoreX) + m.iOffset);

  const tRad = (tEllipse.angleDeg * Math.PI) / 180;
  const tMajorHalf = tEllipse.majorAxis * 0.5;
  const tMinorHalf = tEllipse.minorAxis * 0.5;
  const tMajDx = -Math.sin(tRad);
  const tMajDy = Math.cos(tRad);
  const tMinDx = Math.cos(tRad);
  const tMinDy = Math.sin(tRad);

  const hasFocus = isMeasure && activeMeasurementKey != null;
  const isActive = (keys: Array<keyof PatientMeasurements>) =>
    hasFocus && activeMeasurementKey != null && keys.includes(activeMeasurementKey);
  const dimOpacity = (keys: Array<keyof PatientMeasurements>) =>
    !hasFocus ? 1 : isActive(keys) ? 1 : 0.34;
  const highlightColor = (
    keys: Array<keyof PatientMeasurements>,
    normal = '#1B2B29',
    accent = '#2E9A67'
  ) => (isActive(keys) ? accent : normal);

  const activeEntry = activeMeasurementKey ? getGuideEntry(activeMeasurementKey) : null;

  return (
    <div className="diagram-2d-shell">
      {isMeasure && (
        <div className="diagram-toolbar">
          <div className="diagram-zoom-group" role="group" aria-label="Diagram zoom">
            {([1, 1.5, 2] as const).map((z) => (
              <button
                key={z}
                type="button"
                aria-pressed={zoom === z}
                onClick={() => setZoom(z)}
              >
                {z === 1 ? 'Fit 1×' : `${z}×`}
              </button>
            ))}
          </div>
          {activeEntry && (
            <div className="diagram-hint" data-testid="diagram-active-hint">
              <strong>{activeEntry.title}:</strong> {activeEntry.shortDiagramHint}
            </div>
          )}
        </div>
      )}

      <svg
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        role="img"
        aria-label={
          isMeasure
            ? 'Interactive anatomical measurement diagram in millimetres'
            : 'Flat orthosis pattern drawn to scale in millimetres'
        }
        data-testid="pattern-2d-svg"
      >
        <defs>
          <clipPath id="fp-outline-clip">
            <path d={outlinePath} />
          </clipPath>
          <pattern
            id="fp-pla-hatch"
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="2" height="5" fill="#6A4FB8" opacity="0.55" />
          </pattern>
          <marker
            id="fp-arrow"
            viewBox="0 0 8 8"
            refX="4"
            refY="4"
            markerWidth="4.5"
            markerHeight="4.5"
            orient="auto-start-reverse"
          >
            <path d="M0,1.5 L7,4 L0,6.5 z" fill="#1B2B29" />
          </marker>
          <marker
            id="fp-arrow-active"
            viewBox="0 0 8 8"
            refX="4"
            refY="4"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M0,1.5 L7,4 L0,6.5 z" fill="#2E9A67" />
          </marker>
          <marker
            id="fp-arrow-param"
            viewBox="0 0 8 8"
            refX="4"
            refY="4"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M0,1.5 L7,4 L0,6.5 z" fill="#6A4FB8" />
          </marker>
        </defs>

        {gridLines}

        {[0, 50, 100, 150, 200, 250, 300, 350]
          .filter((y) => y >= fullVbY + 6 && y <= fullVbY + fullVbH - 6)
          .map((y) => (
            <text key={'r' + y} x={fullVbX + 3} y={y + 2} fontSize="5.2" fill="#5C6F6B">
              {Math.round(y)}
            </text>
          ))}

        {/* Anatomical hand + forearm guide: rounded finger pads, natural web spaces and a distinct thumb */}
        {isMeasure && (
          <g
            fill="rgba(155,168,163,0.035)"
            stroke="#899792"
            strokeWidth="0.9"
            strokeDasharray="3.1 2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.78"
          >
            <path
              d={handSilhouette.outline}
              fillRule="nonzero"
            />
            {handSilhouette.webLines.map((web, index) => (
              <path
                key={'finger-web-' + index}
                d={web}
                fill="none"
                stroke="#A3AEAA"
                strokeWidth="0.7"
                strokeDasharray="1.8 2.2"
                opacity="0.62"
              />
            ))}
          </g>
        )}

        {/* Orthosis Shell Outline */}
        <path
          d={outlinePath}
          fill="#FBFCFB"
          stroke={
            isMeasure
              ? isActive(['orthosisThickness'])
                ? '#6A4FB8'
                : '#1D3582'
              : '#1B2B29'
          }
          strokeWidth={isActive(['orthosisThickness']) ? '2.2' : '1.25'}
          strokeLinejoin="round"
        />

        {view === 'thick' && (
          <g clipPath="url(#fp-outline-clip)">
            {(['palm', 'wrist', 'forearm'] as const).map((k) => {
              const reg = regions[k];
              const tVal = thickness[k];
              return (
                <g key={k}>
                  <rect
                    x={bounds.minX - 5}
                    y={reg.yStart}
                    width={bounds.width + 10}
                    height={reg.yEnd - reg.yStart}
                    fill="#2E9A67"
                    opacity={0.07 + tVal * 0.085}
                  />
                  <text
                    x={(bounds.minX + bounds.maxX) * 0.5}
                    y={(reg.yStart + reg.yEnd) * 0.5 + 2}
                    textAnchor="middle"
                    fontSize="7.2"
                    fontWeight="600"
                    fill="#1B2B29"
                  >
                    {reg.label} · {tVal.toFixed(1)} mm
                  </text>
                </g>
              );
            })}
            {plaInsertAtWrist && (
              <rect
                x={bounds.minX - 5}
                y={regions.wrist.yStart}
                width={bounds.width + 10}
                height={regions.wrist.yEnd - regions.wrist.yStart}
                fill="url(#fp-pla-hatch)"
              />
            )}
          </g>
        )}

        {!isMeasure && (
          <g
            stroke="#5C6F6B"
            strokeWidth="0.45"
            strokeDasharray="2.5 2"
            clipPath="url(#fp-outline-clip)"
          >
            <line
              x1={bounds.minX - 5}
              y1={regions.wrist.yStart}
              x2={bounds.maxX + 5}
              y2={regions.wrist.yStart}
            />
            <line
              x1={bounds.minX - 5}
              y1={regions.forearm.yStart}
              x2={bounds.maxX + 5}
              y2={regions.forearm.yStart}
            />
          </g>
        )}

        {/* Independent t-ellipse feature */}
        <path
          d={tPath}
          fill={
            isMeasure
              ? isActive(['tMajorAxis', 'tMinorAxis', 'tAngle'])
                ? 'rgba(106,79,184,0.12)'
                : 'none'
              : '#E3E9E5'
          }
          stroke={
            isMeasure
              ? isActive(['tMajorAxis', 'tMinorAxis', 'tAngle'])
                ? '#6A4FB8'
                : '#7A1E3A'
              : '#1B2B29'
          }
          strokeWidth={
            isActive(['tMajorAxis', 'tMinorAxis', 'tAngle'])
              ? '2'
              : isMeasure
                ? '1.35'
                : '0.9'
          }
        />

        {!isMeasure &&
          (['forearm', 'wrist', 'palm'] as const).map((rk) =>
            regions[rk].holes.map((h) => (
              <path
                key={h.id}
                className="hole"
                d={polygonToSvgPath(h.polygon)}
                fill="#E3E9E5"
                stroke={
                  rk === 'forearm'
                    ? '#1B2B29'
                    : rk === 'wrist'
                      ? '#2E9A67'
                      : '#1D4D3B'
                }
                strokeWidth="0.65"
              />
            ))
          )}

        {(view === 'strap' || view === 'analysis' || view === 'vent') &&
          strapSlots.map((s) => (
            <path
              key={`${s.strapIndex}-${s.side}`}
              d={polygonToSvgPath(s.polygon)}
              fill={view === 'strap' ? '#6A4FB8' : '#E3E9E5'}
              stroke="#6A4FB8"
              strokeWidth="0.85"
              opacity={view === 'strap' ? 0.9 : 0.75}
            />
          ))}

        {/* Interactive Measurement Reference Annotations */}
        {isMeasure && (
          <g fontSize="5.4" fill="#1B2B29">
            {/* Anatomical centerline */}
            <line
              x1={0}
              y1={bounds.minY - 26}
              x2={0}
              y2={yForearmEnd + 16}
              stroke="#1B2B29"
              strokeWidth="0.65"
              strokeDasharray="3 2.5"
              opacity={hasFocus ? 0.45 : 1}
            />

            {/* Inner anatomical core lines */}
            <path
              d={polylinePath(innerCoreLeft)}
              fill="none"
              stroke="#9BA8A3"
              strokeWidth="0.7"
              strokeDasharray="2.5 2"
            />
            <path
              d={polylinePath(innerCoreRight)}
              fill="none"
              stroke="#9BA8A3"
              strokeWidth="0.7"
              strokeDasharray="2.5 2"
            />

            {/* e - Wrist circumference */}
            <g
              opacity={dimOpacity(['wristCircumference', 'eM2Distance', 'eMVDistance', 'forearmLength'])}
              data-highlighted={isActive(['wristCircumference']) ? 'true' : 'false'}
            >
              <line
                x1={bounds.minX - 24}
                y1={yWrist}
                x2={bounds.maxX + 24}
                y2={yWrist}
                stroke={highlightColor(['wristCircumference'])}
                strokeWidth={isActive(['wristCircumference']) ? '1.6' : '0.6'}
              />
              <circle
                cx={landmarks.wristCoreLeftX}
                cy={yWrist}
                r={isActive(['wristCircumference']) ? '3.1' : '2'}
                fill={highlightColor(['wristCircumference'])}
              />
              <circle
                cx={landmarks.wristCoreRightX}
                cy={yWrist}
                r={isActive(['wristCircumference']) ? '3.1' : '2'}
                fill={highlightColor(['wristCircumference'])}
              />
              <text
                x={0}
                y={yWrist - 4}
                textAnchor="middle"
                fontWeight="700"
                fill={highlightColor(['wristCircumference'])}
              >
                e - wrist ({m.wristCircumference} mm)
              </text>
            </g>

            {/* h - Forearm circumference */}
            <g
              opacity={dimOpacity(['forearmCircumference', 'forearmLength'])}
              data-highlighted={isActive(['forearmCircumference']) ? 'true' : 'false'}
            >
              <line
                x1={bounds.minX - 18}
                y1={yForearmEnd}
                x2={bounds.maxX + 18}
                y2={yForearmEnd}
                stroke={highlightColor(['forearmCircumference'])}
                strokeWidth={isActive(['forearmCircumference']) ? '1.6' : '0.6'}
              />
              <circle
                cx={landmarks.forearmCoreLeftX}
                cy={yForearmEnd}
                r={isActive(['forearmCircumference']) ? '3.1' : '2'}
                fill={highlightColor(['forearmCircumference'])}
              />
              <circle
                cx={landmarks.forearmCoreRightX}
                cy={yForearmEnd}
                r={isActive(['forearmCircumference']) ? '3.1' : '2'}
                fill={highlightColor(['forearmCircumference'])}
              />
              <text
                x={0}
                y={yForearmEnd - 4}
                textAnchor="middle"
                fontWeight="700"
                fill={highlightColor(['forearmCircumference'])}
              >
                h - forearm ({m.forearmCircumference} mm)
              </text>
            </g>

            {/* 2/3 AB derived station + AB - Forearm length */}
            <g
              opacity={dimOpacity(['forearmLength'])}
              data-highlighted={isActive(['forearmLength']) ? 'true' : 'false'}
            >
              <line
                x1={twoThirdsDimX - 2}
                y1={landmarks.yTwoThirdsAB}
                x2={bounds.maxX + 6}
                y2={landmarks.yTwoThirdsAB}
                stroke="#2E9A67"
                strokeWidth={isActive(['forearmLength']) ? '1.0' : '0.55'}
                strokeDasharray="2.5 2"
              />
              <line
                x1={twoThirdsDimX}
                y1={yWrist}
                x2={twoThirdsDimX}
                y2={landmarks.yTwoThirdsAB}
                stroke="#2E9A67"
                strokeWidth={isActive(['forearmLength']) ? '1.1' : '0.55'}
                markerStart="url(#fp-arrow-active)"
                markerEnd="url(#fp-arrow-active)"
              />
              <text
                x={twoThirdsDimX - 3}
                y={(yWrist + landmarks.yTwoThirdsAB) * 0.5}
                textAnchor="middle"
                fill="#2E9A67"
                fontWeight="600"
                transform={`rotate(-90 ${twoThirdsDimX - 3} ${(yWrist + landmarks.yTwoThirdsAB) * 0.5})`}
              >
                2/3 AB ({Math.round(landmarks.twoThirdsABDistanceFromWrist)} mm)
              </text>

              <line
                x1={abDimX}
                y1={yWrist}
                x2={abDimX}
                y2={yForearmEnd}
                stroke={highlightColor(['forearmLength'])}
                strokeWidth={isActive(['forearmLength']) ? '1.4' : '0.6'}
                markerStart={isActive(['forearmLength']) ? 'url(#fp-arrow-active)' : 'url(#fp-arrow)'}
                markerEnd={isActive(['forearmLength']) ? 'url(#fp-arrow-active)' : 'url(#fp-arrow)'}
              />
              <line x1={abDimX - 3} y1={yWrist} x2={bounds.minX - 2} y2={yWrist} stroke="#1B2B29" strokeWidth="0.4" />
              <line x1={abDimX - 3} y1={yForearmEnd} x2={bounds.minX - 2} y2={yForearmEnd} stroke="#1B2B29" strokeWidth="0.4" />
              <text
                x={abDimX - 4}
                y={(yWrist + yForearmEnd) * 0.5}
                textAnchor="middle"
                fontWeight="700"
                fill={highlightColor(['forearmLength'])}
                transform={`rotate(-90 ${abDimX - 4} ${(yWrist + yForearmEnd) * 0.5})`}
              >
                AB - forearm length ({m.forearmLength} mm)
              </text>
            </g>

            {/* i reference dimension */}
            <g
              opacity={dimOpacity(['iOffset'])}
              data-highlighted={isActive(['iOffset']) ? 'true' : 'false'}
            >
              <line
                x1={iCoreX}
                y1={yISample}
                x2={iOuterX}
                y2={yISample}
                stroke={highlightColor(['iOffset'])}
                strokeWidth={isActive(['iOffset']) ? '1.5' : '0.6'}
                markerStart={isActive(['iOffset']) ? 'url(#fp-arrow-active)' : 'url(#fp-arrow)'}
                markerEnd={isActive(['iOffset']) ? 'url(#fp-arrow-active)' : 'url(#fp-arrow)'}
              />
              <circle cx={iCoreX} cy={yISample} r={isActive(['iOffset']) ? '2.6' : '1.6'} fill={highlightColor(['iOffset'])} />
              <circle cx={iOuterX} cy={yISample} r={isActive(['iOffset']) ? '2.6' : '1.6'} fill={highlightColor(['iOffset'])} />
              <text
                x={(iCoreX + iOuterX) * 0.5}
                y={yISample - 3.5}
                textAnchor="middle"
                fontWeight="700"
                fill={highlightColor(['iOffset'])}
              >
                i = {m.iOffset}
              </text>
            </g>

            {/* M II & M V Landmarks */}
            <g opacity={dimOpacity(['eM2Distance', 'm2m5Distance'])}>
              <circle
                cx={m2.x}
                cy={m2.y}
                r={isActive(['eM2Distance', 'm2m5Distance']) ? '3.4' : '2.2'}
                fill={highlightColor(['eM2Distance', 'm2m5Distance'])}
              />
              <text
                x={m2.x}
                y={m2.y - 5.5}
                textAnchor="middle"
                fontWeight="700"
                fontSize="6"
                fill={highlightColor(['eM2Distance', 'm2m5Distance'])}
              >
                M II
              </text>
            </g>
            <g opacity={dimOpacity(['eMVDistance', 'm2m5Distance'])}>
              <circle
                cx={m5.x}
                cy={m5.y}
                r={isActive(['eMVDistance', 'm2m5Distance']) ? '3.4' : '2.2'}
                fill={highlightColor(['eMVDistance', 'm2m5Distance'])}
              />
              <text
                x={m5.x}
                y={m5.y - 5.5}
                textAnchor="middle"
                fontWeight="700"
                fontSize="6"
                fill={highlightColor(['eMVDistance', 'm2m5Distance'])}
              >
                M V
              </text>
            </g>

            {/* M II - M V parallel dimension */}
            <g
              opacity={dimOpacity(['m2m5Distance'])}
              data-highlighted={isActive(['m2m5Distance']) ? 'true' : 'false'}
            >
              <line x1={m2.x} y1={m2.y} x2={m2Dim.x} y2={m2Dim.y} stroke={highlightColor(['m2m5Distance'])} strokeWidth="0.45" />
              <line x1={m5.x} y1={m5.y} x2={m5Dim.x} y2={m5Dim.y} stroke={highlightColor(['m2m5Distance'])} strokeWidth="0.45" />
              <line
                x1={m2Dim.x}
                y1={m2Dim.y}
                x2={m5Dim.x}
                y2={m5Dim.y}
                stroke={highlightColor(['m2m5Distance'])}
                strokeWidth={isActive(['m2m5Distance']) ? '1.4' : '0.6'}
                markerStart={isActive(['m2m5Distance']) ? 'url(#fp-arrow-active)' : 'url(#fp-arrow)'}
                markerEnd={isActive(['m2m5Distance']) ? 'url(#fp-arrow-active)' : 'url(#fp-arrow)'}
              />
              <text
                x={mMidDim.x + nx * 4}
                y={mMidDim.y + ny * 4}
                textAnchor="middle"
                fontWeight="700"
                fill={highlightColor(['m2m5Distance'])}
                transform={`rotate(${readableMTextDeg} ${mMidDim.x + nx * 4} ${mMidDim.y + ny * 4})`}
              >
                M II - M V ({m.m2m5Distance} mm)
              </text>
            </g>

            {/* e - M II vertical dimension */}
            <g
              opacity={dimOpacity(['eM2Distance'])}
              data-highlighted={isActive(['eM2Distance']) ? 'true' : 'false'}
            >
              <line x1={m2.x} y1={m2.y} x2={eM2DimX - 3} y2={m2.y} stroke={highlightColor(['eM2Distance'])} strokeWidth="0.45" />
              <line
                x1={eM2DimX}
                y1={m2.y}
                x2={eM2DimX}
                y2={yWrist}
                stroke={highlightColor(['eM2Distance'])}
                strokeWidth={isActive(['eM2Distance']) ? '1.4' : '0.6'}
                markerStart={isActive(['eM2Distance']) ? 'url(#fp-arrow-active)' : 'url(#fp-arrow)'}
                markerEnd={isActive(['eM2Distance']) ? 'url(#fp-arrow-active)' : 'url(#fp-arrow)'}
              />
              <text
                x={eM2DimX - 4}
                y={(m2.y + yWrist) * 0.5}
                textAnchor="middle"
                fontWeight="700"
                fill={highlightColor(['eM2Distance'])}
                transform={`rotate(-90 ${eM2DimX - 4} ${(m2.y + yWrist) * 0.5})`}
              >
                e - M II ({m.eM2Distance} mm)
              </text>
            </g>

            {/* e - M V vertical dimension */}
            <g
              opacity={dimOpacity(['eMVDistance'])}
              data-highlighted={isActive(['eMVDistance']) ? 'true' : 'false'}
            >
              <line x1={m5.x} y1={m5.y} x2={eMVDimX + 3} y2={m5.y} stroke={highlightColor(['eMVDistance'])} strokeWidth="0.45" />
              <line
                x1={eMVDimX}
                y1={m5.y}
                x2={eMVDimX}
                y2={yWrist}
                stroke={highlightColor(['eMVDistance'])}
                strokeWidth={isActive(['eMVDistance']) ? '1.4' : '0.6'}
                markerStart={isActive(['eMVDistance']) ? 'url(#fp-arrow-active)' : 'url(#fp-arrow)'}
                markerEnd={isActive(['eMVDistance']) ? 'url(#fp-arrow-active)' : 'url(#fp-arrow)'}
              />
              <text
                x={eMVDimX + 6}
                y={(m5.y + yWrist) * 0.5}
                textAnchor="middle"
                fontWeight="700"
                fill={highlightColor(['eMVDistance'])}
                transform={`rotate(-90 ${eMVDimX + 6} ${(m5.y + yWrist) * 0.5})`}
              >
                e - M V ({m.eMVDistance} mm)
              </text>
            </g>

            {/* t-ellipse major, minor, angle annotations */}
            <g opacity={dimOpacity(['tMajorAxis', 'tMinorAxis', 'tAngle'])}>
              <circle
                cx={tEllipse.cx}
                cy={tEllipse.cy}
                r={isActive(['tMajorAxis', 'tMinorAxis', 'tAngle']) ? '2.4' : '1.7'}
                fill={isActive(['tMajorAxis', 'tMinorAxis', 'tAngle']) ? '#6A4FB8' : '#7A1E3A'}
              />
              <line
                x1={tEllipse.cx - tMajDx * tMajorHalf}
                y1={tEllipse.cy - tMajDy * tMajorHalf}
                x2={tEllipse.cx + tMajDx * tMajorHalf}
                y2={tEllipse.cy + tMajDy * tMajorHalf}
                stroke={isActive(['tMajorAxis']) ? '#6A4FB8' : '#7A1E3A'}
                strokeWidth={isActive(['tMajorAxis']) ? '1.5' : '0.55'}
                strokeDasharray={isActive(['tMajorAxis']) ? undefined : '2 1.5'}
              />
              <line
                x1={tEllipse.cx - tMinDx * tMinorHalf}
                y1={tEllipse.cy - tMinDy * tMinorHalf}
                x2={tEllipse.cx + tMinDx * tMinorHalf}
                y2={tEllipse.cy + tMinDy * tMinorHalf}
                stroke={isActive(['tMinorAxis']) ? '#6A4FB8' : '#7A1E3A'}
                strokeWidth={isActive(['tMinorAxis']) ? '1.5' : '0.55'}
                strokeDasharray={isActive(['tMinorAxis']) ? undefined : '2 1.5'}
              />
              <text
                x={tEllipse.cx}
                y={tEllipse.cy - tMajorHalf - 4}
                textAnchor="middle"
                fill={isActive(['tMajorAxis', 'tMinorAxis', 'tAngle']) ? '#6A4FB8' : '#7A1E3A'}
                fontWeight="700"
                fontSize="4.9"
              >
                t: {m.tMajorAxis}×{m.tMinorAxis} ({m.tAngle}°)
              </text>
              <line
                x1={tEllipse.cx}
                y1={tEllipse.cy}
                x2={tEllipse.cx}
                y2={tEllipse.cy + tMajorHalf + 6}
                stroke={isActive(['tAngle']) ? '#6A4FB8' : '#5C6F6B'}
                strokeWidth={isActive(['tAngle']) ? '1.1' : '0.45'}
                strokeDasharray="1.5 1.5"
              />
              <text
                x={tEllipse.cx + dir * 9}
                y={tEllipse.cy + tMajorHalf + 6}
                textAnchor="middle"
                fill={isActive(['tAngle']) ? '#6A4FB8' : '#7A1E3A'}
                fontWeight={isActive(['tAngle']) ? '700' : '500'}
                fontSize="4.6"
              >
                ∠ {m.tAngle}°
              </text>
            </g>

            {/* Orthosis thickness callout */}
            <text
              x={bounds.maxX + 4}
              y={bounds.minY - 6}
              textAnchor="start"
              fontWeight="700"
              opacity={dimOpacity(['orthosisThickness'])}
              fill={isActive(['orthosisThickness']) ? '#6A4FB8' : '#2E9A67'}
            >
              h_ort = {m.orthosisThickness} mm
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
