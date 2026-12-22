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

  assert.equal(photoEntries.length, 1);
  assert.deepEqual(photoEntries.map((e) => e.key), ['orthosisThickness']);

  const noVisualEntries = MEASUREMENT_GUIDE_ENTRIES.filter(
    (e) => e.visualMedia.kind === 'none'
  );
  assert.deepEqual(noVisualEntries.map((e) => e.key), [
    'wristCircumference',
    'forearmCircumference',
    'forearmLength',
    'eM2Distance',
    'eMVDistance',
    'm2m5Distance',
  ]);
  for (const entry of noVisualEntries) {
    assert.equal(entry.visualMedia.photoPath, undefined);
    assert.equal(entry.visualMedia.photoAnnotation, undefined);
    assert.equal(entry.visualMedia.sourceUrl, undefined);
    assert.equal(entry.visualMedia.author, undefined);
    assert.equal(entry.visualMedia.caption, '');
    assert.equal(entry.visualMedia.sourceName, '');
    assert.equal(entry.visualMedia.license, '');
  }
  assert.deepEqual(
    technicalEntries.map((e) => e.key),
    ['iOffset', 'tMajorAxis', 'tMinorAxis', 'tAngle']
  );

  const pathsByMeasurement = new Map<string, string[]>();
  const checkPoint = (point: { x: number; y: number }, entryKey: string) => {
    assert.ok(point.x >= 0 && point.x <= 100, entryKey + ': annotation x must be 0–100%');
    assert.ok(point.y >= 0 && point.y <= 100, entryKey + ': annotation y must be 0–100%');
  };

  for (const entry of photoEntries) {
    const vm = entry.visualMedia;
    assert.ok(vm.photoPath, 'Missing photoPath for ' + entry.key);
    const usedBy = pathsByMeasurement.get(vm.photoPath) ?? [];
    usedBy.push(entry.key);
    pathsByMeasurement.set(vm.photoPath, usedBy);

    if (vm.photoPath.startsWith('/measurements/')) {
      const diskPath = path.join(process.cwd(), 'public', vm.photoPath.startsWith('/') ? vm.photoPath.slice(1) : vm.photoPath);
      assert.ok(fs.existsSync(diskPath), 'Missing image asset: ' + diskPath);
      assert.ok(fs.statSync(diskPath).size > 10_000, 'Empty or corrupt image: ' + diskPath);
    } else {
      const remoteUrl = new URL(vm.photoPath);
      assert.equal(remoteUrl.protocol, 'https:');
      assert.ok(remoteUrl.hostname.length > 0);
    }

    if (entry.kind === 'patient-measurement') {
      assert.ok(vm.photoAnnotation, entry.key + ': patient photo needs a measurement annotation');
    }

    if (vm.photoAnnotation?.type === 'circumference') {
      checkPoint(vm.photoAnnotation.center, entry.key);
      checkPoint(vm.photoAnnotation.labelAt, entry.key);
      checkPoint(vm.photoAnnotation.leaderFrom, entry.key);
      assert.ok(vm.photoAnnotation.radiusX > 0 && vm.photoAnnotation.radiusY > 0);
    } else if (vm.photoAnnotation?.type === 'distance') {
      checkPoint(vm.photoAnnotation.from, entry.key);
      checkPoint(vm.photoAnnotation.to, entry.key);
      checkPoint(vm.photoAnnotation.labelAt, entry.key);
      if (vm.photoAnnotation.referenceLine) {
        checkPoint(vm.photoAnnotation.referenceLine.from, entry.key);
        checkPoint(vm.photoAnnotation.referenceLine.to, entry.key);
      }
    }

    assert.ok(vm.sourceName.length > 0);
    assert.ok(vm.sourceUrl && vm.sourceUrl.startsWith('https://'));
    assert.ok(vm.author && vm.author.length > 0);
    assert.ok(vm.license.length > 0);
    assert.ok(vm.caption.length > 10);
  }

  // Composite clinical photographs may be reused when each measurement uses
  // a distinct panel and its own precise overlay.
  const allowedSharedPhotoPairs = [
    ['eM2Distance', 'eMVDistance'],
    ['forearmCircumference', 'forearmLength'],
  ];
  for (const [photoPath, keys] of pathsByMeasurement) {
    if (keys.length > 1) {
      assert.ok(
        allowedSharedPhotoPairs.some(
          (allowed) =>
            allowed.length === keys.length &&
            allowed.every((key) => keys.includes(key))
        ),
        'Unexpectedly reused measurement photo: ' + photoPath
      );
    }
  }

  assert.notDeepEqual(
    getGuideEntry('eM2Distance').visualMedia.photoAnnotation,
    getGuideEntry('eMVDistance').visualMedia.photoAnnotation
  );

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
