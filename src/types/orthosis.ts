export type HandSide = 'left' | 'right';
export type RegionKey = 'forearm' | 'wrist' | 'palm';
export type VentilationPatternType = 'ellipse' | 'hexagon';
export type MaterialType = 'TPU' | 'PLA';
export type AppView =
  | 'measure'
  | 'vent'
  | 'strap'
  | 'thick'
  | 'analysis'
  | 'compare'
  | 'export';

export type StageMode = 'split' | '2d' | '3d';

/**
 * Exact 11 patient & orthosis parameters from the FoRTE reference interface.
 * All lengths are in millimetres (mm); angles are in degrees.
 */
export interface PatientMeasurements {
  wristCircumference: number; // e - Wrist circumference (mm), default 196
  orthosisThickness: number; // Orthosis thickness (mm), default 3
  tMajorAxis: number; // t - Major axis (mm), default 40
  tMinorAxis: number; // t - Minor axis (mm), default 25
  tAngle: number; // t - Angle (degrees), default 10
  forearmCircumference: number; // h - Forearm circumference (mm), default 240
  iOffset: number; // i (mm), default 20
  forearmLength: number; // AB - Forearm length (mm), default 270
  eMVDistance: number; // e - M V distance (mm), default 84
  m2m5Distance: number; // M II - M V distance (mm), default 65
  eM2Distance: number; // e - M II distance (mm), default 100
}

export interface RegionVentilationConfig {
  enabled: boolean;
  pattern: VentilationPatternType;
  majorAxis: number; // mm
  minorAxis: number; // mm
  spacingX: number; // horizontal spacing between openings (mm)
  spacingY: number; // vertical spacing between openings (mm)
  angle: number; // rotation angle (degrees)
  edgeMargin: number; // minimum clearance from orthosis boundary (mm)
  density: number; // pattern density multiplier (0.6 - 1.6)
  boundaryOffsetStart: number; // longitudinal inset from region start (mm)
  boundaryOffsetEnd: number; // longitudinal inset from region end (mm)
}

export type VentilationByRegion = Record<RegionKey, RegionVentilationConfig>;

export interface StrapConfig {
  count: number; // 1..4
  slotWidth: number; // mm (default 4)
  slotLength: number; // mm (default 20)
  autoPosition: boolean;
  manualOffsetsMm: number[]; // per-strap longitudinal offset from auto anchor (mm)
}

export type RegionalThickness = Record<RegionKey, number>;

export interface OrthosisDesignState {
  side: HandSide;
  measurements: PatientMeasurements;
  ventilation: VentilationByRegion;
  straps: StrapConfig;
  thickness: RegionalThickness;
  material: MaterialType;
  plaInsertAtWrist: boolean;
  plaInsertThickness: number; // mm
}

export interface Point2D {
  x: number;
  y: number;
}

export interface VentilationHole {
  id: string;
  region: RegionKey;
  pattern: VentilationPatternType;
  cx: number;
  cy: number;
  majorAxis: number;
  minorAxis: number;
  angleDeg: number;
  polygon: Point2D[];
  area: number;
}

export interface StrapSlot {
  strapIndex: number;
  side: 'radial' | 'ulnar';
  region: RegionKey;
  cx: number;
  cy: number;
  width: number;
  length: number;
  polygon: Point2D[];
  area: number;
  valid: boolean;
}

export interface TEllipseFeature {
  cx: number;
  cy: number;
  majorAxis: number;
  minorAxis: number;
  angleDeg: number;
  polygon: Point2D[];
  area: number;
  insideShell: boolean;
}

export interface RegionVentilationStats {
  region: RegionKey;
  enabled: boolean;
  pattern: VentilationPatternType;
  holeCount: number;
  totalOpenArea: number; // mm^2 (union of valid holes in region)
  openAreaRatio: number; // % of region gross area
  majorAxis: number;
  minorAxis: number;
  angleDeg: number;
  averageSpacing: number; // mean nearest-neighbor center distance in mm
}

export interface RegionGeometryResult {
  region: RegionKey;
  label: string;
  yStart: number;
  yEnd: number;
  thickness: number;
  polygon: Point2D[];
  grossArea: number; // mm^2
  openArea: number; // mm^2 (ventilation union inside region)
  slotArea: number; // mm^2 (strap slots inside region)
  tEllipseArea: number; // mm^2 (t-ellipse intersection inside region)
  netArea: number; // mm^2
  volume: number; // mm^3
  holes: VentilationHole[];
  ventStats: RegionVentilationStats;
}

export interface AnatomicalLandmarks {
  yWrist: number; // e reference line Y
  yForearmEnd: number; // yWrist + AB
  yTwoThirdsAB: number; // yWrist + (2/3) * AB
  wristCoreLeftX: number;
  wristCoreRightX: number;
  forearmCoreLeftX: number;
  forearmCoreRightX: number;
  m2: Point2D;
  m5: Point2D;
  wristToPalmTopY: number;
  wristToForearmStartY: number;
  twoThirdsABDistanceFromWrist: number;
}

export interface ComputedOrthosis {
  side: HandSide;
  outline: Point2D[];
  innerCoreLeft: Point2D[];
  innerCoreRight: Point2D[];
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    width: number;
    length: number;
  };
  landmarks: AnatomicalLandmarks;
  tEllipse: TEllipseFeature;
  strapSlots: StrapSlot[];
  strapAnchorsY: number[];
  regions: Record<RegionKey, RegionGeometryResult>;
  totals: {
    grossArea: number; // mm^2
    netFlatArea: number; // mm^2
    surfaceArea: number; // mm^2 (top + bottom + edges)
    volume: number; // mm^3 (shell regions + optional PLA wrist insert)
    shellVolume: number; // mm^3 (regions only)
    plaInsertVolume: number; // mm^3
    massGrams: number; // g
    holeCount: number;
    totalOpenArea: number; // mm^2 (union across all regions)
    overallOpenAreaRatio: number; // %
    strapSlotCount: number;
  };
  warnings: string[];
}

export interface CompareVariant {
  thickness: number;
  majorAxis: number;
  volumeCm3: number;
  openAreaRatio: number;
  holeCount: number;
  massGrams: number;
}

export const MATERIAL_DENSITY_G_PER_CM3: Record<MaterialType, number> = {
  TPU: 1.20, // varioShore TPU approximate density
  PLA: 1.24, // standard PLA density
};

export const DEFAULT_MEASUREMENTS: PatientMeasurements = {
  wristCircumference: 196,
  orthosisThickness: 3,
  tMajorAxis: 40,
  tMinorAxis: 25,
  tAngle: 10,
  forearmCircumference: 240,
  iOffset: 20,
  forearmLength: 270,
  eMVDistance: 84,
  m2m5Distance: 65,
  eM2Distance: 100,
};

export const DEFAULT_VENTILATION: VentilationByRegion = {
  forearm: {
    enabled: true,
    pattern: 'ellipse',
    majorAxis: 16,
    minorAxis: 12,
    spacingX: 4,
    spacingY: 4,
    angle: 0,
    edgeMargin: 5,
    density: 1.0,
    boundaryOffsetStart: 4,
    boundaryOffsetEnd: 6,
  },
  wrist: {
    enabled: true,
    pattern: 'ellipse',
    majorAxis: 10,
    minorAxis: 7,
    spacingX: 4,
    spacingY: 4,
    angle: 0,
    edgeMargin: 5,
    density: 1.0,
    boundaryOffsetStart: 4,
    boundaryOffsetEnd: 4,
  },
  palm: {
    enabled: true,
    pattern: 'hexagon',
    majorAxis: 12,
    minorAxis: 10,
    spacingX: 3.5,
    spacingY: 3.5,
    angle: 0,
    edgeMargin: 5,
    density: 1.0,
    boundaryOffsetStart: 4,
    boundaryOffsetEnd: 4,
  },
};

export const DEFAULT_STRAPS: StrapConfig = {
  count: 3,
  slotWidth: 4,
  slotLength: 20,
  autoPosition: true,
  manualOffsetsMm: [0, 0, 0, 0],
};

export const DEFAULT_DESIGN_STATE: OrthosisDesignState = {
  side: 'right',
  measurements: { ...DEFAULT_MEASUREMENTS },
  ventilation: {
    forearm: { ...DEFAULT_VENTILATION.forearm },
    wrist: { ...DEFAULT_VENTILATION.wrist },
    palm: { ...DEFAULT_VENTILATION.palm },
  },
  straps: {
    ...DEFAULT_STRAPS,
    manualOffsetsMm: [...DEFAULT_STRAPS.manualOffsetsMm],
  },
  thickness: {
    forearm: 3,
    wrist: 3,
    palm: 3,
  },
  material: 'TPU',
  plaInsertAtWrist: false,
  plaInsertThickness: 1.2,
};

export const MEASUREMENT_FIELDS: Array<{
  key: keyof PatientMeasurements;
  label: string;
  unit: string;
  min: number;
  max: number;
  step?: number;
}> = [
  { key: 'wristCircumference', label: 'e - Wrist circumference', unit: 'mm', min: 110, max: 320, step: 1 },
  { key: 'orthosisThickness', label: 'Orthosis thickness', unit: 'mm', min: 1.5, max: 6, step: 0.1 },
  { key: 'tMajorAxis', label: 't - Major axis', unit: 'mm', min: 10, max: 80, step: 1 },
  { key: 'tMinorAxis', label: 't - Minor axis', unit: 'mm', min: 8, max: 60, step: 1 },
  { key: 'tAngle', label: 't - Angle', unit: 'degrees', min: -45, max: 45, step: 1 },
  { key: 'forearmCircumference', label: 'h - Forearm circumference', unit: 'mm', min: 130, max: 400, step: 1 },
  { key: 'iOffset', label: 'i', unit: 'mm', min: 5, max: 45, step: 1 },
  { key: 'forearmLength', label: 'AB - Forearm length', unit: 'mm', min: 140, max: 380, step: 1 },
  { key: 'eMVDistance', label: 'e - M V distance', unit: 'mm', min: 35, max: 160, step: 1 },
  { key: 'm2m5Distance', label: 'M II - M V distance', unit: 'mm', min: 35, max: 120, step: 1 },
  { key: 'eM2Distance', label: 'e - M II distance', unit: 'mm', min: 45, max: 180, step: 1 },
];
