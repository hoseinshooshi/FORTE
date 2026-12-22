import { useMemo, useState } from 'react';
import type {
  ComputedOrthosis,
  HandSide,
  PatientMeasurements,
} from '../types/orthosis';
import {
  DEFAULT_RANGE_THRESHOLDS,
  displayValueToMm,
  MEASUREMENT_GUIDE_ENTRIES,
  mmToDisplayValue,
  SECTION_LABELS,
  validateMeasurementRaw,
  type LengthUnit,
  type MeasurementSection,
  type RangeThresholds,
} from '../data/measurementGuide';
import { MeasurementVisualGuide } from './MeasurementVisualGuide';

type GuideTab = 'all' | 'review';

interface Props {
  side: HandSide;
  measurements: PatientMeasurements;
  computed: ComputedOrthosis;
  activeKey: keyof PatientMeasurements;
  onSelectKey: (key: keyof PatientMeasurements) => void;
  onChangeSide: (side: HandSide) => void;
  onUpdateMeasurement: (key: keyof PatientMeasurements, valueMm: number) => void;
}

export function MeasurementGuidePanel({
  side,
  measurements,
  computed,
  activeKey,
  onSelectKey,
  onChangeSide,
  onUpdateMeasurement,
}: Props) {
  const [tab, setTab] = useState<GuideTab>('all');
  const [unit, setUnit] = useState<LengthUnit>('mm');
  const [thresholds, setThresholds] = useState<RangeThresholds>(() => ({
    ...DEFAULT_RANGE_THRESHOLDS,
  }));
  const [showThresholdConfig, setShowThresholdConfig] = useState(false);

  // Track raw text per field so invalid/empty input is caught and displayed explicitly
  const [rawOverrides, setRawOverrides] = useState<
    Partial<Record<keyof PatientMeasurements, string>>
  >({});

  const getDisplayString = (key: keyof PatientMeasurements): string => {
    if (rawOverrides[key] !== undefined) return rawOverrides[key]!;
    const entry = MEASUREMENT_GUIDE_ENTRIES.find((e) => e.key === key)!;
    return String(mmToDisplayValue(measurements[key], unit, entry.supportsCm));
  };

  const handleUnitChange = (nextUnit: LengthUnit) => {
    setUnit(nextUnit);
    // Clear transient raw overrides on unit switch so displayed values reflect converted numbers cleanly
    setRawOverrides({});
  };

  const validations = useMemo(() => {
    const map = {} as Record<
      keyof PatientMeasurements,
      ReturnType<typeof validateMeasurementRaw>
    >;
    for (const entry of MEASUREMENT_GUIDE_ENTRIES) {
      const raw =
        rawOverrides[entry.key] !== undefined
          ? rawOverrides[entry.key]!
          : String(mmToDisplayValue(measurements[entry.key], unit, entry.supportsCm));
      map[entry.key] = validateMeasurementRaw(
        entry,
        raw,
        unit,
        thresholds,
        measurements
      );
    }
    return map;
  }, [measurements, rawOverrides, thresholds, unit]);

  const handleRawInput = (key: keyof PatientMeasurements, nextRaw: string) => {
    const entry = MEASUREMENT_GUIDE_ENTRIES.find((e) => e.key === key)!;
    setRawOverrides((prev) => ({ ...prev, [key]: nextRaw }));

    const result = validateMeasurementRaw(
      entry,
      nextRaw,
      unit,
      thresholds,
      measurements
    );
    if (result.status !== 'invalid') {
      const parsed = Number(nextRaw.trim());
      const mmVal = displayValueToMm(parsed, unit, entry.supportsCm);
      onUpdateMeasurement(key, mmVal);
    }
  };

  const activeEntry =
    MEASUREMENT_GUIDE_ENTRIES.find((entry) => entry.key === activeKey) ??
    MEASUREMENT_GUIDE_ENTRIES[0];

  const completedCount = MEASUREMENT_GUIDE_ENTRIES.filter(
    (e) => validations[e.key].status !== 'invalid'
  ).length;
  const warningCount = MEASUREMENT_GUIDE_ENTRIES.filter(
    (e) => validations[e.key].status === 'warning'
  ).length;

  const sections: MeasurementSection[] = ['circumference', 'distance', 'orthosis'];

  return (
    <aside className="meas-aside">
      <div className="meas-header-row">
        <div>
          <h2>Measurement Guide</h2>
          <p className="sub">
            {completedCount}/11 valid
            {warningCount > 0 ? ` · ${warningCount} threshold notice` : ''}
          </p>
        </div>
        <div className="unit-toggle" role="group" aria-label="Display unit">
          {(['mm', 'cm'] as const).map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={unit === u}
              onClick={() => handleUnitChange(u)}
            >
              {u}
            </button>
          ))}
        </div>
      </div>

      {/* Hand side selector */}
      <div className="seg" role="group" aria-label="Hand side">
        {(['left', 'right'] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={side === s}
            onClick={() => onChangeSide(s)}
          >
            {s === 'left' ? 'Left hand' : 'Right hand'}
          </button>
        ))}
      </div>

      {/* Direct measurement entry and summary tabs */}
      <div className="guide-tabs" role="tablist" aria-label="Measurement view">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'all'}
          onClick={() => setTab('all')}
        >
          Measurements
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'review'}
          onClick={() => setTab('review')}
        >
          Review All
        </button>
      </div>

      {computed.warnings.map((w, i) => (
        <div key={i} className="warn">
          {w}
        </div>
      ))}

      {tab === 'all' && (
        <div className="all-fields-body">
          <div className="card guide-card" data-testid="selected-measurement-guide">
            <div className="guide-card-top">
              <span
                className={`kind-badge ${activeEntry.kind === 'design-parameter' ? 'param' : 'body'}`}
              >
                {activeEntry.kind === 'design-parameter'
                  ? 'Orthosis Design Parameter'
                  : 'Patient Body Measurement'}
              </span>
              <span className="unit-pill">
                {activeEntry.supportsCm ? unit : activeEntry.unit}
              </span>
            </div>
            <h3>{activeEntry.title}</h3>
            {(activeEntry.key === 'iOffset' || activeEntry.section === 'orthosis') && (
              <MeasurementVisualGuide
                entry={activeEntry}
                measurements={measurements}
                computed={computed}
                unit={unit}
              />
            )}
            <div className="guide-meta-block">
              <div><strong>Instrument:</strong> {activeEntry.instrument}</div>
            </div>
            <div className="guide-steps">
              <strong>How to {activeEntry.kind === 'design-parameter' ? 'configure' : 'measure'}:</strong>
              <ol>
                {activeEntry.steps.map((step, index) => (
                  <li key={index}>{step}</li>
                ))}
              </ol>
            </div>
            <div className="guide-mistakes">
              <strong>Common mistakes:</strong>
              <ul>
                {activeEntry.commonMistakes.map((mistake, index) => (
                  <li key={index}>{mistake}</li>
                ))}
              </ul>
            </div>
            {activeEntry.key === 'forearmLength' && (
              <div className="derived-inline">
                Derived <strong>2/3 AB</strong> station:{' '}
                <b>{computed.landmarks.twoThirdsABDistanceFromWrist.toFixed(1)} mm</b>
                {' '}(calculated automatically)
              </div>
            )}
          </div>
          {sections.map((sec) => {
            const entries = MEASUREMENT_GUIDE_ENTRIES.filter((e) => e.section === sec);
            return (
              <div key={sec} className="section-group">
                <h3 className="sec-heading">{SECTION_LABELS[sec]}</h3>
                <div className="meas-grid">
                  {entries.map((entry) => {
                    const val = validations[entry.key];
                    const dispUnit = entry.supportsCm ? unit : entry.unit;
                    return (
                      <label
                        key={entry.key}
                        className={entry.key === activeKey ? 'focused-field' : ''}
                      >
                        <span className="field-lbl-row">
                          <span>
                            {entry.title} ({dispUnit})
                          </span>
                          <span className={`dot-status ${val.status}`} />
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={entry.title}
                          value={getDisplayString(entry.key)}
                          onFocus={() => onSelectKey(entry.key)}
                          onChange={(e) => handleRawInput(entry.key, e.target.value)}
                        />
                        {val.errorMessage && (
                          <span className="field-err-sm">{val.errorMessage}</span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'review' && (
        <div className="review-body" data-testid="review-all-panel">
          {sections.map((sec) => {
            const entries = MEASUREMENT_GUIDE_ENTRIES.filter((e) => e.section === sec);
            return (
              <div key={sec} className="card">
                <h3>{SECTION_LABELS[sec]}</h3>
                <dl className="review-dl">
                  {entries.map((entry) => {
                    const val = validations[entry.key];
                    const mmVal = measurements[entry.key];
                    return (
                      <div key={entry.key} className="review-row">
                        <dt>
                          <span className={`dot-status ${val.status}`} /> {entry.title}
                        </dt>
                        <dd className="review-val-col">
                          <span>
                            {entry.supportsCm
                              ? `${mmVal} mm (${(mmVal / 10).toFixed(1)} cm)`
                              : `${mmVal}°`}
                          </span>
                          <button
                            type="button"
                            className="edit-link"
                            aria-label={`Edit ${entry.title}`}
                            onClick={() => {
                              onSelectKey(entry.key);
                              setTab('all');
                            }}
                          >
                            Edit
                          </button>
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            );
          })}
        </div>
      )}

      {/* Derived landmarks & configurable sanity warning bounds */}
      <div className="derived-box">
        <strong>Derived Geometric Landmarks</strong>
        <dl>
          <div>
            <dt>2/3 AB station (from AB)</dt>
            <dd>{computed.landmarks.twoThirdsABDistanceFromWrist.toFixed(1)} mm</dd>
          </div>
          <div>
            <dt>Overall envelope</dt>
            <dd>
              {computed.bounds.width.toFixed(1)} × {computed.bounds.length.toFixed(1)} mm
            </dd>
          </div>
        </dl>

        <button
          type="button"
          className="link-toggle"
          onClick={() => setShowThresholdConfig((v) => !v)}
        >
          {showThresholdConfig
            ? '▾ Hide range warning thresholds'
            : '▸ Configure range warning thresholds'}
        </button>

        {showThresholdConfig && (
          <div className="threshold-editor">
            <p className="sub">
              Configurable sanity thresholds only (not clinical normal ranges).
            </p>
            {MEASUREMENT_GUIDE_ENTRIES.map((entry) => (
              <div key={entry.key} className="thr-row">
                <span>{entry.symbol}</span>
                <input
                  type="number"
                  aria-label={`${entry.title} min threshold`}
                  value={thresholds[entry.key].min}
                  onChange={(e) =>
                    setThresholds((prev) => ({
                      ...prev,
                      [entry.key]: {
                        ...prev[entry.key],
                        min: Number(e.target.value),
                      },
                    }))
                  }
                />
                <span>to</span>
                <input
                  type="number"
                  aria-label={`${entry.title} max threshold`}
                  value={thresholds[entry.key].max}
                  onChange={(e) =>
                    setThresholds((prev) => ({
                      ...prev,
                      [entry.key]: {
                        ...prev[entry.key],
                        max: Number(e.target.value),
                      },
                    }))
                  }
                />
                <span>{entry.unit}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
