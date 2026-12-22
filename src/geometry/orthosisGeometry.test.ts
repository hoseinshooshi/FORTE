import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DESIGN_STATE,
  DEFAULT_MEASUREMENTS,
  MEASUREMENT_FIELDS,
  type OrthosisDesignState,
} from '../types/orthosis';
import {
  computeCompareVariants,
  computeOrthosis,
} from './orthosisGeometry';
import {
  pointInPolygon,
  polygonsOverlapOrTooClose,
  polygonStrictlyInsideWithMargin,
} from './polygon2d';

function cloneDefaultState(): OrthosisDesignState {
  return {
    ...DEFAULT_DESIGN_STATE,
    measurements: { ...DEFAULT_DESIGN_STATE.measurements },
    ventilation: {
      forearm: { ...DEFAULT_DESIGN_STATE.ventilation.forearm },
      wrist: { ...DEFAULT_DESIGN_STATE.ventilation.wrist },
      palm: { ...DEFAULT_DESIGN_STATE.ventilation.palm },
    },
    straps: {
      ...DEFAULT_DESIGN_STATE.straps,
      manualOffsetsMm: [...DEFAULT_DESIGN_STATE.straps.manualOffsetsMm],
    },
    thickness: { ...DEFAULT_DESIGN_STATE.thickness },
  };
}

test('all 11 FoRTE reference measurement defaults are present', () => {
  assert.equal(MEASUREMENT_FIELDS.length, 11);
  assert.equal(DEFAULT_MEASUREMENTS.wristCircumference, 196);
  assert.equal(DEFAULT_MEASUREMENTS.orthosisThickness, 3);
  assert.equal(DEFAULT_MEASUREMENTS.tMajorAxis, 40);
  assert.equal(DEFAULT_MEASUREMENTS.tMinorAxis, 25);
  assert.equal(DEFAULT_MEASUREMENTS.tAngle, 10);
  assert.equal(DEFAULT_MEASUREMENTS.forearmCircumference, 240);
  assert.equal(DEFAULT_MEASUREMENTS.iOffset, 20);
  assert.equal(DEFAULT_MEASUREMENTS.forearmLength, 270);
  assert.equal(DEFAULT_MEASUREMENTS.eMVDistance, 84);
  assert.equal(DEFAULT_MEASUREMENTS.m2m5Distance, 65);
  assert.equal(DEFAULT_MEASUREMENTS.eM2Distance, 100);
});

test('ventilation generates holes in forearm, wrist, and palm without boundary/slot/t-ellipse collisions', () => {
  const state = cloneDefaultState();
  const result = computeOrthosis(state);

  assert.ok(result.regions.forearm.holes.length > 0, 'forearm must have ventilation holes');
  assert.ok(result.regions.palm.holes.length > 0, 'palm must have ventilation holes');
  assert.ok(result.regions.wrist.holes.length > 0, 'wrist must have ventilation holes when enabled');

  const allHoles = [
    ...result.regions.forearm.holes,
    ...result.regions.wrist.holes,
    ...result.regions.palm.holes,
  ];

  for (const h of allHoles) {
    assert.ok(
      polygonStrictlyInsideWithMargin(h.polygon, result.outline, 2.5),
      `hole ${h.id} must stay strictly inside shell boundary`
    );
    assert.equal(
      polygonsOverlapOrTooClose(h.polygon, result.tEllipse.polygon, 2.5),
      false,
      `hole ${h.id} must not intersect t-ellipse`
    );
    for (const slot of result.strapSlots) {
      assert.equal(
        polygonsOverlapOrTooClose(h.polygon, slot.polygon, 3.0),
        false,
        `hole ${h.id} must not intersect strap slot ${slot.strapIndex}`
      );
    }
  }
});

test('regional ventilation parameters are independent between palm and forearm', () => {
  const baseState = cloneDefaultState();
  const baseRes = computeOrthosis(baseState);

  const palmChanged = cloneDefaultState();
  palmChanged.ventilation.palm.majorAxis = 15;
  palmChanged.ventilation.palm.minorAxis = 13;
  palmChanged.ventilation.palm.pattern = 'ellipse';
  const palmRes = computeOrthosis(palmChanged);

  assert.equal(
    palmRes.regions.forearm.holes.length,
    baseRes.regions.forearm.holes.length,
    'changing palm pattern size must not change forearm hole count'
  );
  assert.deepEqual(
    palmRes.regions.forearm.holes.map((h) => [h.cx, h.cy]),
    baseRes.regions.forearm.holes.map((h) => [h.cx, h.cy]),
    'changing palm pattern size must not move forearm holes'
  );

  const forearmChanged = cloneDefaultState();
  forearmChanged.ventilation.forearm.spacingX = 8;
  forearmChanged.ventilation.forearm.spacingY = 8;
  const forearmRes = computeOrthosis(forearmChanged);

  assert.equal(
    forearmRes.regions.palm.holes.length,
    baseRes.regions.palm.holes.length,
    'changing forearm spacing must not change palm hole count'
  );
  assert.deepEqual(
    forearmRes.regions.palm.holes.map((h) => [h.cx, h.cy]),
    baseRes.regions.palm.holes.map((h) => [h.cx, h.cy]),
    'changing forearm spacing must not move palm holes'
  );
});

test('anatomical measurements drive geometry, t-ellipse, regional volume, and material mass', () => {
  const baseState = cloneDefaultState();
  const base = computeOrthosis(baseState);

  // Wrist circumference
  const widerWrist = cloneDefaultState();
  widerWrist.measurements.wristCircumference = 230;
  const widerWristRes = computeOrthosis(widerWrist);
  assert.ok(widerWristRes.regions.wrist.grossArea > base.regions.wrist.grossArea);

  // Forearm circumference
  const widerForearm = cloneDefaultState();
  widerForearm.measurements.forearmCircumference = 290;
  const widerForearmRes = computeOrthosis(widerForearm);
  assert.ok(widerForearmRes.regions.forearm.grossArea > base.regions.forearm.grossArea);
  assert.ok(widerForearmRes.bounds.width > base.bounds.width);

  // AB forearm length + 2/3 AB landmark
  const longerAB = cloneDefaultState();
  longerAB.measurements.forearmLength = 320;
  const longerABRes = computeOrthosis(longerAB);
  assert.ok(longerABRes.bounds.length > base.bounds.length);
  assert.equal(longerABRes.landmarks.twoThirdsABDistanceFromWrist, (2 / 3) * 320);

  // M II - M V distance & e - M II distance
  const widerHand = cloneDefaultState();
  widerHand.measurements.m2m5Distance = 78;
  widerHand.measurements.eM2Distance = 118;
  const widerHandRes = computeOrthosis(widerHand);
  assert.ok(widerHandRes.regions.palm.grossArea > base.regions.palm.grossArea);
  assert.ok(
    Math.abs(
      Math.hypot(
        widerHandRes.landmarks.m5.x - widerHandRes.landmarks.m2.x,
        widerHandRes.landmarks.m5.y - widerHandRes.landmarks.m2.y
      ) - 78
    ) < 0.05
  );

  // t-ellipse dimensions & rotation
  const biggerT = cloneDefaultState();
  biggerT.measurements.tMajorAxis = 48;
  biggerT.measurements.tMinorAxis = 30;
  biggerT.measurements.tAngle = 25;
  const biggerTRes = computeOrthosis(biggerT);
  assert.ok(biggerTRes.tEllipse.area > base.tEllipse.area);
  assert.equal(biggerTRes.tEllipse.angleDeg, 25);
  assert.notDeepEqual(biggerTRes.tEllipse.polygon, base.tEllipse.polygon);

  // Regional thickness changes V_total = V_forearm + V_wrist + V_palm
  const thicker = cloneDefaultState();
  thicker.thickness = { forearm: 4.2, wrist: 3.5, palm: 2.4 };
  const thickerRes = computeOrthosis(thicker);
  const sumRegions =
    thickerRes.regions.forearm.volume +
    thickerRes.regions.wrist.volume +
    thickerRes.regions.palm.volume;
  assert.ok(Math.abs(sumRegions - thickerRes.totals.shellVolume) < 1e-6);
  assert.notEqual(thickerRes.totals.shellVolume, base.totals.shellVolume);

  // Material TPU vs PLA changes theoretical mass
  const plaState = cloneDefaultState();
  plaState.material = 'PLA';
  const plaRes = computeOrthosis(plaState);
  assert.ok(plaRes.totals.massGrams > base.totals.massGrams);
});

test('left/right hand switching mirrors outline, landmarks, t-ellipse, holes, and straps', () => {
  const rightState = cloneDefaultState();
  rightState.side = 'right';
  const right = computeOrthosis(rightState);

  const leftState = cloneDefaultState();
  leftState.side = 'left';
  const left = computeOrthosis(leftState);

  assert.ok(Math.abs(left.landmarks.m2.x + right.landmarks.m2.x) < 1e-6);
  assert.ok(Math.abs(left.landmarks.m5.x + right.landmarks.m5.x) < 1e-6);
  assert.ok(Math.abs(left.tEllipse.cx + right.tEllipse.cx) < 1e-6);
  assert.equal(left.tEllipse.angleDeg, -right.tEllipse.angleDeg);
  assert.equal(left.totals.holeCount, right.totals.holeCount);
  assert.equal(left.strapSlots.length, right.strapSlots.length);

  for (const s of left.strapSlots) {
    assert.ok(pointInPolygon({ x: s.cx, y: s.cy }, left.outline));
  }
});

test('compare variants derive from current patient measurements', () => {
  const base = computeCompareVariants(cloneDefaultState());
  assert.equal(base.length, 9);

  const larger = cloneDefaultState();
  larger.measurements.forearmCircumference = 300;
  larger.measurements.forearmLength = 320;
  const largerVars = computeCompareVariants(larger);

  assert.ok(largerVars[4].volumeCm3 > base[4].volumeCm3);
});
