import { useEffect, useState } from 'react';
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
    case 'wristCircumference':
      return (
        <svg
          viewBox="0 30 960 640"
          role="img"
          aria-label={`${entry.title} — ${entry.visualMedia.caption}`}
          className="mvg-svg"
        >
          <defs>
            <marker id={`${uid}-arr`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,1 L9,5 L0,9 z" fill="#2E9A67" />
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
          {/* Subtle top/bottom vignette for annotation contrast */}
          <rect x="0" y="30" width="960" height="72" fill="rgba(27,43,41,0.45)" />
          {/* Distal wrist crease reference line (e) */}
          <line x1="210" y1="258" x2="755" y2="275" stroke="#FFFFFF" strokeWidth="2.5" strokeDasharray="8 6" opacity="0.85" />
          {/* Rear-side translucent loop of measuring tape */}
          <path
            d="M286,256 Q486,208 686,272"
            fill="none"
            stroke="#2E9A67"
            strokeWidth="22"
            strokeDasharray="10 8"
            opacity="0.42"
          />
          {/* Front measuring tape ribbon */}
          <path
            d="M286,256 Q486,312 686,272"
            fill="none"
            stroke="#E3F4EB"
            strokeWidth="26"
            strokeLinecap="round"
            opacity="0.94"
          />
          <path
            d="M286,256 Q486,312 686,272"
            fill="none"
            stroke="#2E9A67"
            strokeWidth="4"
            markerStart={`url(#${uid}-arr)`}
            markerEnd={`url(#${uid}-arr)`}
          />
          {/* Measuring tape millimetre tick marks along the front curve */}
          {Array.from({ length: 17 }, (_, i) => {
            const t = (i + 1) / 18;
            const x = 286 + (686 - 286) * t;
            const y = (1 - t) * (1 - t) * 256 + 2 * (1 - t) * t * 312 + t * t * 272;
            const tickLen = i % 4 === 0 ? 11 : 6;
            return (
              <line
                key={i}
                x1={x}
                y1={y - tickLen}
                x2={x}
                y2={y + 4}
                stroke="#1B2B29"
                strokeWidth={i % 4 === 0 ? '2.2' : '1.4'}
              />
            );
          })}
          {/* Radial & ulnar styloid boundary dots */}
          <circle cx="286" cy="256" r="10" fill="#2E9A67" stroke="#FFFFFF" strokeWidth="3" />
          <circle cx="686" cy="272" r="10" fill="#2E9A67" stroke="#FFFFFF" strokeWidth="3" />
          {/* Labels */}
          <text x="24" y="75" fill="#FFFFFF" fontSize="24" fontWeight="700">
            e · Wrist Crease Level ({valText})
          </text>
          <g transform="translate(486, 355)">
            <rect x="-185" y="-22" width="370" height="42" rx="4" fill="#1B2B29" fillOpacity="0.9" stroke="#2E9A67" strokeWidth="2" />
            <text x="0" y="6" textAnchor="middle" fill="#FFFFFF" fontSize="21" fontWeight="700">
              e = {valText} (perpendicular wrap)
            </text>
          </g>
        </svg>
      );

    case 'forearmCircumference':
      return (
        <svg
          viewBox="45 100 520 650"
          role="img"
          aria-label={`${entry.title} — ${entry.visualMedia.caption}`}
          className="mvg-svg"
        >
          <defs>
            <marker id={`${uid}-arr`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,1 L9,5 L0,9 z" fill="#2E9A67" />
            </marker>
          </defs>
          <image
            href={entry.visualMedia.photoPath}
            x="0"
            y="0"
            width="960"
            height="1360"
            preserveAspectRatio="xMinYMin slice"
          />
          {/* Wrist crease e reference */}
          <line x1="120" y1="226" x2="345" y2="218" stroke="#1B2B29" strokeWidth="2.5" strokeDasharray="7 5" />
          <rect x="352" y="200" width="175" height="32" rx="3" fill="#1B2B29" fillOpacity="0.88" />
          <text x="439" y="222" textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="700">
            e (wrist reference)
          </text>

          {/* AB span guide arrow from e down to h */}
          <line x1="108" y1="226" x2="108" y2="495" stroke="#5C6F6B" strokeWidth="2.2" strokeDasharray="5 4" />
          <rect x="52" y="335" width="95" height="28" rx="3" fill="#F2F4F1" fillOpacity="0.94" stroke="#5C6F6B" />
          <text x="100" y="354" textAnchor="middle" fill="#1B2B29" fontSize="15" fontWeight="700">
            AB = {measurements.forearmLength} mm
          </text>

          {/* Rear return loop of forearm tape at h */}
          <path d="M138,492 Q232,456 326,488" fill="none" stroke="#2E9A67" strokeWidth="18" strokeDasharray="8 6" opacity="0.4" />
          {/* Front measuring tape ribbon at h */}
          <path d="M138,492 Q232,534 326,488" fill="none" stroke="#E3F4EB" strokeWidth="22" strokeLinecap="round" opacity="0.96" />
          <path
            d="M138,492 Q232,534 326,488"
            fill="none"
            stroke="#2E9A67"
            strokeWidth="3.5"
            markerStart={`url(#${uid}-arr)`}
            markerEnd={`url(#${uid}-arr)`}
          />
          {Array.from({ length: 13 }, (_, i) => {
            const t = (i + 1) / 14;
            const x = 138 + (326 - 138) * t;
            const y = (1 - t) * (1 - t) * 492 + 2 * (1 - t) * t * 534 + t * t * 488;
            return (
              <line
                key={i}
                x1={x}
                y1={y - (i % 3 === 0 ? 9 : 5)}
                x2={x}
                y2={y + 3}
                stroke="#1B2B29"
                strokeWidth="1.8"
              />
            );
          })}
          <circle cx="138" cy="492" r="8" fill="#2E9A67" stroke="#FFFFFF" strokeWidth="2.5" />
          <circle cx="326" cy="488" r="8" fill="#2E9A67" stroke="#FFFFFF" strokeWidth="2.5" />

          <g transform="translate(265, 580)">
            <rect x="-180" y="-20" width="360" height="38" rx="4" fill="#1B2B29" fillOpacity="0.92" stroke="#2E9A67" strokeWidth="2" />
            <text x="0" y="5" textAnchor="middle" fill="#FFFFFF" fontSize="18" fontWeight="700">
              h = {valText} (proximal cuff)
            </text>
          </g>
        </svg>
      );

    case 'forearmLength':
      return (
        <svg
          viewBox="240 165 705 445"
          role="img"
          aria-label={`${entry.title} — ${entry.visualMedia.caption}`}
          className="mvg-svg"
        >
          <defs>
            <marker id={`${uid}-arr`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,1 L9,5 L0,9 z" fill="#2E9A67" />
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
          {/* Proximal forearm end h */}
          <line x1="382" y1="240" x2="382" y2="480" stroke="#1B2B29" strokeWidth="3.5" />
          <circle cx="382" cy="378" r="9" fill="#2E9A67" stroke="#FFFFFF" strokeWidth="3" />
          <rect x="324" y="485" width="116" height="34" rx="3" fill="#1B2B29" fillOpacity="0.9" />
          <text x="382" y="508" textAnchor="middle" fill="#FFFFFF" fontSize="18" fontWeight="700">
            h (prox.)
          </text>

          {/* Derived 2/3 AB station (1/3 from h, 2/3 from e = 382 + (705-382)/3 = 490) */}
          <line x1="490" y1="280" x2="490" y2="475" stroke="#2E9A67" strokeWidth="3" strokeDasharray="8 6" />
          <rect x="424" y="528" width="215" height="34" rx="3" fill="#2E9A67" fillOpacity="0.95" />
          <text x="532" y="551" textAnchor="middle" fill="#FFFFFF" fontSize="17" fontWeight="700">
            2/3 AB = {twoThirdsMm} mm (derived)
          </text>

          {/* Distal wrist crease e */}
          <line x1="705" y1="240" x2="705" y2="480" stroke="#1B2B29" strokeWidth="3.5" />
          <circle cx="705" cy="380" r="9" fill="#2E9A67" stroke="#FFFFFF" strokeWidth="3" />
          <rect x="648" y="485" width="114" height="34" rx="3" fill="#1B2B29" fillOpacity="0.9" />
          <text x="705" y="508" textAnchor="middle" fill="#FFFFFF" fontSize="18" fontWeight="700">
            e (wrist)
          </text>

          {/* AB longitudinal span arrow */}
          <line
            x1="392"
            y1="265"
            x2="695"
            y2="265"
            stroke="#2E9A67"
            strokeWidth="5"
            markerStart={`url(#${uid}-arr)`}
            markerEnd={`url(#${uid}-arr)`}
          />
          <rect x="438" y="196" width="210" height="40" rx="4" fill="#1B2B29" fillOpacity="0.92" stroke="#2E9A67" strokeWidth="2" />
          <text x="543" y="223" textAnchor="middle" fill="#FFFFFF" fontSize="20" fontWeight="700">
            AB = {valText}
          </text>
        </svg>
      );

    case 'eM2Distance':
      return (
        <svg
          viewBox="35 450 865 730"
          role="img"
          aria-label={`${entry.title} — ${entry.visualMedia.caption}`}
          className="mvg-svg"
        >
          <defs>
            <marker id={`${uid}-arr`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,1 L9,5 L0,9 z" fill="#2E9A67" />
            </marker>
          </defs>
          <image
            href={entry.visualMedia.photoPath}
            x="0"
            y="0"
            width="960"
            height="1440"
            preserveAspectRatio="xMidYMid slice"
          />
          {/* Wrist crease e reference */}
          <line x1="120" y1="1045" x2="770" y2="1045" stroke="#1B2B29" strokeWidth="3.5" />
          <rect x="130" y="1060" width="255" height="36" rx="4" fill="#1B2B29" fillOpacity="0.9" />
          <text x="257" y="1084" textAnchor="middle" fill="#FFFFFF" fontSize="20" fontWeight="700">
            e · Wrist reference line
          </text>

          {/* M II landmark (2nd metacarpal head on left dorsal hand) */}
          <line x1="490" y1="635" x2="770" y2="635" stroke="#2E9A67" strokeWidth="3" strokeDasharray="8 6" />
          <circle cx="490" cy="635" r="24" fill="none" stroke="#FFFFFF" strokeWidth="4" />
          <circle cx="490" cy="635" r="11" fill="#2E9A67" stroke="#FFFFFF" strokeWidth="3" />
          <rect x="330" y="555" width="215" height="38" rx="4" fill="#1B2B29" fillOpacity="0.92" stroke="#2E9A67" strokeWidth="2" />
          <text x="437" y="581" textAnchor="middle" fill="#FFFFFF" fontSize="20" fontWeight="700">
            M II (2nd MCP head)
          </text>

          {/* Vertical e - M II dimension arrow */}
          <line
            x1="735"
            y1="646"
            x2="735"
            y2="1034"
            stroke="#2E9A67"
            strokeWidth="5.5"
            markerStart={`url(#${uid}-arr)`}
            markerEnd={`url(#${uid}-arr)`}
          />
          <circle cx="735" cy="1045" r="8" fill="#1B2B29" stroke="#FFFFFF" strokeWidth="2.5" />
          <circle cx="735" cy="635" r="8" fill="#2E9A67" stroke="#FFFFFF" strokeWidth="2.5" />

          <rect x="570" y="810" width="310" height="58" rx="4" fill="#1B2B29" fillOpacity="0.92" stroke="#2E9A67" strokeWidth="2" />
          <text x="725" y="835" textAnchor="middle" fill="#FFFFFF" fontSize="20" fontWeight="700">
            e–M II = {valText}
          </text>
          <text x="725" y="859" textAnchor="middle" fill="#A6E3C3" fontSize="16" fontWeight="600">
            Measured vertically (parallel to axis)
          </text>
        </svg>
      );

    case 'eMVDistance':
      return (
        <svg
          viewBox="90 380 790 610"
          role="img"
          aria-label={`${entry.title} — ${entry.visualMedia.caption}`}
          className="mvg-svg"
        >
          <defs>
            <marker id={`${uid}-arr`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,1 L9,5 L0,9 z" fill="#2E9A67" />
            </marker>
          </defs>
          <image
            href={entry.visualMedia.photoPath}
            x="0"
            y="0"
            width="960"
            height="1280"
            preserveAspectRatio="xMidYMid slice"
          />
          {/* Wrist crease e reference */}
          <line x1="250" y1="885" x2="770" y2="885" stroke="#1B2B29" strokeWidth="3.5" />
          <rect x="255" y="902" width="245" height="36" rx="4" fill="#1B2B29" fillOpacity="0.9" />
          <text x="377" y="926" textAnchor="middle" fill="#FFFFFF" fontSize="20" fontWeight="700">
            e · Wrist reference line
          </text>

          {/* M V landmark (5th metacarpal head on ulnar border of right dorsal hand) */}
          <line x1="658" y1="612" x2="788" y2="612" stroke="#2E9A67" strokeWidth="3" strokeDasharray="8 6" />
          <circle cx="658" cy="612" r="22" fill="none" stroke="#FFFFFF" strokeWidth="3.5" />
          <circle cx="658" cy="612" r="10" fill="#2E9A67" stroke="#FFFFFF" strokeWidth="3" />
          <rect x="520" y="534" width="215" height="38" rx="4" fill="#1B2B29" fillOpacity="0.92" stroke="#2E9A67" strokeWidth="2" />
          <text x="627" y="560" textAnchor="middle" fill="#FFFFFF" fontSize="20" fontWeight="700">
            M V (5th MCP head)
          </text>

          {/* Vertical e - M V dimension arrow */}
          <line
            x1="762"
            y1="623"
            x2="762"
            y2="874"
            stroke="#2E9A67"
            strokeWidth="5.5"
            markerStart={`url(#${uid}-arr)`}
            markerEnd={`url(#${uid}-arr)`}
          />
          <circle cx="762" cy="885" r="8" fill="#1B2B29" stroke="#FFFFFF" strokeWidth="2.5" />
          <circle cx="762" cy="612" r="8" fill="#2E9A67" stroke="#FFFFFF" strokeWidth="2.5" />

          <rect x="480" y="715" width="265" height="58" rx="4" fill="#1B2B29" fillOpacity="0.92" stroke="#2E9A67" strokeWidth="2" />
          <text x="612" y="740" textAnchor="middle" fill="#FFFFFF" fontSize="20" fontWeight="700">
            e–M V = {valText}
          </text>
          <text x="612" y="764" textAnchor="middle" fill="#A6E3C3" fontSize="16" fontWeight="600">
            Vertical ulnar projection
          </text>
        </svg>
      );

    case 'm2m5Distance':
      return (
        <svg
          viewBox="40 50 860 640"
          role="img"
          aria-label={`${entry.title} — ${entry.visualMedia.caption}`}
          className="mvg-svg"
        >
          <defs>
            <marker id={`${uid}-arr`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,1 L9,5 L0,9 z" fill="#2E9A67" />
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
          {/* M V landmark (5th MCP, top-left knuckle) & M II landmark (2nd MCP, lower-right knuckle) */}
          <circle cx="322" cy="296" r="19" fill="none" stroke="#1B2B29" strokeWidth="2.5" strokeDasharray="5 4" />
          <circle cx="322" cy="296" r="10" fill="#2E9A67" stroke="#FFFFFF" strokeWidth="3" />
          <circle cx="454" cy="408" r="19" fill="none" stroke="#1B2B29" strokeWidth="2.5" strokeDasharray="5 4" />
          <circle cx="454" cy="408" r="10" fill="#2E9A67" stroke="#FFFFFF" strokeWidth="3" />

          {/* Offset witness lines down-left onto dorsum */}
          <line x1="322" y1="296" x2="255" y2="383" stroke="#1B2B29" strokeWidth="2.5" strokeDasharray="6 5" />
          <line x1="454" y1="408" x2="387" y2="495" stroke="#1B2B29" strokeWidth="2.5" strokeDasharray="6 5" />

          {/* Direct oblique span arrow */}
          <line
            x1="264"
            y1="371"
            x2="396"
            y2="483"
            stroke="#2E9A67"
            strokeWidth="5.5"
            markerStart={`url(#${uid}-arr)`}
            markerEnd={`url(#${uid}-arr)`}
          />

          <rect x="205" y="218" width="128" height="36" rx="4" fill="#1B2B29" fillOpacity="0.92" />
          <text x="269" y="242" textAnchor="middle" fill="#FFFFFF" fontSize="19" fontWeight="700">
            M V (5th)
          </text>
          <rect x="482" y="388" width="128" height="36" rx="4" fill="#1B2B29" fillOpacity="0.92" />
          <text x="546" y="412" textAnchor="middle" fill="#FFFFFF" fontSize="19" fontWeight="700">
            M II (2nd)
          </text>

          <rect x="135" y="512" width="320" height="44" rx="4" fill="#1B2B29" fillOpacity="0.94" stroke="#2E9A67" strokeWidth="2" />
          <text x="295" y="541" textAnchor="middle" fill="#FFFFFF" fontSize="20" fontWeight="700">
            M II–M V span = {valText}
          </text>
        </svg>
      );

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

    return (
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
          maxHeight: large ? '68vh' : 340,
          height: 'auto',
          objectFit: 'contain',
          objectPosition: 'center',
          borderRadius: 10,
          background: '#F7F8F6',
        }}
      />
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
          This real photograph provides visual context. Use the FoRTE reference drawing and the
          measurement steps below to locate the exact point and direction for this parameter.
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
