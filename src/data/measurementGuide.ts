import type { PatientMeasurements } from '../types/orthosis';

export type MeasurementSection = 'circumference' | 'distance' | 'orthosis';
export type MeasurementKind = 'patient-measurement' | 'design-parameter';
export type LengthUnit = 'mm' | 'cm';

export type IllustrationType =
  | 'tape-wrist'
  | 'tape-forearm'
  | 'linear-ab'
  | 'linear-em2'
  | 'linear-em5'
  | 'linear-m2m5'
  | 'linear-i'
  | 'param-thickness'
  | 'param-t-major'
  | 'param-t-minor'
  | 'param-t-angle';

export interface RangeThreshold {
  min: number; // always stored in mm (or degrees for angle)
  max: number;
}

export type RangeThresholds = Record<keyof PatientMeasurements, RangeThreshold>;

export type VisualGuideKind = 'annotated-photo' | 'forte-technical';

export interface VisualGuideMedia {
  kind: VisualGuideKind;
  photoPath?: string;
  imageWidth?: number;
  imageHeight?: number;
  caption: string;
  sourceName: string;
  sourceUrl?: string;
  author?: string;
  license: string;
}

export interface MeasurementGuideEntry {
  key: keyof PatientMeasurements;
  order: number;
  section: MeasurementSection;
  sectionTitle: string;
  kind: MeasurementKind;
  symbol: string;
  title: string;
  unit: 'mm' | 'degrees';
  supportsCm: boolean;
  illustration: IllustrationType;
  visualMedia: VisualGuideMedia;
  instrument: string;
  shortDiagramHint: string;
  steps: string[];
  commonMistakes: string[];
  defaultThreshold: RangeThreshold;
}

export const SECTION_LABELS: Record<MeasurementSection, string> = {
  circumference: 'A. Circumference Measurements',
  distance: 'B. Anatomical Distances',
  orthosis: 'C. Orthosis Geometry Parameters',
};

export const MEASUREMENT_GUIDE_ENTRIES: MeasurementGuideEntry[] = [
  // A. Circumference Measurements
  {
    key: 'wristCircumference',
    order: 1,
    section: 'circumference',
    sectionTitle: SECTION_LABELS.circumference,
    kind: 'patient-measurement',
    symbol: 'e',
    title: 'e - Wrist circumference',
    unit: 'mm',
    supportsCm: true,
    illustration: 'tape-wrist',
    visualMedia: {
      kind: 'annotated-photo',
      photoPath: 'https://images.pexels.com/photos/6461080/pexels-photo-6461080.jpeg?cs=srgb&dl=pexels-pavel-danilyuk-6461080.jpg&fm=jpg',
      imageWidth: 960,
      imageHeight: 720,
      caption: 'Wrap flexible tape snugly around the distal wrist crease (e), perpendicular to the forearm axis.',
      sourceName: 'Pexels · A Person Measuring a Woman’s Wrist',
      sourceUrl: 'https://www.pexels.com/photo/a-person-measuring-a-woman-s-wrist-6461080/',
      author: 'Pavel Danilyuk',
      license: 'Pexels License (free to use)',
    },
    instrument: 'Flexible non-stretch clinical measuring tape',
    shortDiagramHint:
      'Wrap tape snugly around the distal wrist crease (e line) at the radial/ulnar styloids without compressing skin.',
    steps: [
      'Position the patient’s forearm in neutral pronation/supination with the wrist in slight functional extension.',
      'Locate the wrist reference line (e) at the level of the distal wrist crease / ulnar and radial styloid processes.',
      'Wrap the flexible tape flat and perpendicular to the forearm axis around the wrist so both ends meet cleanly.',
      'Read the circumference without pulling tight enough to indent soft tissue.',
    ],
    commonMistakes: [
      'Angling the tape diagonally across the wrist rather than keeping it perpendicular to the forearm midline.',
      'Compressing soft tissue or reading over a watch/sleeve.',
    ],
    defaultThreshold: { min: 120, max: 250 },
  },
  {
    key: 'forearmCircumference',
    order: 2,
    section: 'circumference',
    sectionTitle: SECTION_LABELS.circumference,
    kind: 'patient-measurement',
    symbol: 'h',
    title: 'h - Forearm circumference',
    unit: 'mm',
    supportsCm: true,
    illustration: 'tape-forearm',
    visualMedia: {
      kind: 'annotated-photo',
      photoPath: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10994615/bin/JMedLife-16-1776-g002.jpg',
      imageWidth: 960,
      imageHeight: 1360,
      caption: 'Real clinical measurement examples. The figure includes a forearm-circumference photograph; use the FoRTE diagram to place h at the exact AB reference station, rather than copying the generic point shown in the paper.',
      sourceName: 'Journal of Medicine and Life · Figure 2 (Anthropometric measurements)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10994615/',
      author: 'Mariam Ameer et al. (2023)',
      license: 'CC BY 4.0; attribution required',
    },
    instrument: 'Flexible non-stretch clinical measuring tape',
    shortDiagramHint:
      'Measure forearm circumference (h) at the proximal AB endpoint, perpendicular to the forearm axis.',
    steps: [
      'Determine the proximal forearm endpoint at distance AB from the wrist reference line (e).',
      'Keep the elbow relaxed and muscles resting (not actively clenched).',
      'Wrap the tape cleanly around the forearm perpendicular to the longitudinal midline.',
      'Record the reading in millimetres (or centimetres with cm mode active).',
    ],
    commonMistakes: [
      'Measuring while the patient flexes forearm muscles, which artificially inflates circumference.',
      'Taking the reading significantly proximal or distal to the marked AB station.',
    ],
    defaultThreshold: { min: 150, max: 350 },
  },

  // B. Anatomical Distances
  {
    key: 'forearmLength',
    order: 3,
    section: 'distance',
    sectionTitle: SECTION_LABELS.distance,
    kind: 'patient-measurement',
    symbol: 'AB',
    title: 'AB - Forearm length',
    unit: 'mm',
    supportsCm: true,
    illustration: 'linear-ab',
    visualMedia: {
      kind: 'annotated-photo',
      photoPath: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10994615/bin/JMedLife-16-1776-g002.jpg',
      imageWidth: 960,
      imageHeight: 720,
      caption: 'Real anthropometric reference figure. Its upper photograph demonstrates a longitudinal forearm measurement; use the FoRTE reference drawing for the precise e-to-AB endpoints used by this orthosis.',
      sourceName: 'Journal of Medicine and Life · Figure 2 (Anthropometric measurements)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10994615/',
      author: 'Mariam Ameer et al. (2023)',
      license: 'CC BY 4.0; attribution required',
    },
    instrument: 'Rigid millimetre ruler or anthropometric tape',
    shortDiagramHint:
      'Linear longitudinal span from wrist line (e) proximally to forearm end (h). Automatically derives the 2/3 AB station.',
    steps: [
      'Start at the wrist circumference reference line (e).',
      'Measure proximally along the central longitudinal axis of the forearm toward the elbow crease (stopping short of elbow flexion interference).',
      'Mark the proximal endpoint where the orthosis cuff will terminate (level h).',
      'The 2/3 AB landmark station is calculated automatically from this AB value.',
    ],
    commonMistakes: [
      'Extending AB into the antecubital fossa, which restricts elbow flexion.',
      'Measuring along a curved diagonal instead of straight along the longitudinal axis.',
    ],
    defaultThreshold: { min: 160, max: 350 },
  },
  {
    key: 'eM2Distance',
    order: 4,
    section: 'distance',
    sectionTitle: SECTION_LABELS.distance,
    kind: 'patient-measurement',
    symbol: 'e–M II',
    title: 'e - M II distance',
    unit: 'mm',
    supportsCm: true,
    illustration: 'linear-em2',
    visualMedia: {
      kind: 'annotated-photo',
      photoPath: '/measurements/e_m2_distance.jpg',
      imageWidth: 960,
      imageHeight: 1440,
      caption: 'Dorsal view: measure vertically (parallel to forearm axis) from wrist line e to 2nd metacarpal head (M II).',
      sourceName: 'Wikimedia Commons · File:Hand, fingers - back.jpg',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Hand,_fingers_-_back.jpg',
      author: 'Genusfotografen (Tomas Gunnarsson) / Wikimedia Sverige',
      license: 'CC BY-SA 4.0',
    },
    instrument: 'Rigid millimetre ruler or sliding caliper',
    shortDiagramHint:
      'Vertical longitudinal distance from the wrist line (e) distally to the 2nd metacarpal head landmark (M II).',
    steps: [
      'Start on the wrist reference line (e) at the palmar/dorsal wrist crease.',
      'Palpate the 2nd metacarpal head / distal palmar crease level at the index finger base (M II).',
      'Measure vertically (parallel to the forearm midline, not diagonally) from line e to the M II level.',
    ],
    commonMistakes: [
      'Measuring diagonally from the wrist midline instead of vertically from the e reference line.',
      'Placing M II too distally onto the proximal phalanx, which blocks MCP flexion.',
    ],
    defaultThreshold: { min: 55, max: 145 },
  },
  {
    key: 'eMVDistance',
    order: 5,
    section: 'distance',
    sectionTitle: SECTION_LABELS.distance,
    kind: 'patient-measurement',
    symbol: 'e–M V',
    title: 'e - M V distance',
    unit: 'mm',
    supportsCm: true,
    illustration: 'linear-em5',
    visualMedia: {
      kind: 'annotated-photo',
      photoPath: '/measurements/e_mv_distance.jpg',
      imageWidth: 960,
      imageHeight: 1280,
      caption: 'Dorsal view: measure vertically from wrist line e to 5th metacarpal head (M V) at the ulnar border.',
      sourceName: 'Wikimedia Commons · File:Right hand back against wall.jpg',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Right_hand_back_against_wall.jpg',
      author: 'OpalYosutebito',
      license: 'CC0 (Public Domain)',
    },
    instrument: 'Rigid millimetre ruler or sliding caliper',
    shortDiagramHint:
      'Vertical longitudinal distance from the wrist line (e) distally to the 5th metacarpal head landmark (M V).',
    steps: [
      'Start on the wrist reference line (e).',
      'Palpate the 5th metacarpal head / ulnar distal palmar crease at the little finger base (M V).',
      'Measure vertically (parallel to the longitudinal centerline) from line e up to the M V level.',
    ],
    commonMistakes: [
      'Ignoring the natural ulnar palmar slope (e–M V is normally shorter than e–M II).',
      'Measuring diagonally across the palm rather than vertically.',
    ],
    defaultThreshold: { min: 45, max: 130 },
  },
  {
    key: 'm2m5Distance',
    order: 6,
    section: 'distance',
    sectionTitle: SECTION_LABELS.distance,
    kind: 'patient-measurement',
    symbol: 'M II–M V',
    title: 'M II - M V distance',
    unit: 'mm',
    supportsCm: true,
    illustration: 'linear-m2m5',
    visualMedia: {
      kind: 'annotated-photo',
      photoPath: 'https://media.springernature.com/lw685/springer-static/image/art%3A10.1038%2Fs41598-024-59403-x/MediaObjects/41598_2024_59403_Fig2_HTML.jpg',
      imageWidth: 960,
      imageHeight: 720,
      caption: 'Real photograph of hand breadth measured with a digital Vernier caliper. The cited study defines hand breadth between the prominent heads of metacarpals II and V; follow the FoRTE drawing for its specific oblique measurement line.',
      sourceName: 'Scientific Reports · Figure 2 (Hand breadth measurement)',
      sourceUrl: 'https://www.nature.com/articles/s41598-024-59403-x',
      author: 'Samuel Bimpong et al. (2024)',
      license: 'CC BY 4.0; attribution required',
    },
    instrument: 'Sliding caliper or rigid millimetre ruler',
    shortDiagramHint:
      'Direct span between landmark M II (index metacarpal head) and landmark M V (fifth metacarpal head) along the distal palmar slope.',
    steps: [
      'Identify landmark M II at the radial/index metacarpal head and M V at the ulnar/fifth metacarpal head.',
      'Place the ruler or caliper directly from M II to M V along the oblique metacarpal line.',
      'Ensure this span exceeds |e–M II − e–M V| so the oblique distal edge forms a valid triangle.',
    ],
    commonMistakes: [
      'Measuring horizontally across the palm instead of directly from M II to M V along the oblique arch.',
      'Wrapping the tape excessively around the sides of the hand.',
    ],
    defaultThreshold: { min: 40, max: 105 },
  },
  {
    key: 'iOffset',
    order: 7,
    section: 'distance',
    sectionTitle: SECTION_LABELS.distance,
    kind: 'patient-measurement',
    symbol: 'i',
    title: 'i',
    unit: 'mm',
    supportsCm: true,
    illustration: 'linear-i',
    visualMedia: {
      kind: 'forte-technical',
      caption: 'FoRTE reference diagram: lateral offset i from inner anatomical core line to outer shell edge (and 2×i radial palm clearance).',
      sourceName: 'FoRTE Plus Reference Geometry Specification',
      license: 'Technical CAD Reference',
    },
    instrument: 'Millimetre ruler / anatomical flange gauge',
    shortDiagramHint:
      'Lateral wrap offset (i) from the inner anatomical reference line to the outer orthosis border (and 2×i reference at the radial palm).',
    steps: [
      'Locate the lateral boundary of the inner anatomical core width on the forearm/wrist.',
      'Measure outward perpendicular to the edge to define how far the orthosis flange wraps around the medial/lateral aspect.',
      'Note that on the radial palm side, the reference drawing uses 2×i clearance around the thenar / t-ellipse margin.',
    ],
    commonMistakes: [
      'Setting i too small (< 8 mm), leaving insufficient lateral containment around the forearm.',
      'Setting i too large, causing dorsal-to-volar shell edges to collide or pinch.',
    ],
    defaultThreshold: { min: 8, max: 38 },
  },

  // C. Orthosis Geometry Parameters
  {
    key: 'orthosisThickness',
    order: 8,
    section: 'orthosis',
    sectionTitle: SECTION_LABELS.orthosis,
    kind: 'design-parameter',
    symbol: 'h_ort',
    title: 'Orthosis thickness',
    unit: 'mm',
    supportsCm: true,
    illustration: 'param-thickness',
    visualMedia: {
      kind: 'annotated-photo',
      photoPath: '/measurements/orthosis_thickness.jpg',
      imageWidth: 960,
      imageHeight: 720,
      caption: 'Clinical orthosis shell cross-sectional wall edge (h_ort): CAD design parameter extruded through the 3D shell.',
      sourceName: 'Wikimedia Commons · File:Upperlimb Orthosis Wrist Hand Orthosis.JPG',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Upperlimb_Orthosis_Wrist_Hand_Orthosis.JPG',
      author: 'SarahAnderson',
      license: 'CC BY-SA 3.0',
    },
    instrument: 'CAD design parameter (digital shell thickness)',
    shortDiagramHint:
      'Design parameter (not a body dimension): sets the baseline wall thickness (h_ort) extruded across the 3D shell.',
    steps: [
      'This is an orthosis CAD design parameter, not a patient anatomical measurement.',
      'Choose baseline wall thickness according to print material (TPU/PLA) and desired structural stiffness.',
      'Updating this value sets the baseline thickness across forearm, wrist, and palm (which can later be tuned per region in the Thickness tab).',
    ],
    commonMistakes: [
      'Treating h_ort as a patient skinfold or body measurement.',
      'Selecting < 2.0 mm for rigid support without a wrist reinforcement insert.',
    ],
    defaultThreshold: { min: 1.5, max: 5.5 },
  },
  {
    key: 'tMajorAxis',
    order: 9,
    section: 'orthosis',
    sectionTitle: SECTION_LABELS.orthosis,
    kind: 'design-parameter',
    symbol: 't major',
    title: 't - Major axis',
    unit: 'mm',
    supportsCm: true,
    illustration: 'param-t-major',
    visualMedia: {
      kind: 'forte-technical',
      caption: 'FoRTE palm reference: longitudinal major axis diameter of the maroon t-ellipse feature (t_major_axis).',
      sourceName: 'FoRTE Plus Reference Geometry Specification',
      license: 'Technical CAD Reference',
    },
    instrument: 'CAD design parameter (t-ellipse geometry)',
    shortDiagramHint:
      'Design parameter: longitudinal major diameter of the t-ellipse cutout in the palm/thenar zone (independent of ventilation holes).',
    steps: [
      'This is an orthosis cutout geometry parameter, not a direct body tape measurement.',
      'Adjust the major axis diameter of the maroon t-ellipse feature shown in the radial palm zone.',
      'Verify on the diagram that the t-ellipse fits cleanly inside the radial palm outline without touching the edge.',
    ],
    commonMistakes: [
      'Confusing the t-ellipse feature with the forearm/palm ventilation ellipse pattern.',
      'Entering a radius instead of the full major axis diameter.',
    ],
    defaultThreshold: { min: 15, max: 65 },
  },
  {
    key: 'tMinorAxis',
    order: 10,
    section: 'orthosis',
    sectionTitle: SECTION_LABELS.orthosis,
    kind: 'design-parameter',
    symbol: 't minor',
    title: 't - Minor axis',
    unit: 'mm',
    supportsCm: true,
    illustration: 'param-t-minor',
    visualMedia: {
      kind: 'forte-technical',
      caption: 'FoRTE palm reference: transverse minor axis diameter of the maroon t-ellipse feature (t_minor_axis).',
      sourceName: 'FoRTE Plus Reference Geometry Specification',
      license: 'Technical CAD Reference',
    },
    instrument: 'CAD design parameter (t-ellipse geometry)',
    shortDiagramHint:
      'Design parameter: transverse minor diameter of the t-ellipse cutout in the palm/thenar zone.',
    steps: [
      'This is an orthosis cutout geometry parameter, not a direct body tape measurement.',
      'Set the minor axis width perpendicular to the t-ellipse major axis.',
      'Confirm adequate radial shell margin remains between the t-ellipse and the outer palm border.',
    ],
    commonMistakes: [
      'Setting minor axis larger than major axis unintentionally or exceeding palm width.',
      'Confusing t-minor with ventilation pattern minor axis.',
    ],
    defaultThreshold: { min: 10, max: 45 },
  },
  {
    key: 'tAngle',
    order: 11,
    section: 'orthosis',
    sectionTitle: SECTION_LABELS.orthosis,
    kind: 'design-parameter',
    symbol: 't angle',
    title: 't - Angle',
    unit: 'degrees',
    supportsCm: false,
    illustration: 'param-t-angle',
    visualMedia: {
      kind: 'forte-technical',
      caption: 'FoRTE palm reference: angular tilt (t_angle) of the t-ellipse relative to the longitudinal centerline.',
      sourceName: 'FoRTE Plus Reference Geometry Specification',
      license: 'Technical CAD Reference',
    },
    instrument: 'CAD design parameter (angular orientation)',
    shortDiagramHint:
      'Design parameter: rotation angle (degrees) of the t-ellipse relative to the longitudinal axis (mirrored for left hand).',
    steps: [
      'This is an orthosis CAD orientation parameter in degrees (not a length or body circumference).',
      'Set the rotation tilt of the t-ellipse major axis relative to the longitudinal centerline.',
      'Left/right hand mirroring automatically reflects the t-angle symmetrically.',
    ],
    commonMistakes: [
      'Entering radians instead of degrees.',
      'Confusing t-angle with ventilation pattern rotation angle.',
    ],
    defaultThreshold: { min: -35, max: 35 },
  },
];

export const DEFAULT_RANGE_THRESHOLDS: RangeThresholds = MEASUREMENT_GUIDE_ENTRIES.reduce(
  (acc, entry) => {
    acc[entry.key] = { ...entry.defaultThreshold };
    return acc;
  },
  {} as RangeThresholds
);

export function getGuideEntry(key: keyof PatientMeasurements): MeasurementGuideEntry {
  const found = MEASUREMENT_GUIDE_ENTRIES.find((e) => e.key === key);
  return found ?? MEASUREMENT_GUIDE_ENTRIES[0];
}

export function mmToDisplayValue(
  valueMm: number,
  unit: LengthUnit,
  supportsCm: boolean
): number {
  if (!supportsCm || unit === 'mm') return Number(valueMm.toFixed(2));
  return Number((valueMm / 10).toFixed(2));
}

export function displayValueToMm(
  displayVal: number,
  unit: LengthUnit,
  supportsCm: boolean
): number {
  if (!supportsCm || unit === 'mm') return displayVal;
  return Number((displayVal * 10).toFixed(2));
}

export interface FieldValidationResult {
  key: keyof PatientMeasurements;
  status: 'valid' | 'warning' | 'invalid';
  errorMessage: string | null;
  warningMessage: string | null;
}

export function validateMeasurementRaw(
  entry: MeasurementGuideEntry,
  rawText: string,
  unit: LengthUnit,
  thresholds: RangeThresholds,
  allMeasurements: PatientMeasurements
): FieldValidationResult {
  const trimmed = rawText.trim();
  if (trimmed === '') {
    return {
      key: entry.key,
      status: 'invalid',
      errorMessage: `${entry.title} is required.`,
      warningMessage: null,
    };
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return {
      key: entry.key,
      status: 'invalid',
      errorMessage: 'Enter a valid numeric value.',
      warningMessage: null,
    };
  }

  const valueInBaseUnit = displayValueToMm(parsed, unit, entry.supportsCm);

  if (entry.key !== 'tAngle' && valueInBaseUnit <= 0) {
    return {
      key: entry.key,
      status: 'invalid',
      errorMessage: `${entry.title} must be greater than 0.`,
      warningMessage: null,
    };
  }

  if (entry.key === 'tAngle' && (valueInBaseUnit < -89 || valueInBaseUnit > 89)) {
    return {
      key: entry.key,
      status: 'invalid',
      errorMessage: 't - Angle must be between -89° and 89°.',
      warningMessage: null,
    };
  }

  // Geometric relationship checks
  if (
    entry.key === 'm2m5Distance' &&
    valueInBaseUnit <= Math.abs(allMeasurements.eM2Distance - allMeasurements.eMVDistance) + 1
  ) {
    return {
      key: entry.key,
      status: 'invalid',
      errorMessage:
        'M II - M V distance must exceed |e - M II − e - M V| to form a valid palm span.',
      warningMessage: null,
    };
  }

  // Configurable sanity range warnings (not clinical normal ranges)
  const thr = thresholds[entry.key];
  let warningMessage: string | null = null;
  if (valueInBaseUnit < thr.min || valueInBaseUnit > thr.max) {
    warningMessage = `Outside configured threshold (${thr.min}–${thr.max} ${entry.unit}).`;
  } else if (
    (entry.key === 'forearmCircumference' || entry.key === 'wristCircumference') &&
    allMeasurements.forearmCircumference < allMeasurements.wristCircumference
  ) {
    warningMessage = 'Forearm circumference (h) is smaller than wrist circumference (e).';
  }

  return {
    key: entry.key,
    status: warningMessage ? 'warning' : 'valid',
    errorMessage: null,
    warningMessage,
  };
}
