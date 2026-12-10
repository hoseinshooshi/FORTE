import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_MEASUREMENTS } from '../types/orthosis';
import {
  DEFAULT_RANGE_THRESHOLDS,
  displayValueToMm,
  getGuideEntry,
  MEASUREMENT_GUIDE_ENTRIES,
  mmToDisplayValue,
  validateMeasurementRaw,
} from './measurementGuide';

test('measurement guide classifies all 11 fields into the 3 required sections', () => {
  assert.equal(MEASUREMENT_GUIDE_ENTRIES.length, 11);

  const circumferences = MEASUREMENT_GUIDE_ENTRIES.filter(
    (e) => e.section === 'circumference'
  ).map((e) => e.key);
  assert.deepEqual(circumferences, ['wristCircumference', 'forearmCircumference']);

  const distances = MEASUREMENT_GUIDE_ENTRIES.filter(
    (e) => e.section === 'distance'
  ).map((e) => e.key);
  assert.deepEqual(distances, [
    'forearmLength',
    'eM2Distance',
    'eMVDistance',
    'm2m5Distance',
    'iOffset',
  ]);

  const orthosisParams = MEASUREMENT_GUIDE_ENTRIES.filter(
    (e) => e.section === 'orthosis'
  ).map((e) => e.key);
  assert.deepEqual(orthosisParams, [
    'orthosisThickness',
    'tMajorAxis',
    'tMinorAxis',
    'tAngle',
  ]);

  // Ensure patient measurements are separated from orthosis design parameters
  for (const e of MEASUREMENT_GUIDE_ENTRIES) {
    if (e.section === 'orthosis') {
      assert.equal(e.kind, 'design-parameter');
    } else {
      assert.equal(e.kind, 'patient-measurement');
    }
    assert.ok(e.steps.length >= 3);
    assert.ok(e.commonMistakes.length >= 2);
    assert.ok(e.instrument.length > 0);
  }
});

test('visual guide assigns unique verified photos and FoRTE technical diagrams without duplicates', () => {
  const photoEntries = MEASUREMENT_GUIDE_ENTRIES.filter(
    (e) => e.visualMedia.kind === 'annotated-photo'
  );
  const technicalEntries = MEASUREMENT_GUIDE_ENTRIES.filter(
    (e) => e.visualMedia.kind === 'forte-technical'
  );

  assert.equal(photoEntries.length, 7);
  assert.deepEqual(
    technicalEntries.map((e) => e.key),
    ['iOffset', 'tMajorAxis', 'tMinorAxis', 'tAngle']
  );

  const seenPaths = new Set<string>();
  for (const entry of photoEntries) {
    const vm = entry.visualMedia;
    assert.ok(vm.photoPath, `Missing photoPath for ${entry.key}`);
    assert.ok(!seenPaths.has(vm.photoPath), `Duplicate photoPath: ${vm.photoPath}`);
    seenPaths.add(vm.photoPath);

    if (vm.photoPath.startsWith('/measurements/')) {
      const diskPath = path.join(process.cwd(), 'public', vm.photoPath.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Missing image asset: ${diskPath}`);
      assert.ok(fs.statSync(diskPath).size > 10_000, `Empty or corrupt image: ${diskPath}`);
    } else {
      const remoteUrl = new URL(vm.photoPath);
      assert.equal(remoteUrl.protocol, 'https:');
      assert.ok(remoteUrl.hostname.length > 0);
    }

    assert.ok(vm.sourceName.length > 0);
    assert.ok(vm.sourceUrl && vm.sourceUrl.startsWith('https://'));
    assert.ok(vm.author && vm.author.length > 0);
    assert.ok(vm.license.length > 0);
    assert.ok(vm.caption.length > 10);
  }

  for (const entry of technicalEntries) {
    assert.ok(entry.visualMedia.caption.length > 10);
    assert.ok(entry.visualMedia.sourceName.length > 0);
    assert.ok(entry.visualMedia.license.length > 0);
  }
});

test('mm and cm conversion converts accurately while leaving degree fields unchanged', () => {
  assert.equal(mmToDisplayValue(196, 'cm', true), 19.6);
  assert.equal(displayValueToMm(19.6, 'cm', true), 196);
  assert.equal(mmToDisplayValue(270, 'mm', true), 270);
  assert.equal(mmToDisplayValue(10, 'cm', false), 10);
  assert.equal(displayValueToMm(10, 'cm', false), 10);
});

test('validation handles required, numeric, geometric, and configurable range warnings', () => {
  const wristEntry = getGuideEntry('wristCircumference');

  const emptyRes = validateMeasurementRaw(
    wristEntry,
    '',
    'mm',
    DEFAULT_RANGE_THRESHOLDS,
    DEFAULT_MEASUREMENTS
  );
  assert.equal(emptyRes.status, 'invalid');

  const nanRes = validateMeasurementRaw(
    wristEntry,
    'abc',
    'mm',
    DEFAULT_RANGE_THRESHOLDS,
    DEFAULT_MEASUREMENTS
  );
  assert.equal(nanRes.status, 'invalid');

  const validRes = validateMeasurementRaw(
    wristEntry,
    '19.6',
    'cm',
    DEFAULT_RANGE_THRESHOLDS,
    DEFAULT_MEASUREMENTS
  );
  assert.equal(validRes.status, 'valid');

  const warnRes = validateMeasurementRaw(
    wristEntry,
    '300',
    'mm',
    DEFAULT_RANGE_THRESHOLDS,
    DEFAULT_MEASUREMENTS
  );
  assert.equal(warnRes.status, 'warning');
  assert.ok(warnRes.warningMessage?.includes('Outside configured threshold'));

  // Configurable threshold removes warning when expanded
  const customThresholds = {
    ...DEFAULT_RANGE_THRESHOLDS,
    wristCircumference: { min: 100, max: 320 },
  };
  const customRes = validateMeasurementRaw(
    wristEntry,
    '300',
    'mm',
    customThresholds,
    DEFAULT_MEASUREMENTS
  );
  assert.equal(customRes.status, 'valid');

  // M II - M V geometric triangle rule
  const m2m5Entry = getGuideEntry('m2m5Distance');
  const badSpan = validateMeasurementRaw(
    m2m5Entry,
    '12',
    'mm',
    DEFAULT_RANGE_THRESHOLDS,
    DEFAULT_MEASUREMENTS
  );
  assert.equal(badSpan.status, 'invalid');
});
