import { useEffect, useId, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import type { MeasurementGuideEntry, LengthUnit } from '../data/measurementGuide';
import type { ComputedOrthosis, PatientMeasurements } from '../types/orthosis';

interface Props {
  entry: MeasurementGuideEntry;
  measurements: PatientMeasurements;
  computed: ComputedOrthosis;
  unit: LengthUnit;
}

function getLiveDimensionText(
  entry: MeasurementGuideEntry,
  measurements: PatientMeasurements,
  unit: LengthUnit
): string {
  const raw = measurements[entry.key];
  if (!entry.supportsCm) return `${raw}°`;
  if (unit === 'cm') return `${(raw / 10).toFixed(1)} cm (${raw} mm)`;
  return `${raw} mm`;
}

function PhotoAnnotationOverlay({
  entry,
}: {
  entry: MeasurementGuideEntry;
}) {
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const annotation = entry.visualMedia.photoAnnotation;
  if (!annotation) return null;

  const markerId = 'mvg-photo-arrow-' + entry.key + '-' + instanceId;
  const labelWidth = (text: string) => Math.max(15, Math.min(34, text.length * 1.65 + 5));

  const label = (text: string, point: { x: number; y: number }, key: string) => {
    const width = labelWidth(text);
    return (
      <g key={key} transform={'translate(' + point.x + ' ' + point.y + ')'}>
        <rect
          x={-width / 2}
          y={-3.4}
          width={width}
          height={6.8}
          rx={1.5}
          fill="#17342D"
          fillOpacity="0.94"
          stroke="#FFFFFF"
          strokeOpacity="0.85"
          strokeWidth="0.35"
        />
        <text
          textAnchor="middle"
          dominantBaseline="middle"
          y="0.15"
          fill="#FFFFFF"
          fontSize="2.75"
          fontWeight="700"
          letterSpacing="0.04"
        >
          {text}
        </text>
      </g>
    );
  };

  const lineWithArrows = (
    from: { x: number; y: number },
    to: { x: number; y: number },
    key: string,
    bothEnds = true,
    dashed = false,
    endArrow = true
  ) => (
    <g key={key}>
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke="#FFFFFF"
        strokeWidth="1.55"
        strokeLinecap="round"
        opacity="0.92"
      />
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke="#167A50"
        strokeWidth="0.72"
        strokeLinecap="round"
        strokeDasharray={dashed ? '2 1.6' : undefined}
        markerStart={bothEnds ? 'url(#' + markerId + ')' : undefined}
        markerEnd={endArrow ? 'url(#' + markerId + ')' : undefined}
      />
    </g>
  );

  return (
    <svg
      className="mvg-photo-annotation"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        overflow: 'visible',
      }}
    >
      <defs>
        <marker
          id={markerId}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="4"
          markerHeight="4"
          orient="auto-start-reverse"
        >
          <path d="M0,1 L9,5 L0,9 Z" fill="#167A50" stroke="#FFFFFF" strokeWidth="0.65" />
        </marker>
      </defs>

      {annotation.type === 'circumference' ? (
        <g>
          <ellipse
            cx={annotation.center.x}
            cy={annotation.center.y}
            rx={annotation.radiusX}
            ry={annotation.radiusY}
            transform={
              'rotate(' +
              (annotation.rotationDeg ?? 0) +
              ' ' +
              annotation.center.x +
              ' ' +
              annotation.center.y +
              ')'
            }
            fill="rgba(46,154,103,0.07)"
            stroke="#FFFFFF"
            strokeWidth="1.45"
          />
          <ellipse
            cx={annotation.center.x}
            cy={annotation.center.y}
            rx={annotation.radiusX}
            ry={annotation.radiusY}
            transform={
              'rotate(' +
              (annotation.rotationDeg ?? 0) +
              ' ' +
              annotation.center.x +
              ' ' +
              annotation.center.y +
              ')'
            }
            fill="none"
            stroke="#167A50"
            strokeWidth="0.72"
            strokeDasharray="2.1 1.2"
          />
          {lineWithArrows(
            annotation.labelAt,
            annotation.leaderFrom,
            'circumference-leader',
            false
          )}
          <circle
            cx={annotation.leaderFrom.x}
            cy={annotation.leaderFrom.y}
            r="1.25"
            fill="#167A50"
            stroke="#FFFFFF"
            strokeWidth="0.6"
          />
          {label(annotation.label, annotation.labelAt, 'circumference-label')}
        </g>
      ) : (
        <g>
          {annotation.referenceLine ? (
            <g>
              {lineWithArrows(
                annotation.referenceLine.from,
                annotation.referenceLine.to,
                'reference-line',
                false,
                true,
                false
              )}
              {annotation.referenceLine.label
                ? label(
                    annotation.referenceLine.label,
                    {
                      x:
                        (annotation.referenceLine.from.x +
                          annotation.referenceLine.to.x) /
                        2,
                      y: annotation.referenceLine.from.y + 4.5,
                    },
                    'reference-label'
                  )
                : null}
            </g>
          ) : null}

          {lineWithArrows(annotation.from, annotation.to, 'measurement-line', true)}

          {[annotation.from, annotation.to].map((point, index) => (
            <circle
              key={'endpoint-' + index}
              cx={point.x}
              cy={point.y}
              r="1.25"
              fill="#167A50"
              stroke="#FFFFFF"
              strokeWidth="0.65"
            />
          ))}

          {annotation.fromLabel
            ? label(
                annotation.fromLabel,
                { x: annotation.from.x - 4.5, y: annotation.from.y + 2.7 },
                'from-label'
              )
            : null}
          {annotation.toLabel
            ? label(
                annotation.toLabel,
                { x: annotation.to.x + 4.5, y: annotation.to.y - 2.7 },
                'to-label'
              )
            : null}
          {label(annotation.label, annotation.labelAt, 'measurement-label')}
        </g>
      )}
    </svg>
  );
}

function AnnotatedPhotoOrDiagramSvg({
  entry,
  measurements,
  computed,
  unit,
}: Props) {
  const valText = getLiveDimensionText(entry, measurements, unit);
  const twoThirdsMm = Math.round(computed.landmarks.twoThirdsABDistanceFromWrist);

  // Use unique SVG marker IDs per measurement key so defs never collide between thumbnail & modal
  const uid = `mg-${entry.key}`;

  switch (entry.key) {
    case 'orthosisThickness':
      return (
        <svg
          viewBox="0 0 960 720"
          role="img"
          aria-label={`${entry.title} — ${entry.visualMedia.caption}`}
          className="mvg-svg"
        >
          <defs>
            <marker id={`${uid}-arr`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,1 L9,5 L0,9 z" fill="#6A4FB8" />
            </marker>
          </defs>
          <image
            href={entry.visualMedia.photoPath}
            x="0"
            y="0"
            width="960"
            height="720"
            preserveAspectRatio="xMidYMid slice"
          />
          {/* Highlight ring around actual white thermoplastic wall cross-section edge on ulnar forearm side */}
          <circle cx="348" cy="405" r="42" fill="none" stroke="#6A4FB8" strokeWidth="5" />
          <line x1="348" y1="358" x2="348" y2="395" stroke="#6A4FB8" strokeWidth="4.5" markerEnd={`url(#${uid}-arr)`} />
          <line x1="348" y1="452" x2="348" y2="416" stroke="#6A4FB8" strokeWidth="4.5" markerEnd={`url(#${uid}-arr)`} />
          <line x1="385" y1="422" x2="530" y2="482" stroke="#6A4FB8" strokeWidth="3" strokeDasharray="7 5" />

          {/* Callout inset: Orthosis shell cross-section (positioned clear of bottom-right Enlarge chip) */}
          <g transform="translate(530, 382)">
            <rect x="0" y="0" width="405" height="218" rx="6" fill="#F2F4F1" fillOpacity="0.97" stroke="#6A4FB8" strokeWidth="3" />
            <text x="18" y="28" fill="#1B2B29" fontSize="19" fontWeight="700">
              Shell Cross-Section (CAD Wall)
            </text>
            {/* Curved orthosis shell cross-section profile */}
            <path
              d="M36,155 Q195,78 354,155 L354,180 Q195,103 36,180 Z"
              fill="#6A4FB8"
              fillOpacity="0.22"
              stroke="#6A4FB8"
              strokeWidth="3"
            />
            <line x1="195" y1="68" x2="195" y2="115" stroke="#1B2B29" strokeWidth="2.5" markerEnd={`url(#${uid}-arr)`} />
            <line x1="195" y1="195" x2="195" y2="146" stroke="#1B2B29" strokeWidth="2.5" markerEnd={`url(#${uid}-arr)`} />
            <text x="195" y="60" textAnchor="middle" fill="#6A4FB8" fontSize="20" fontWeight="700">
              h_ort = {valText}
            </text>
            <text x="195" y="207" textAnchor="middle" fill="#5C6F6B" fontSize="15" fontWeight="600">
              Design wall parameter (not a body dimension)
            </text>
          </g>
        </svg>
      );

    case 'iOffset':
      return (
        <svg
          viewBox="0 0 640 420"
          role="img"
          aria-label={`${entry.title} — ${entry.visualMedia.caption}`}
          className="mvg-svg"
        >
          <defs>
            <marker id={`${uid}-arr`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,1 L9,5 L0,9 z" fill="#2E9A67" />
            </marker>
          </defs>
          <rect x="0" y="0" width="640" height="420" fill="#FBFCFB" />
          {/* Drafting grid */}
          {Array.from({ length: 16 }, (_, k) => (
            <line key={'vx' + k} x1={k * 40} y1="0" x2={k * 40} y2="420" stroke="#E3E9E5" strokeWidth="1" />
          ))}
          {Array.from({ length: 11 }, (_, k) => (
            <line key={'hy' + k} x1="0" y1={k * 40} x2="640" y2={k * 40} stroke="#E3E9E5" strokeWidth="1" />
          ))}

          {/* FoRTE Reference Forearm-to-Wrist Section */}
          <text x="24" y="34" fill="#1B2B29" fontSize="19" fontWeight="700">
            FoRTE Reference: Lateral Flange Offset (i)
          </text>
          {/* Centerline */}
          <line x1="270" y1="60" x2="270" y2="390" stroke="#1B2B29" strokeWidth="2" strokeDasharray="8 6" />
          {/* Outer orthosis boundary (navy blue matching FoRTE diagram) */}
          <path
            d="M115,380 L132,120 Q136,75 180,68 L368,94 Q404,104 408,145 L425,380"
            fill="#F2F4F1"
            fillOpacity="0.6"
            stroke="#1D3582"
            strokeWidth="4"
          />
          {/* Inner anatomical core lines (dashed grey matching FoRTE diagram) */}
          <line x1="175" y1="90" x2="165" y2="380" stroke="#9BA8A3" strokeWidth="2.5" strokeDasharray="7 5" />
          <line x1="365" y1="95" x2="375" y2="380" stroke="#9BA8A3" strokeWidth="2.5" strokeDasharray="7 5" />

          {/* Exact FoRTE forearm i callout (two black dots + perpendicular line) */}
          <line x1="370" y1="255" x2="417" y2="255" stroke="#2E9A67" strokeWidth="4" markerStart={`url(#${uid}-arr)`} markerEnd={`url(#${uid}-arr)`} />
          <circle cx="370" cy="255" r="7" fill="#1B2B29" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="417" cy="255" r="7" fill="#1B2B29" stroke="#FFFFFF" strokeWidth="2" />
          <rect x="435" y="232" width="182" height="44" rx="4" fill="#1B2B29" />
          <text x="526" y="260" textAnchor="middle" fill="#FFFFFF" fontSize="18" fontWeight="700">
            i = {valText}
          </text>

          {/* 2 * i radial palm reference shown in FoRTE screenshot (shifted left outside outline) */}
          <line x1="126" y1="158" x2="171" y2="158" stroke="#6A4FB8" strokeWidth="3.5" strokeDasharray="5 3" />
          <line x1="94" y1="158" x2="126" y2="158" stroke="#6A4FB8" strokeWidth="1.5" />
          <rect x="12" y="138" width="96" height="38" rx="4" fill="#F7F5FC" stroke="#6A4FB8" strokeWidth="1.8" />
          <text x="60" y="162" textAnchor="middle" fill="#6A4FB8" fontSize="14.5" fontWeight="700">
            2 × i = {measurements.iOffset * 2}
          </text>
          <text x="18" y="405" textAnchor="start" fill="#5C6F6B" fontSize="13">
            Dashed grey = anatomical core · Navy = outer edge
          </text>
        </svg>
      );

    case 'tMajorAxis':
    case 'tMinorAxis':
    case 'tAngle': {
      const maj = measurements.tMajorAxis;
      const min = measurements.tMinorAxis;
      const ang = measurements.tAngle;
      // Scale nicely into 640x420 FoRTE reference view
      const scale = 3.2;
      const rx = Math.max(22, Math.min(115, (min * scale) / 2));
      const ry = Math.max(32, Math.min(135, (maj * scale) / 2));
      const cx = 310;
      const cy = 225;
      const isMaj = entry.key === 'tMajorAxis';
      const isMin = entry.key === 'tMinorAxis';
      const isAng = entry.key === 'tAngle';

      return (
        <svg
          viewBox="0 0 640 420"
          role="img"
          aria-label={`${entry.title} — ${entry.visualMedia.caption}`}
          className="mvg-svg"
        >
          <defs>
            <marker id={`${uid}-arr`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,1 L9,5 L0,9 z" fill="#6A4FB8" />
            </marker>
          </defs>
          <rect x="0" y="0" width="640" height="420" fill="#FBFCFB" />
          {Array.from({ length: 16 }, (_, k) => (
            <line key={'vx' + k} x1={k * 40} y1="0" x2={k * 40} y2="420" stroke="#E3E9E5" strokeWidth="1" />
          ))}
          {Array.from({ length: 11 }, (_, k) => (
            <line key={'hy' + k} x1="0" y1={k * 40} x2="640" y2={k * 40} stroke="#E3E9E5" strokeWidth="1" />
          ))}

          {/* FoRTE palm & wrist context outline */}
          <path
            d="M150,395 L156,115 Q160,72 208,62 L440,108 Q476,122 478,162 L485,395"
            fill="none"
            stroke="#1D3582"
            strokeWidth="3.5"
          />
          <line x1="125" y1="362" x2="510" y2="362" stroke="#1B2B29" strokeWidth="1.8" strokeDasharray="6 4" />
          <text x="518" y="367" fill="#5C6F6B" fontSize="14" fontWeight="600">
            e line
          </text>
          {/* Centerline */}
          <line x1="360" y1="45" x2="360" y2="395" stroke="#5C6F6B" strokeWidth="1.5" strokeDasharray="5 5" />

          {/* Vertical axis reference at ellipse center (used for t_angle) */}
          <line
            x1={cx}
            y1={cy - ry - 48}
            x2={cx}
            y2={cy + ry + 48}
            stroke={isAng ? '#1B2B29' : '#9BA8A3'}
            strokeWidth={isAng ? '2.2' : '1.2'}
            strokeDasharray="6 4"
          />

          {/* Rotated t-ellipse */}
          <g transform={`translate(${cx} ${cy}) rotate(${ang})`}>
            <ellipse
              cx="0"
              cy="0"
              rx={rx}
              ry={ry}
              fill="rgba(106,79,184,0.10)"
              stroke="#7A1E3A"
              strokeWidth="4"
            />
            <circle cx="0" cy="0" r="5.5" fill="#1B2B29" />

            {/* Major axis + witness lines */}
            <line
              x1="0"
              y1={-ry}
              x2="0"
              y2={ry}
              stroke={isMaj ? '#6A4FB8' : '#7A1E3A'}
              strokeWidth={isMaj ? '4' : isAng ? '3' : '1.5'}
              strokeDasharray={isMaj || isAng ? undefined : '5 4'}
              markerStart={isMaj ? `url(#${uid}-arr)` : undefined}
              markerEnd={isMaj ? `url(#${uid}-arr)` : undefined}
            />
            {isMaj && (
              <>
                <line x1="0" y1={-ry} x2={rx + 42} y2={-ry} stroke="#6A4FB8" strokeWidth="1.8" />
                <line x1="0" y1={ry} x2={rx + 42} y2={ry} stroke="#6A4FB8" strokeWidth="1.8" />
                <line
                  x1={rx + 32}
                  y1={-ry + 6}
                  x2={rx + 32}
                  y2={ry - 6}
                  stroke="#6A4FB8"
                  strokeWidth="3.5"
                  markerStart={`url(#${uid}-arr)`}
                  markerEnd={`url(#${uid}-arr)`}
                />
              </>
            )}

            {/* Minor axis + witness lines */}
            <line
              x1={-rx}
              y1="0"
              x2={rx}
              y2="0"
              stroke={isMin ? '#6A4FB8' : '#7A1E3A'}
              strokeWidth={isMin ? '4' : '1.5'}
              strokeDasharray={isMin ? undefined : '5 4'}
              markerStart={isMin ? `url(#${uid}-arr)` : undefined}
              markerEnd={isMin ? `url(#${uid}-arr)` : undefined}
            />
            {isMin && (
              <>
                <line x1={-rx} y1="0" x2={-rx} y2={-ry - 32} stroke="#6A4FB8" strokeWidth="1.8" />
                <line x1={rx} y1="0" x2={rx} y2={-ry - 32} stroke="#6A4FB8" strokeWidth="1.8" />
                <line
                  x1={-rx + 6}
                  y1={-ry - 22}
                  x2={rx - 6}
                  y2={-ry - 22}
                  stroke="#6A4FB8"
                  strokeWidth="3.5"
                  markerStart={`url(#${uid}-arr)`}
                  markerEnd={`url(#${uid}-arr)`}
                />
              </>
            )}
          </g>

          {/* Angle arc for t_angle */}
          {isAng && (
            <g>
              <line
                x1={cx}
                y1={cy}
                x2={cx + Math.sin((ang * Math.PI) / 180) * (ry + 45)}
                y2={cy - Math.cos((ang * Math.PI) / 180) * (ry + 45)}
                stroke="#6A4FB8"
                strokeWidth="3"
              />
              <path
                d={`M ${cx},${cy - 54} A 54,54 0 0,${ang >= 0 ? 1 : 0} ${
                  cx + Math.sin((ang * Math.PI) / 180) * 54
                },${cy - Math.cos((ang * Math.PI) / 180) * 54}`}
                fill="none"
                stroke="#6A4FB8"
                strokeWidth="3.5"
              />
            </g>
          )}

          {/* Header & Value Readout */}
          <text x="20" y="30" fill="#1B2B29" fontSize="18" fontWeight="700">
            FoRTE Reference: {entry.title}
          </text>
          <rect x="415" y="42" width="205" height="58" rx="4" fill="#1B2B29" stroke="#6A4FB8" strokeWidth="2" />
          <text x="517" y="68" textAnchor="middle" fill="#FFFFFF" fontSize="18" fontWeight="700">
            {entry.symbol} = {valText}
          </text>
          <text x="517" y="89" textAnchor="middle" fill="#DDD6FE" fontSize="13">
            {maj} × {min} mm @ {ang}°
          </text>
          <text x="18" y="410" textAnchor="start" fill="#5C6F6B" fontSize="12.5">
            Palm CAD cutout (distinct from ventilation holes)
          </text>
        </svg>
      );
    }
  }
}

export function MeasurementVisualGuide({
  entry,
  measurements,
  computed,
  unit,
}: Props) {
  const [enlarged, setEnlarged] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [entry.visualMedia.photoPath]);

  useEffect(() => {
    if (!enlarged) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEnlarged(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enlarged]);

  const vm = entry.visualMedia;
  const valText = getLiveDimensionText(entry, measurements, unit);
  const hasRealPhoto = vm.kind === 'annotated-photo' && Boolean(vm.photoPath);

  const renderVisual = (large = false) => {
    if (!hasRealPhoto) {
      return (
        <AnnotatedPhotoOrDiagramSvg
          entry={entry}
          measurements={measurements}
          computed={computed}
          unit={unit}
        />
      );
    }

    if (imageFailed) {
      return (
        <div className="mvg-photo-fallback" role="img" aria-label={entry.title + ' photo unavailable'}>
          <strong>Reference photo unavailable</strong>
          <span>Use the written FoRTE landmark instructions for this measurement.</span>
        </div>
      );
    }

    const aspectRatio =
      vm.imageWidth && vm.imageHeight
        ? String(vm.imageWidth) + ' / ' + String(vm.imageHeight)
        : '4 / 3';

    return (
      <div
        className="mvg-photo-stage"
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio,
          maxHeight: large ? '68vh' : 340,
          margin: '0 auto',
          overflow: 'hidden',
          borderRadius: 10,
          background: '#F7F8F6',
          lineHeight: 0,
        }}
      >
        <img
          className="mvg-real-photo"
          src={vm.photoPath}
          alt={entry.title + ': ' + vm.caption}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            objectPosition: 'center',
            borderRadius: 10,
          }}
        />
        <PhotoAnnotationOverlay entry={entry} />
      </div>
    );
  };

  const sourceCredit = (
    <>
      {vm.sourceUrl ? (
        <>
          <span>Source: </span>
          <a href={vm.sourceUrl} target="_blank" rel="noreferrer">
            {vm.sourceName}
          </a>
          {vm.author ? <span> · {vm.author}</span> : null}
          <span> · {vm.license}</span>
        </>
      ) : (
        <span>
          Source: {vm.sourceName} · {vm.license}
        </span>
      )}
    </>
  );

  // Body-measurement fields without an approved retained visual must not render
  // a photo, SVG substitute, photo caption, credit, or enlarge control.
  if (vm.kind === 'none') return null;

  return (
    <div className="mvg-wrap">
      <div className="mvg-frame">
        <button
          type="button"
          className="mvg-canvas-btn"
          aria-label={'Enlarge ' + entry.title + ' visual guide'}
          onClick={() => setEnlarged(true)}
        >
          {renderVisual(false)}
          <span className="mvg-zoom-chip">
            <Maximize2 size={13} aria-hidden="true" />
            <span>Enlarge</span>
          </span>
        </button>
      </div>

      <p className="mvg-caption">{vm.caption}</p>
      {hasRealPhoto ? (
        <p
          className="mvg-photo-note"
          style={{
            margin: '10px 0 0',
            padding: '9px 11px',
            borderRadius: 8,
            background: '#EEF2EF',
            color: '#52635E',
            fontSize: 12,
            lineHeight: 1.5,
          }}
        >
          {vm.photoAnnotation
            ? 'Green arrows show the measurement direction; green rings mark the circumference plane. Endpoint labels identify the FoRTE reference landmarks. The photo is instructional, not a scale-calibrated measuring instrument.'
            : 'Orthosis thickness is a CAD design parameter, not a patient measurement. Use the technical cross-section reference when setting this value.'}
        </p>
      ) : null}
      <div className="mvg-credit">{sourceCredit}</div>

      {enlarged && (
        <div
          className="mvg-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mvg-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEnlarged(false);
          }}
        >
          <div className="mvg-modal-box">
            <div className="mvg-modal-header">
              <div>
                <h3 id="mvg-modal-title">{entry.title}</h3>
                <div className="mvg-modal-sub">
                  <span>
                    {entry.kind === 'design-parameter'
                      ? 'Orthosis Design Parameter'
                      : 'Patient Body Measurement'}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <strong>{valText}</strong>
                  <span aria-hidden="true"> · </span>
                  <span>{entry.instrument}</span>
                </div>
              </div>
              <button
                type="button"
                className="mvg-modal-close"
                aria-label="Close enlarged visual guide"
                onClick={() => setEnlarged(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="mvg-modal-stage">{renderVisual(true)}</div>

            <div className="mvg-modal-footer">
              <p className="mvg-modal-cap">{vm.caption}</p>
              <p className="mvg-credit">{sourceCredit}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
