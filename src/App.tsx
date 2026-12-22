import { useMemo, useState } from 'react';
import {
  DEFAULT_DESIGN_STATE,
  type AppView,
  type MaterialType,
  type OrthosisDesignState,
  type PatientMeasurements,
  type RegionKey,
  type RegionVentilationConfig,
  type StageMode,
  type VentilationPatternType,
} from './types/orthosis';
import { computeCompareVariants, computeOrthosis } from './geometry/orthosisGeometry';
import {
  downloadDesignJson,
  downloadOrthosisStl,
  downloadPatternSvg,
} from './geometry/exportOrthosis';
import { TechnicalPattern2D } from './components/TechnicalPattern2D';
import { Orthosis3DView } from './components/Orthosis3DView';
import { CompareView } from './components/CompareView';
import { MeasurementGuidePanel } from './components/MeasurementGuidePanel';
import { ProjectInfoModal } from './components/ProjectInfoModal';

/* Design notes
   Preserves FoRTE drafting-table aesthetic:
   paper #F2F4F1, mat #E3E9E5, ink #1B2B29, TPU green #2E9A67, PLA violet #6A4FB8.
   Palatino/Georgia headings, clean sans-serif controls, square corners, mm grid. */

const CSS = `
.fp{--paper:#F2F4F1;--mat:#E3E9E5;--ink:#1B2B29;--soft:#5C6F6B;--line:#C5D0CB;--tpu:#2E9A67;--pla:#6A4FB8;--warn:#A8480F;
font:14px/1.45 "Avenir Next","Segoe UI",system-ui,sans-serif;color:var(--ink);background:var(--paper);min-height:100vh;display:grid;grid-template-rows:auto 1fr}
.fp *{box-sizing:border-box}
.fp h1,.fp h2,.fp h3{font-family:"Palatino Linotype",Palatino,Georgia,serif;font-weight:600;margin:0}
.fp header{display:flex;align-items:baseline;justify-content:space-between;gap:16px;padding:12px 24px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.fp header .brand{display:flex;align-items:baseline;gap:14px}
.fp .header-actions{display:flex;align-items:center;justify-content:flex-end;gap:10px;flex-wrap:wrap}
.fp .project-info-trigger{display:inline-flex;align-items:center;justify-content:center;min-height:34px;padding:6px 12px;border:1px solid var(--ink);background:#fff;color:var(--ink);font:inherit;font-size:12px;font-weight:650;cursor:pointer;white-space:nowrap}
.fp .project-info-trigger:hover{background:var(--ink);color:var(--paper)}
.fp .project-info-trigger-mobile{display:none}
.fp header h1{font-size:22px;white-space:nowrap}.fp header span{color:var(--soft)}
.fp .stage-switch{display:flex;border:1px solid var(--ink)}
.fp .stage-switch button{padding:4px 11px;border:0;background:none;font:inherit;font-size:12px;cursor:pointer;color:var(--ink)}
.fp .stage-switch button[aria-pressed=true]{background:var(--ink);color:var(--paper)}
.fp .main{display:grid;grid-template-columns:185px minmax(0,1fr) 355px;min-height:0}
.fp nav{border-right:1px solid var(--line);padding:16px 0}
.fp nav button{display:block;width:100%;text-align:left;padding:10px 22px;background:none;border:0;border-left:3px solid transparent;font:inherit;color:var(--soft);cursor:pointer}
.fp nav button[aria-current=true]{color:var(--ink);font-weight:600;border-left-color:var(--tpu);background:var(--mat)}
.fp button:focus-visible,.fp input:focus-visible,.fp select:focus-visible{outline:2px solid var(--pla);outline-offset:2px}
.fp .stage{background:var(--mat);padding:14px;display:grid;gap:12px;overflow:auto;min-height:540px}
.fp .stage.split{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.fp .stage.single{grid-template-columns:minmax(0,1fr)}
.fp .stage-pane{position:relative;display:grid;place-items:center;min-height:460px;background:var(--mat);border:1px solid var(--line);overflow:hidden}
.fp .stage-pane.hidden{display:none}
.fp .stage svg{max-height:calc(100vh - 135px);width:100%;height:100%}
.fp .cad-3d-wrap{position:relative;width:100%;height:100%;min-height:460px}
.fp .cad-3d-canvas{width:100%;height:100%;min-height:460px}
.fp .cad-3d-badge{position:absolute;top:10px;left:10px;padding:4px 9px;background:rgba(242,244,241,0.92);border:1px solid var(--line);font-size:12px;font-weight:600;color:var(--ink);pointer-events:none}
.fp .cad-3d-dock-wrap{position:absolute;bottom:10px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:4px;max-width:94%}
.fp .cad-dock-toggle{padding:2px 10px;border:1px solid var(--line);background:rgba(242,244,241,0.92);font-size:11px;color:var(--soft);cursor:pointer}
.fp .cad-3d-dock{display:flex;flex-wrap:wrap;gap:8px;padding:6px 10px;background:rgba(242,244,241,0.94);border:1px solid var(--ink)}
.fp .cad-dock-group{display:flex;border:1px solid var(--line)}
.fp .cad-dock-group button{padding:3px 9px;border:0;background:none;font-size:12px;cursor:pointer;color:var(--ink)}
.fp .cad-dock-group button[aria-pressed=true]{background:var(--ink);color:var(--paper)}
.fp aside{border-left:1px solid var(--line);padding:18px 20px;overflow:auto;max-height:calc(100vh - 58px)}
.fp aside h2{font-size:18px;margin-bottom:4px}.fp aside p.sub{color:var(--soft);margin:0 0 14px;font-size:13px}
.fp label{display:block;margin-bottom:11px;font-size:13px}
.fp .row{display:flex;justify-content:space-between;align-items:center;font-weight:500;gap:8px}
.fp .row b{font-variant-numeric:tabular-nums}
.fp input[type=range]{width:100%;accent-color:var(--tpu);margin-top:3px}
.fp input[type=number],.fp select{width:100%;padding:6px 8px;border:1px solid var(--line);background:#fff;font:inherit;border-radius:2px;margin-top:3px}
.fp .meas-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 10px}
.fp .meas-grid label{margin-bottom:4px}
.fp .seg{display:flex;border:1px solid var(--ink);width:max-content;margin-bottom:14px}
.fp .seg button{padding:5px 12px;border:0;background:none;font:inherit;font-size:13px;cursor:pointer;color:var(--ink)}
.fp .seg button[aria-pressed=true]{background:var(--ink);color:var(--paper)}
.fp .warn{border-left:3px solid var(--warn);padding:6px 10px;background:#fff;color:var(--warn);margin-bottom:12px;font-size:13px}
.fp dl{margin:0}.fp dl div{display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line);gap:10px}
.fp dt{color:var(--soft)}.fp dd{margin:0;font-variant-numeric:tabular-nums;font-weight:600;text-align:right}
.fp .wide{grid-column:2/4;padding:24px 32px;overflow:auto}
.fp table{border-collapse:collapse;width:100%;max-width:760px;font-variant-numeric:tabular-nums}
.fp th,.fp td{text-align:left;padding:7px 10px;border-bottom:1px solid var(--line)}
.fp tr.cur td{background:#fff;font-weight:600}
.fp .sheet{background:#fff;border:1px solid var(--line);padding:28px 32px;max-width:600px}
.fp .sheet h2{font-size:22px;margin-bottom:12px}
.fp .btn{padding:8px 14px;margin:0 8px 8px 0;border:1px solid var(--ink);background:none;font:inherit;cursor:pointer;color:var(--ink)}
.fp .btn.primary{background:var(--ink);color:var(--paper)}
.fp .files{display:flex;flex-wrap:wrap;margin-top:16px}
.fp .card{border:1px solid var(--line);background:#fff;padding:10px 12px;margin-bottom:12px}
.fp .card h3{font-size:14px;margin-bottom:6px}
.fp .derived-box{background:#fff;border:1px solid var(--line);padding:10px 12px;margin-top:12px;font-size:12.5px}
.fp .check-row{display:flex;justify-content:space-between;align-items:center;padding:6px 0;margin-bottom:8px;font-weight:500}
.fp .diagram-2d-shell{position:relative;width:100%;height:100%;display:grid;grid-template-rows:auto minmax(0,1fr)}
.fp .diagram-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:7px 10px;background:rgba(242,244,241,0.95);border-bottom:1px solid var(--line);font-size:12px}
.fp .diagram-zoom-group{display:flex;border:1px solid var(--ink);flex-shrink:0}
.fp .diagram-zoom-group button{padding:2px 8px;border:0;background:none;font:inherit;font-size:11.5px;cursor:pointer;color:var(--ink)}
.fp .diagram-zoom-group button[aria-pressed=true]{background:var(--ink);color:var(--paper)}
.fp .diagram-hint{color:var(--ink);line-height:1.35;flex:1;min-width:160px}
.fp .diagram-hint strong{color:var(--tpu)}
.fp .meas-aside{width:100%}
.fp .meas-header-row{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px}
.fp .unit-toggle{display:flex;border:1px solid var(--ink);flex-shrink:0}
.fp .unit-toggle button{padding:3px 9px;border:0;background:none;font:inherit;font-size:12px;cursor:pointer;color:var(--ink)}
.fp .unit-toggle button[aria-pressed=true]{background:var(--ink);color:var(--paper)}
.fp .guide-tabs{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid var(--ink);margin-bottom:12px}
.fp .guide-tabs button{padding:6px 4px;border:0;background:none;font:inherit;font-size:12.5px;cursor:pointer;color:var(--ink);border-right:1px solid var(--line)}
.fp .guide-tabs button:last-child{border-right:0}
.fp .guide-tabs button[aria-selected=true]{background:var(--ink);color:var(--paper);font-weight:600}
.fp .guide-card-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px}
.fp .kind-badge{font-size:11px;font-weight:600;padding:2px 6px;border:1px solid var(--line)}
.fp .kind-badge.body{color:var(--tpu);border-color:var(--tpu);background:#F4FBF7}
.fp .kind-badge.param{color:var(--pla);border-color:var(--pla);background:#F7F5FC}
.fp .unit-pill{font-size:11px;color:var(--soft);font-weight:600}
.fp .guide-card h3{font-size:16px;margin-bottom:8px}
.fp .guide-input-label{margin-bottom:8px}
.fp .guide-input-label input{width:100%;padding:7px 9px;border:1px solid var(--ink);background:#fff;font:inherit;font-size:15px;font-weight:600;margin-top:3px}
.fp .conv-note{font-size:12px;color:var(--soft);margin-bottom:8px}
.fp .field-err{border-left:3px solid #B91C1C;background:#FEF2F2;color:#991B1B;padding:5px 8px;font-size:12.5px;margin-bottom:8px}
.fp .field-err-sm{display:block;color:#B91C1C;font-size:11px;margin-top:2px}
.fp .derived-inline{background:#F4FBF7;border-left:3px solid var(--tpu);padding:5px 8px;font-size:12.5px;margin-bottom:8px}
.fp .guide-meta-block{font-size:12.5px;padding:6px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin-bottom:8px}
.fp .guide-steps,.fp .guide-mistakes{font-size:12.5px;margin-bottom:8px}
.fp .guide-steps ol,.fp .guide-mistakes ul{margin:4px 0 0;padding-left:18px}
.fp .guide-steps li,.fp .guide-mistakes li{margin-bottom:3px}
.fp .section-group{margin-bottom:14px}
.fp .sec-heading{font-size:13px;color:var(--ink);border-bottom:1px solid var(--line);padding-bottom:3px;margin-bottom:8px}
.fp .field-lbl-row{display:flex;justify-content:space-between;align-items:center;gap:4px}
.fp .focused-field input{border-color:var(--tpu);box-shadow:0 0 0 1px var(--tpu)}
.fp .all-fields-body input{width:100%;padding:5px 7px;border:1px solid var(--line);background:#fff;font:inherit;margin-top:3px}
.fp .dot-status{display:inline-block;width:7px;height:7px;border-radius:50%;flex-shrink:0}
.fp .dot-status.valid{background:var(--tpu)}
.fp .dot-status.warning{background:var(--warn)}
.fp .dot-status.invalid{background:#B91C1C}
.fp .review-dl div{padding:6px 0}
.fp .review-row dt{display:flex;align-items:center;gap:6px;font-size:12.5px}
.fp .review-val-col{display:flex;align-items:center;gap:8px;font-size:12.5px;white-space:nowrap}
.fp .edit-link,.fp .link-toggle{background:none;border:0;padding:0;font:inherit;font-size:12px;color:var(--pla);text-decoration:underline;cursor:pointer;margin-top:6px}
.fp .edit-link{margin-top:0;font-weight:600}
.fp .threshold-editor{margin-top:8px;padding-top:8px;border-top:1px solid var(--line)}
.fp .thr-row{display:grid;grid-template-columns:56px 1fr auto 1fr auto;gap:4px;align-items:center;font-size:11.5px;margin-bottom:4px}
.fp .thr-row input{padding:3px 4px;margin-top:0;font-size:11.5px}
.fp .mvg-wrap{margin:0 0 12px}
.fp .mvg-frame{border:1px solid var(--line);background:#FBFCFB;overflow:hidden}
.fp .mvg-canvas-btn{position:relative;display:block;width:100%;padding:0;border:0;background:none;cursor:zoom-in;text-align:left}
.fp .mvg-svg{display:block;width:100%;height:auto;max-height:235px;background:#FBFCFB}
.fp .mvg-zoom-chip{position:absolute;right:8px;bottom:8px;display:inline-flex;align-items:center;gap:4px;padding:3px 7px;background:rgba(27,43,41,0.88);color:#fff;font-size:11px;font-weight:600;border:1px solid rgba(255,255,255,0.22);pointer-events:none}
.fp .mvg-canvas-btn:hover .mvg-zoom-chip{background:var(--tpu)}
.fp .mvg-caption{margin:6px 0 3px;font-size:12px;line-height:1.4;color:var(--ink)}
.fp .mvg-credit{font-size:11px;line-height:1.35;color:var(--soft)}
.fp .mvg-credit a{color:var(--pla);text-decoration:underline}
.fp .mvg-modal-backdrop{position:fixed;inset:0;z-index:200;background:rgba(27,43,41,0.72);display:grid;place-items:center;padding:20px}
.fp .mvg-modal-box{width:min(860px,100%);max-height:92vh;background:var(--paper);border:1px solid var(--ink);display:grid;grid-template-rows:auto minmax(0,1fr) auto;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,0.35)}
.fp .mvg-modal-header{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:12px 16px;border-bottom:1px solid var(--line);background:#fff}
.fp .mvg-modal-header h3{font-size:18px;margin-bottom:2px}
.fp .mvg-modal-sub{font-size:12.5px;color:var(--soft)}
.fp .mvg-modal-sub strong{color:var(--ink)}
.fp .mvg-modal-close{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border:1px solid var(--line);background:#fff;color:var(--ink);cursor:pointer;flex-shrink:0}
.fp .mvg-modal-close:hover{border-color:var(--ink);background:var(--mat)}
.fp .mvg-modal-stage{padding:12px;background:var(--mat);display:grid;place-items:center;overflow:auto}
.fp .mvg-modal-stage .mvg-svg{max-height:calc(92vh - 175px);width:100%;max-width:780px;height:auto;border:1px solid var(--line);background:#fff}
.fp .mvg-modal-footer{padding:10px 16px;border-top:1px solid var(--line);background:#fff}
.fp .mvg-modal-cap{margin:0 0 3px;font-size:13px;color:var(--ink)}
@media(max-width:1100px){
  .fp .main{grid-template-columns:170px minmax(0,1fr) 340px}
  .fp .stage.split{grid-template-columns:1fr}
}
@media(max-width:640px){
  .fp header{align-items:center;padding:10px 12px;gap:8px}
  .fp header .brand{gap:8px;align-items:baseline}
  .fp header h1{font-size:20px}
  .fp header .brand span{font-size:10px}
  .fp .header-actions{gap:6px}
  .fp .project-info-trigger{width:34px;min-width:34px;height:34px;padding:0;font-size:20px;line-height:1}
  .fp .project-info-trigger-desktop{display:none}
  .fp .project-info-trigger-mobile{display:inline}
  .fp .stage-switch button{padding:4px 7px;font-size:11px}
}
@media(max-width:900px){
  .fp .main{grid-template-columns:1fr}
  .fp nav{display:flex;overflow:auto;border:0;border-bottom:1px solid var(--line);padding:0}
  .fp nav button{width:auto;white-space:nowrap;border-left:0;border-bottom:3px solid transparent}
  .fp nav button[aria-current=true]{border-bottom-color:var(--tpu)}
  .fp aside{border:0;border-top:1px solid var(--line);max-height:none}
  .fp .wide{grid-column:1}
  .fp .stage.split{grid-template-columns:1fr}
}
@media(prefers-reduced-motion:no-preference){.fp .stage svg .hole{transition:opacity .2s}}
`;

const NAV: Array<[AppView, string]> = [
  ['measure', 'Measurements'],
  ['vent', 'Ventilation'],
  ['strap', 'Straps'],
  ['thick', 'Thickness'],
  ['analysis', 'Analysis'],
  ['compare', 'Compare'],
  ['export', 'Export'],
];

const REGION_META: Array<{ key: RegionKey; label: string }> = [
  { key: 'forearm', label: 'Forearm' },
  { key: 'wrist', label: 'Wrist' },
  { key: 'palm', label: 'Palm / Hand' },
];

const Slider = ({
  label,
  unit,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) => (
  <label>
    <span className="row">
      <span>{label}</span>
      <b>
        {value} {unit}
      </b>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(+e.target.value)}
    />
  </label>
);

export default function App() {
  const [view, setView] = useState<AppView>('measure');
  const [stageMode, setStageMode] = useState<StageMode>('split');
  const [projectInfoOpen, setProjectInfoOpen] = useState(false);
  const [activeVentRegion, setActiveVentRegion] = useState<RegionKey>('forearm');
  const [activeMeasurementKey, setActiveMeasurementKey] =
    useState<keyof PatientMeasurements>('wristCircumference');
  const [state, setState] = useState<OrthosisDesignState>(() => ({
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
  }));

  const computed = useMemo(() => computeOrthosis(state), [state]);
  const compareVariants = useMemo(() => computeCompareVariants(state), [state]);

  const updateMeasurement = (key: keyof PatientMeasurements, val: number) => {
    const safeVal = Number.isFinite(val) ? val : 0;
    setState((prev) => {
      const nextMeas = { ...prev.measurements, [key]: safeVal };
      // Changing Orthosis thickness updates the shell thickness across regions
      const nextThickness =
        key === 'orthosisThickness'
          ? {
              forearm: Math.max(1.5, Math.min(6, safeVal)),
              wrist: Math.max(1.5, Math.min(6, safeVal)),
              palm: Math.max(1.5, Math.min(6, safeVal)),
            }
          : prev.thickness;
      return {
        ...prev,
        measurements: nextMeas,
        thickness: nextThickness,
      };
    });
  };

  const updateVent = <K extends keyof RegionVentilationConfig>(
    region: RegionKey,
    field: K,
    val: RegionVentilationConfig[K]
  ) => {
    setState((prev) => ({
      ...prev,
      ventilation: {
        ...prev.ventilation,
        [region]: {
          ...prev.ventilation[region],
          [field]: val,
        },
      },
    }));
  };

  const updateRegionThickness = (region: RegionKey, val: number) => {
    setState((prev) => ({
      ...prev,
      thickness: {
        ...prev.thickness,
        [region]: val,
      },
    }));
  };

  const setMaterial = (material: MaterialType) => {
    setState((prev) => ({ ...prev, material }));
  };

  const showStage = view !== 'compare' && view !== 'export';
  const activeVentCfg = state.ventilation[activeVentRegion];
  const activeVentStats = computed.regions[activeVentRegion].ventStats;

  return (
    <div
      className="fp"
      data-side={state.side}
      data-holes={computed.totals.holeCount}
      data-volume={Math.round(computed.totals.volume)}
    >
      <style>{CSS}</style>
      <header>
        <div className="brand">
          <h1>FoRTE</h1>
          <span>
            Hand Orthosis CAD · {state.side} hand · {state.material}
          </span>
        </div>
        <div className="header-actions">
          {showStage && (
            <div className="stage-switch" role="group" aria-label="Viewport layout">
              {(
                [
                  ['split', '2D + 3D'],
                  ['2d', '2D Blueprint'],
                  ['3d', '3D Model'],
                ] as Array<[StageMode, string]>
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={stageMode === k}
                  onClick={() => setStageMode(k)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="project-info-trigger"
            onClick={() => setProjectInfoOpen(true)}
            aria-label="اطلاعات پروژه"
            title="اطلاعات پروژه"
          >
            <span className="project-info-trigger-desktop">پروژه حسین شوشی استاد احمدیان</span>
            <span className="project-info-trigger-mobile">!</span>
          </button>
        </div>
      </header>

      <div className="main">
        <nav aria-label="Design steps">
          {NAV.map(([k, n]) => (
            <button
              key={k}
              type="button"
              aria-current={view === k}
              onClick={() => setView(k)}
            >
              {n}
            </button>
          ))}
        </nav>

        {/* Keep Three.js 3D viewport mounted across all stage views so WebGL context never tears down */}
        {showStage && (
          <div className={`stage ${stageMode === 'split' ? 'split' : 'single'}`}>
            <div className={`stage-pane ${stageMode === '3d' ? 'hidden' : ''}`}>
              <TechnicalPattern2D
                state={state}
                computed={computed}
                view={view}
                activeMeasurementKey={view === 'measure' ? activeMeasurementKey : null}
              />
            </div>
            <div className={`stage-pane ${stageMode === '2d' ? 'hidden' : ''}`}>
              <Orthosis3DView state={state} computed={computed} />
            </div>
          </div>
        )}

        {view === 'measure' && (
          <MeasurementGuidePanel
            side={state.side}
            measurements={state.measurements}
            computed={computed}
            activeKey={activeMeasurementKey}
            onSelectKey={setActiveMeasurementKey}
            onChangeSide={(side) => setState((prev) => ({ ...prev, side }))}
            onUpdateMeasurement={updateMeasurement}
          />
        )}

        {view === 'vent' && (
          <aside>
            <h2>Ventilation</h2>
            <p className="sub">
              Independent pattern configuration for Forearm, Wrist, and Palm.
            </p>

            <div className="seg" role="group" aria-label="Ventilation region">
              {REGION_META.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={activeVentRegion === key}
                  onClick={() => setActiveVentRegion(key)}
                >
                  {label.split(' ')[0]}
                </button>
              ))}
            </div>

            <div className="card">
              <div className="check-row">
                <span>
                  Enable {REGION_META.find((r) => r.key === activeVentRegion)?.label}
                </span>
                <input
                  type="checkbox"
                  aria-label={`Enable ${activeVentRegion} ventilation`}
                  checked={activeVentCfg.enabled}
                  onChange={(e) =>
                    updateVent(activeVentRegion, 'enabled', e.target.checked)
                  }
                />
              </div>

              <label>
                <span>Pattern shape</span>
                <select
                  aria-label="Pattern shape"
                  value={activeVentCfg.pattern}
                  onChange={(e) =>
                    updateVent(
                      activeVentRegion,
                      'pattern',
                      e.target.value as VentilationPatternType
                    )
                  }
                >
                  <option value="ellipse">Ellipse</option>
                  <option value="hexagon">Hexagon</option>
                </select>
              </label>

              <Slider
                label="Major axis"
                unit="mm"
                value={activeVentCfg.majorAxis}
                min={5}
                max={32}
                step={0.5}
                onChange={(v) => updateVent(activeVentRegion, 'majorAxis', v)}
              />
              <Slider
                label="Minor axis"
                unit="mm"
                value={activeVentCfg.minorAxis}
                min={4}
                max={24}
                step={0.5}
                onChange={(v) => updateVent(activeVentRegion, 'minorAxis', v)}
              />
              <Slider
                label="Horizontal spacing"
                unit="mm"
                value={activeVentCfg.spacingX}
                min={1.5}
                max={14}
                step={0.5}
                onChange={(v) => updateVent(activeVentRegion, 'spacingX', v)}
              />
              <Slider
                label="Vertical spacing"
                unit="mm"
                value={activeVentCfg.spacingY}
                min={1.5}
                max={14}
                step={0.5}
                onChange={(v) => updateVent(activeVentRegion, 'spacingY', v)}
              />
              <Slider
                label="Rotation angle"
                unit="°"
                value={activeVentCfg.angle}
                min={-45}
                max={45}
                step={1}
                onChange={(v) => updateVent(activeVentRegion, 'angle', v)}
              />
              <Slider
                label="Edge margin"
                unit="mm"
                value={activeVentCfg.edgeMargin}
                min={2}
                max={12}
                step={0.5}
                onChange={(v) => updateVent(activeVentRegion, 'edgeMargin', v)}
              />
              <Slider
                label="Pattern density"
                unit="×"
                value={activeVentCfg.density}
                min={0.6}
                max={1.6}
                step={0.05}
                onChange={(v) => updateVent(activeVentRegion, 'density', v)}
              />
              <Slider
                label="Region start inset"
                unit="mm"
                value={activeVentCfg.boundaryOffsetStart}
                min={0}
                max={30}
                step={1}
                onChange={(v) => updateVent(activeVentRegion, 'boundaryOffsetStart', v)}
              />
              <Slider
                label="Region end inset"
                unit="mm"
                value={activeVentCfg.boundaryOffsetEnd}
                min={0}
                max={30}
                step={1}
                onChange={(v) => updateVent(activeVentRegion, 'boundaryOffsetEnd', v)}
              />
            </div>

            <div className="card">
              <h3>{REGION_META.find((r) => r.key === activeVentRegion)?.label} stats</h3>
              <dl>
                <div>
                  <dt>Holes</dt>
                  <dd data-testid={`vent-count-${activeVentRegion}`}>
                    {activeVentStats.holeCount}
                  </dd>
                </div>
                <div>
                  <dt>Open area</dt>
                  <dd>{activeVentStats.totalOpenArea.toFixed(0)} mm²</dd>
                </div>
                <div>
                  <dt>Open-area ratio</dt>
                  <dd>{activeVentStats.openAreaRatio.toFixed(1)}%</dd>
                </div>
                <div>
                  <dt>Pattern size</dt>
                  <dd>
                    {activeVentStats.majorAxis} × {activeVentStats.minorAxis} mm (
                    {activeVentStats.angleDeg}°)
                  </dd>
                </div>
                <div>
                  <dt>Avg center spacing</dt>
                  <dd>{activeVentStats.averageSpacing.toFixed(1)} mm</dd>
                </div>
              </dl>
            </div>

            <dl>
              <div>
                <dt>All regions holes</dt>
                <dd data-testid="vent-total-count">{computed.totals.holeCount}</dd>
              </div>
              <div>
                <dt>Overall open-area ratio</dt>
                <dd>{computed.totals.overallOpenAreaRatio.toFixed(1)}%</dd>
              </div>
            </dl>
          </aside>
        )}

        {view === 'strap' && (
          <aside>
            <h2>Straps</h2>
            <p className="sub">
              Symmetrical strap slots anchored to anatomical zones, avoiding t-ellipse and
              ventilation openings.
            </p>
            <div className="seg" role="group" aria-label="Number of straps">
              {[1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={state.straps.count === n}
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      straps: { ...prev.straps, count: n },
                    }))
                  }
                >
                  {n}
                </button>
              ))}
            </div>

            <div className="check-row">
              <span>Auto-position from anatomy</span>
              <input
                type="checkbox"
                checked={state.straps.autoPosition}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    straps: { ...prev.straps, autoPosition: e.target.checked },
                  }))
                }
              />
            </div>

            {!state.straps.autoPosition &&
              Array.from({ length: state.straps.count }, (_, idx) => (
                <Slider
                  key={idx}
                  label={`Strap ${idx + 1} offset`}
                  unit="mm"
                  value={state.straps.manualOffsetsMm[idx] ?? 0}
                  min={-35}
                  max={35}
                  step={1}
                  onChange={(v) =>
                    setState((prev) => {
                      const nextOffsets = [...prev.straps.manualOffsetsMm];
                      nextOffsets[idx] = v;
                      return {
                        ...prev,
                        straps: { ...prev.straps, manualOffsetsMm: nextOffsets },
                      };
                    })
                  }
                />
              ))}

            <dl>
              <div>
                <dt>Total slots</dt>
                <dd>{computed.totals.strapSlotCount}</dd>
              </div>
              <div>
                <dt>Slot size</dt>
                <dd>
                  {state.straps.slotWidth} × {state.straps.slotLength} mm
                </dd>
              </div>
              {computed.strapAnchorsY.map((y, i) => (
                <div key={i}>
                  <dt>Strap {i + 1} station</dt>
                  <dd>
                    {Math.round(y - computed.bounds.minY)} mm from distal tip
                  </dd>
                </div>
              ))}
            </dl>
          </aside>
        )}

        {view === 'thick' && (
          <aside>
            <h2>Thickness & Material</h2>
            <p className="sub">
              Independent shell thickness per anatomical region (updates 3D mesh and mass).
            </p>

            <div className="seg" role="group" aria-label="Primary shell material">
              {(['TPU', 'PLA'] as MaterialType[]).map((mat) => (
                <button
                  key={mat}
                  type="button"
                  aria-pressed={state.material === mat}
                  onClick={() => setMaterial(mat)}
                >
                  {mat}
                </button>
              ))}
            </div>

            {REGION_META.map(({ key, label }) => (
              <Slider
                key={key}
                label={label}
                unit="mm"
                value={state.thickness[key]}
                min={1.5}
                max={6.0}
                step={0.1}
                onChange={(v) => updateRegionThickness(key, v)}
              />
            ))}

            <div className="check-row">
              <span>PLA wrist reinforcement layer</span>
              <input
                type="checkbox"
                checked={state.plaInsertAtWrist}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    plaInsertAtWrist: e.target.checked,
                  }))
                }
              />
            </div>

            {state.plaInsertAtWrist && (
              <Slider
                label="PLA insert thickness"
                unit="mm"
                value={state.plaInsertThickness}
                min={0.5}
                max={3.0}
                step={0.1}
                onChange={(v) =>
                  setState((prev) => ({ ...prev, plaInsertThickness: v }))
                }
              />
            )}

            <dl>
              <div>
                <dt>Total volume</dt>
                <dd>{Math.round(computed.totals.volume).toLocaleString()} mm³</dd>
              </div>
              <div>
                <dt>Est. mass ({state.material})</dt>
                <dd>{computed.totals.massGrams.toFixed(1)} g</dd>
              </div>
            </dl>
          </aside>
        )}

        {view === 'analysis' && (
          <aside>
            <h2>Geometric Analysis</h2>
            <p className="sub">
              Derived directly from current parametric geometry. Theoretical mass uses
              nominal filament density (TPU 1.20 / PLA 1.24 g/cm³).
            </p>
            <dl>
              <div>
                <dt>Overall dimensions</dt>
                <dd data-testid="analysis-dimensions">
                  {Math.round(computed.bounds.width)} × {Math.round(computed.bounds.length)} mm
                </dd>
              </div>
              <div>
                <dt>Total volume</dt>
                <dd>{Math.round(computed.totals.volume).toLocaleString()} mm³</dd>
              </div>
              <div>
                <dt>Surface area (approx.)</dt>
                <dd>{Math.round(computed.totals.surfaceArea).toLocaleString()} mm²</dd>
              </div>
              <div>
                <dt>Theoretical mass ({state.material})</dt>
                <dd data-testid="analysis-mass">{computed.totals.massGrams.toFixed(1)} g</dd>
              </div>
              <div>
                <dt>Forearm gross / net area</dt>
                <dd>
                  {Math.round(computed.regions.forearm.grossArea)} /{' '}
                  {Math.round(computed.regions.forearm.netArea)} mm²
                </dd>
              </div>
              <div>
                <dt>Wrist gross / net area</dt>
                <dd>
                  {Math.round(computed.regions.wrist.grossArea)} /{' '}
                  {Math.round(computed.regions.wrist.netArea)} mm²
                </dd>
              </div>
              <div>
                <dt>Palm gross / net area</dt>
                <dd>
                  {Math.round(computed.regions.palm.grossArea)} /{' '}
                  {Math.round(computed.regions.palm.netArea)} mm²
                </dd>
              </div>
              <div>
                <dt>Holes (F / W / P)</dt>
                <dd>
                  {computed.regions.forearm.holes.length} /{' '}
                  {computed.regions.wrist.holes.length} /{' '}
                  {computed.regions.palm.holes.length} ({computed.totals.holeCount} total)
                </dd>
              </div>
              <div>
                <dt>Open-area ratio (F / W / P)</dt>
                <dd>
                  {computed.regions.forearm.ventStats.openAreaRatio.toFixed(1)}% /{' '}
                  {computed.regions.wrist.ventStats.openAreaRatio.toFixed(1)}% /{' '}
                  {computed.regions.palm.ventStats.openAreaRatio.toFixed(1)}%
                </dd>
              </div>
              <div>
                <dt>Overall open-area ratio</dt>
                <dd>{computed.totals.overallOpenAreaRatio.toFixed(1)}%</dd>
              </div>
              <div>
                <dt>Strap slots</dt>
                <dd>{computed.totals.strapSlotCount}</dd>
              </div>
              <div>
                <dt>Regional thickness</dt>
                <dd>
                  {state.thickness.forearm} / {state.thickness.wrist} /{' '}
                  {state.thickness.palm} mm
                </dd>
              </div>
            </dl>
          </aside>
        )}

        {view === 'compare' && (
          <CompareView
            variants={compareVariants}
            current={computed}
            currentMaterial={state.material}
          />
        )}

        {view === 'export' && (
          <div className="wide">
            <div className="sheet">
              <h2>Orthosis design report</h2>
              <dl>
                <div>
                  <dt>Hand side & material</dt>
                  <dd>
                    {state.side === 'left' ? 'Left' : 'Right'} · {state.material}
                    {state.plaInsertAtWrist ? ' + PLA wrist insert' : ''}
                  </dd>
                </div>
                <div>
                  <dt>e - Wrist / h - Forearm / AB</dt>
                  <dd>
                    {state.measurements.wristCircumference} /{' '}
                    {state.measurements.forearmCircumference} /{' '}
                    {state.measurements.forearmLength} mm
                  </dd>
                </div>
                <div>
                  <dt>Landmarks (e-M II / e-M V / M II-M V / i)</dt>
                  <dd>
                    {state.measurements.eM2Distance} / {state.measurements.eMVDistance} /{' '}
                    {state.measurements.m2m5Distance} / {state.measurements.iOffset} mm
                  </dd>
                </div>
                <div>
                  <dt>t-Ellipse (major × minor @ angle)</dt>
                  <dd>
                    {state.measurements.tMajorAxis} × {state.measurements.tMinorAxis} mm @{' '}
                    {state.measurements.tAngle}°
                  </dd>
                </div>
                <div>
                  <dt>Thickness (forearm, wrist, palm)</dt>
                  <dd>
                    {state.thickness.forearm}, {state.thickness.wrist},{' '}
                    {state.thickness.palm} mm
                  </dd>
                </div>
                <div>
                  <dt>Ventilation openings (F / W / P)</dt>
                  <dd>
                    {computed.regions.forearm.holes.length} /{' '}
                    {computed.regions.wrist.holes.length} /{' '}
                    {computed.regions.palm.holes.length} ({computed.totals.holeCount} total,{' '}
                    {computed.totals.overallOpenAreaRatio.toFixed(1)}%)
                  </dd>
                </div>
                <div>
                  <dt>Straps & overall dimensions</dt>
                  <dd>
                    {state.straps.count} straps ({computed.totals.strapSlotCount} slots) ·{' '}
                    {Math.round(computed.bounds.width)} × {Math.round(computed.bounds.length)}{' '}
                    mm
                  </dd>
                </div>
                <div>
                  <dt>Total volume & theoretical mass</dt>
                  <dd>
                    {Math.round(computed.totals.volume).toLocaleString()} mm³ ·{' '}
                    {computed.totals.massGrams.toFixed(1)} g
                  </dd>
                </div>
              </dl>
              <div className="files">
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => downloadOrthosisStl(state, computed)}
                >
                  Download 3D STL
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => downloadPatternSvg(state, computed)}
                >
                  Pattern 1:1 (SVG)
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => downloadDesignJson(state, computed)}
                >
                  Design Spec (JSON)
                </button>
              </div>


            </div>
          </div>
        )}
      </div>
      <ProjectInfoModal open={projectInfoOpen} onClose={() => setProjectInfoOpen(false)} />
    </div>
  );
}
