import { useState, useMemo } from "react";

/* Design notes
   Subject: a flat-pattern drafting table for wrist-hand orthoses (hand therapists).
   Palette: paper #F2F4F1, mat #E3E9E5, ink #1B2B29, TPU green #2E9A67, PLA violet #6A4FB8.
   The two accents are the paper's real materials (green varioShore TPU, purple PLA), so colour = material.
   Type: Palatino/Georgia for titles, system sans for controls. Square corners, mm grid as structure. */

const CSS = `
.fp{--paper:#F2F4F1;--mat:#E3E9E5;--ink:#1B2B29;--soft:#5C6F6B;--line:#C5D0CB;--tpu:#2E9A67;--pla:#6A4FB8;--warn:#A8480F;
font:14px/1.45 "Avenir Next","Segoe UI",system-ui,sans-serif;color:var(--ink);background:var(--paper);min-height:100vh;display:grid;grid-template-rows:auto 1fr}
.fp *{box-sizing:border-box}
.fp h1,.fp h2{font-family:"Palatino Linotype",Palatino,Georgia,serif;font-weight:600;margin:0}
.fp header{display:flex;align-items:baseline;gap:16px;padding:14px 24px;border-bottom:1px solid var(--line)}
.fp header h1{font-size:22px}.fp header span{color:var(--soft)}
.fp .main{display:grid;grid-template-columns:190px minmax(0,1fr) 320px;min-height:0}
.fp nav{border-right:1px solid var(--line);padding:16px 0}
.fp nav button{display:block;width:100%;text-align:left;padding:10px 24px;background:none;border:0;border-left:3px solid transparent;font:inherit;color:var(--soft);cursor:pointer}
.fp nav button[aria-current=true]{color:var(--ink);font-weight:600;border-left-color:var(--tpu);background:var(--mat)}
.fp button:focus-visible,.fp input:focus-visible{outline:2px solid var(--pla);outline-offset:2px}
.fp .stage{background:var(--mat);padding:16px;display:grid;place-items:center;overflow:auto}
.fp .stage svg{max-height:calc(100vh - 110px);width:100%;max-width:560px}
.fp aside{border-left:1px solid var(--line);padding:20px;overflow:auto}
.fp aside h2{font-size:18px;margin-bottom:4px}.fp aside p.sub{color:var(--soft);margin:0 0 16px}
.fp label{display:block;margin-bottom:14px}
.fp .row{display:flex;justify-content:space-between;font-weight:500}
.fp .row b{font-variant-numeric:tabular-nums}
.fp input[type=range]{width:100%;accent-color:var(--tpu)}
.fp input[type=number]{width:100%;padding:8px;border:1px solid var(--line);background:#fff;font:inherit;border-radius:2px}
.fp .seg{display:flex;border:1px solid var(--ink);width:max-content;margin-bottom:16px}
.fp .seg button{padding:6px 14px;border:0;background:none;font:inherit;cursor:pointer}
.fp .seg button[aria-pressed=true]{background:var(--ink);color:var(--paper)}
.fp .warn{border-left:3px solid var(--warn);padding:6px 10px;background:#fff;color:var(--warn);margin-bottom:14px}
.fp dl{margin:0}.fp dl div{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)}
.fp dt{color:var(--soft)}.fp dd{margin:0;font-variant-numeric:tabular-nums;font-weight:600}
.fp .wide{grid-column:2/4;padding:24px 32px;overflow:auto}
.fp table{border-collapse:collapse;width:100%;max-width:640px;font-variant-numeric:tabular-nums}
.fp th,.fp td{text-align:left;padding:7px 10px;border-bottom:1px solid var(--line)}
.fp tr.cur td{background:#fff;font-weight:600}
.fp .sheet{background:#fff;border:1px solid var(--line);padding:28px 32px;max-width:520px}
.fp .sheet h2{font-size:22px;margin-bottom:12px}
.fp .btn{padding:9px 16px;margin:0 8px 8px 0;border:1px solid var(--ink);background:none;font:inherit;cursor:pointer}
.fp .btn.primary{background:var(--ink);color:var(--paper)}
.fp .files{display:flex;flex-wrap:wrap;margin-top:16px}
@media(max-width:900px){.fp .main{grid-template-columns:1fr}.fp nav{display:flex;overflow:auto;border:0;border-bottom:1px solid var(--line);padding:0}
.fp nav button{width:auto;white-space:nowrap;border-left:0;border-bottom:3px solid transparent}.fp nav button[aria-current=true]{border-bottom-color:var(--tpu)}
.fp aside{border:0;border-top:1px solid var(--line)}.fp .wide{grid-column:1}}
@media(prefers-reduced-motion:no-preference){.fp .stage svg .hole{transition:opacity .2s}}
`;

// y (mm along length), left x, right x
const OUT = [[8,52,148],[60,51,149],[120,53,147],[165,60,140],[190,63,137],[215,58,144],[250,48,152],[274,52,148],[288,78,122]];
const bounds = (y) => {
  for (let i = 0; i < OUT.length - 1; i++) {
    const [y0, l0, r0] = OUT[i], [y1, l1, r1] = OUT[i + 1];
    if (y >= y0 && y <= y1) { const k = (y - y0) / (y1 - y0); return { l: l0 + k * (l1 - l0), r: r0 + k * (r1 - r0) }; }
  }
  return { l: 78, r: 122 };
};
const PATH = "M" + OUT.map(([y, l]) => `${l},${y}`).join(" L") + " L" + [...OUT].reverse().map(([y, , r]) => `${r},${y}`).join(" L") + " Z";
const zoneOf = (y) => (y < 165 ? "f" : y < 215 ? "w" : "p");
const ZONES = [["f", "Forearm", 8, 165], ["w", "Wrist", 165, 215], ["p", "Palm", 215, 288]];

function compute(p) {
  const { major, minor, gap, margin, straps, t } = p;
  const slotsY = Array.from({ length: straps }, (_, i) => (straps === 1 ? 150 : 30 + (i * 230) / (straps - 1)));
  const holes = [], ry = minor / 2, rx = major / 2;
  for (let cy = 22 + ry; cy < 160 - ry; cy += minor + gap) {
    if (slotsY.some((s) => Math.abs(cy - s) < ry + 13)) continue;
    const a = bounds(cy - ry), b = bounds(cy + ry), l = Math.max(a.l, b.l), r = Math.min(a.r, b.r), mid = (l + r) / 2;
    for (let k = -12; k <= 12; k++) {
      const cx = mid + k * (major + gap);
      if (cx - rx >= l + margin && cx + rx <= r - margin) holes.push({ cx, cy });
    }
  }
  const area = { f: 0, w: 0, p: 0 };
  for (let y = 8; y < 288; y++) { const b = bounds(y + 0.5); area[zoneOf(y)] += b.r - b.l; }
  area.p -= Math.PI * 12 * 20; // thumb opening
  const hA = (Math.PI * major * minor) / 4;
  const holeArea = holes.length * hA;
  let volume = area.f * t.f + area.w * t.w + area.p * t.p - holeArea * t.f;
  slotsY.forEach((s) => (volume -= 160 * t[zoneOf(s)]));
  return { holes, slotsY, volume, holeArea, ratio: (holeArea / area.f) * 100, flat: area.f + area.w + area.p - holeArea, area };
}

const Slider = ({ label, unit, value, min, max, step = 1, onChange }) => (
  <label>
    <span className="row"><span>{label}</span><b>{value} {unit}</b></span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
  </label>
);

function Pattern({ p, m, view, pla }) {
  const grid = [];
  for (let x = -10; x <= 210; x += 10) grid.push(<line key={"x" + x} x1={x} y1={-6} x2={x} y2={300} stroke="#C5D0CB" strokeWidth={x % 50 === 0 ? 0.6 : 0.25} />);
  for (let y = 0; y <= 300; y += 10) grid.push(<line key={"y" + y} x1={-10} y1={y} x2={210} y2={y} stroke="#C5D0CB" strokeWidth={y % 50 === 0 ? 0.6 : 0.25} />);
  const rulers = [0, 50, 100, 150, 200, 250].map((y) => <text key={y} x={-9} y={y + 3} fontSize="6" fill="#5C6F6B">{y}</text>);
  return (
    <svg viewBox="-12 -6 224 306" role="img" aria-label="Flat orthosis pattern drawn to scale in millimetres">
      <defs>
        <clipPath id="shape"><path d={PATH} /></clipPath>
        <pattern id="pla" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="5" fill="#6A4FB8" opacity=".55" /></pattern>
      </defs>
      {grid}{rulers}
      <path d={PATH} fill="#FBFCFB" stroke="#1B2B29" strokeWidth="1.2" strokeLinejoin="round" />
      {view === "thick" && (
        <g clipPath="url(#shape)">
          {ZONES.map(([k, name, y0, y1]) => (
            <g key={k}>
              <rect x="40" y={y0} width="120" height={y1 - y0} fill="#2E9A67" opacity={0.08 + p.t[k] * 0.1} />
              <text x="100" y={(y0 + y1) / 2 + 2} textAnchor="middle" fontSize="8" fill="#1B2B29">{name} {p.t[k]} mm</text>
            </g>
          ))}
          {pla && <rect x="40" y="165" width="120" height="50" fill="url(#pla)" />}
        </g>
      )}
      <ellipse cx="62" cy="236" rx="12" ry="20" fill="#E3E9E5" stroke="#1B2B29" strokeWidth="0.8" />
      {view !== "measure" && m.holes.map((h, i) => (
        <ellipse className="hole" key={i} cx={h.cx} cy={h.cy} rx={p.major / 2} ry={p.minor / 2} fill="#E3E9E5" stroke="#1B2B29" strokeWidth="0.6" />
      ))}
      {(view === "strap" || view === "analysis") && m.slotsY.map((y, i) => {
        const b = bounds(y);
        return [b.l + 7, b.r - 11].map((x, j) => <rect key={i + "-" + j} x={x} y={y - 10} width="4" height="20" rx="2" fill="#6A4FB8" opacity=".9" />);
      })}
      {view === "measure" && <g stroke="#2E9A67" strokeWidth="0.8" fill="none"><line x1="52" y1="180" x2="148" y2="180" strokeDasharray="3 2" /><text x="100" y="176" textAnchor="middle" fontSize="7" fill="#2E9A67" stroke="none">wrist width</text></g>}
    </svg>
  );
}

const NAV = [["measure", "Measurements"], ["vent", "Ventilation"], ["strap", "Straps"], ["thick", "Thickness"], ["analysis", "Analysis"], ["compare", "Compare"], ["export", "Export"]];

export default function FoRTEPlusUI() {
  const [view, setView] = useState("measure");
  const [side, setSide] = useState("right");
  const [meas, setMeas] = useState({ wrist: 196, forearm: 240, length: 270 });
  const [pla, setPla] = useState(false);
  const [p, setP] = useState({ major: 18, minor: 10, gap: 4, margin: 5, straps: 3, t: { f: 3, w: 3.5, p: 2.5 } });
  const set = (k) => (v) => setP((s) => ({ ...s, [k]: v }));
  const setT = (k) => (v) => setP((s) => ({ ...s, t: { ...s.t, [k]: v } }));
  const m = useMemo(() => compute(p), [p]);
  const grid = useMemo(() => [2, 3, 4].flatMap((t) => [12, 16, 20].map((major) => {
    const q = { ...p, major, t: { f: t, w: t, p: t } }; const r = compute(q);
    return { t, major, vol: r.volume / 1000, ratio: r.ratio };
  })), [p]);
  const mass = ((m.volume / 1000) * 1.2).toFixed(1);
  const bad = meas.forearm < meas.wrist;
  const showStage = !["compare", "export"].includes(view);

  return (
    <div className="fp">
      <style>{CSS}</style>
      <header><h1>FoRTE Plus</h1><span>Wrist-hand orthosis pattern designer · {side} hand</span></header>
      <div className="main">
        <nav aria-label="Design steps">
          {NAV.map(([k, n]) => <button key={k} aria-current={view === k} onClick={() => setView(k)}>{n}</button>)}
        </nav>

        {showStage && <div className="stage"><Pattern p={p} m={m} view={view} pla={pla} /></div>}

        {view === "measure" && (
          <aside>
            <h2>Measurements</h2><p className="sub">Enter the patient’s hand and forearm in millimetres.</p>
            <div className="seg" role="group" aria-label="Hand side">
              {["left", "right"].map((s) => <button key={s} aria-pressed={side === s} onClick={() => setSide(s)}>{s === "left" ? "Left hand" : "Right hand"}</button>)}
            </div>
            {[["wrist", "Wrist circumference"], ["forearm", "Forearm circumference"], ["length", "Forearm length"]].map(([k, n]) => (
              <label key={k}>{n} (mm)<input type="number" value={meas[k]} onChange={(e) => setMeas({ ...meas, [k]: +e.target.value })} /></label>
            ))}
            {bad && <div className="warn">Forearm circumference is smaller than wrist circumference. Check both values.</div>}
          </aside>
        )}

        {view === "vent" && (
          <aside>
            <h2>Ventilation</h2><p className="sub">Openings in the forearm section.</p>
            <Slider label="Long axis" unit="mm" value={p.major} min={8} max={30} onChange={set("major")} />
            <Slider label="Short axis" unit="mm" value={p.minor} min={6} max={20} onChange={set("minor")} />
            <Slider label="Wall between openings" unit="mm" value={p.gap} min={2} max={8} onChange={set("gap")} />
            <Slider label="Distance from edge" unit="mm" value={p.margin} min={3} max={10} onChange={set("margin")} />
            <dl><div><dt>Openings</dt><dd>{m.holes.length}</dd></div><div><dt>Open area</dt><dd>{m.ratio.toFixed(1)}%</dd></div></dl>
          </aside>
        )}

        {view === "strap" && (
          <aside>
            <h2>Straps</h2><p className="sub">Each strap gets a slot on both sides.</p>
            <div className="seg" role="group" aria-label="Number of straps">
              {[1, 2, 3, 4].map((n) => <button key={n} aria-pressed={p.straps === n} onClick={() => set("straps")(n)}>{n}</button>)}
            </div>
            <dl><div><dt>Slots</dt><dd>{p.straps * 2}</dd></div><div><dt>Slot size</dt><dd>4 × 20 mm</dd></div>
              {m.slotsY.map((y, i) => <div key={i}><dt>Strap {i + 1}</dt><dd>{Math.round(y)} mm from top</dd></div>)}</dl>
          </aside>
        )}

        {view === "thick" && (
          <aside>
            <h2>Thickness</h2><p className="sub">Set each zone. Green deepens as the zone gets thicker.</p>
            {ZONES.map(([k, n]) => <Slider key={k} label={n} unit="mm" value={p.t[k]} min={2} max={5} step={0.1} onChange={setT(k)} />)}
            <label className="row"><span>PLA insert at wrist</span><input type="checkbox" checked={pla} onChange={(e) => setPla(e.target.checked)} /></label>
            <p className="sub">Hatched violet shows where the PLA layer sits.</p>
          </aside>
        )}

        {view === "analysis" && (
          <aside>
            <h2>Analysis</h2><p className="sub">Geometry only. These numbers do not describe strength or fit.</p>
            <dl>
              <div><dt>Volume</dt><dd>{Math.round(m.volume).toLocaleString()} mm³</dd></div>
              <div><dt>Flat area</dt><dd>{Math.round(m.flat).toLocaleString()} mm²</dd></div>
              <div><dt>Solid mass (TPU)</dt><dd>{mass} g</dd></div>
              <div><dt>Openings</dt><dd>{m.holes.length}</dd></div>
              <div><dt>Open area</dt><dd>{m.ratio.toFixed(1)}%</dd></div>
              <div><dt>Strap slots</dt><dd>{p.straps * 2}</dd></div>
              <div><dt>Size</dt><dd>104 × 280 mm</dd></div>
            </dl>
          </aside>
        )}

        {view === "compare" && (
          <div className="wide">
            <h2>Compare designs</h2><p style={{ color: "var(--soft)" }}>Nine variations of your current design: three thicknesses, three opening sizes.</p>
            <svg viewBox="0 0 360 220" style={{ width: "100%", maxWidth: 560, background: "#fff", border: "1px solid var(--line)", margin: "8px 0 20px" }} role="img" aria-label="Volume against open area ratio">
              {[0, 1, 2, 3, 4].map((i) => <line key={i} x1="40" x2="350" y1={20 + i * 42} y2={20 + i * 42} stroke="#E3E9E5" />)}
              {grid.map((g, i) => (
                <circle key={i} cx={40 + (g.ratio / 60) * 300} cy={188 - ((g.vol - 8) / 22) * 168} r={3 + g.t * 1.5} fill="#2E9A67" opacity={0.35 + (g.t - 2) * 0.25} stroke="#1B2B29" strokeWidth=".5" />
              ))}
              <text x="195" y="212" textAnchor="middle" fontSize="9" fill="#5C6F6B">Open area (%)</text>
              <text x="10" y="110" fontSize="9" fill="#5C6F6B" transform="rotate(-90 10 110)" textAnchor="middle">Volume (cm³)</text>
            </svg>
            <table>
              <thead><tr><th>Thickness</th><th>Long axis</th><th>Volume</th><th>Open area</th></tr></thead>
              <tbody>{grid.map((g, i) => <tr key={i}><td>{g.t} mm</td><td>{g.major} mm</td><td>{g.vol.toFixed(1)} cm³</td><td>{g.ratio.toFixed(1)}%</td></tr>)}</tbody>
            </table>
          </div>
        )}

        {view === "export" && (
          <div className="wide">
            <div className="sheet">
              <h2>Orthosis design report</h2>
              <dl>
                <div><dt>Hand</dt><dd>{side === "left" ? "Left" : "Right"}</dd></div>
                <div><dt>Wrist / forearm</dt><dd>{meas.wrist} / {meas.forearm} mm</dd></div>
                <div><dt>Thickness (forearm, wrist, palm)</dt><dd>{p.t.f}, {p.t.w}, {p.t.p} mm</dd></div>
                <div><dt>Openings</dt><dd>{m.holes.length} at {p.major} × {p.minor} mm</dd></div>
                <div><dt>Straps</dt><dd>{p.straps}</dd></div>
                <div><dt>Volume</dt><dd>{Math.round(m.volume).toLocaleString()} mm³</dd></div>
              </dl>
              <div className="files">
                <button className="btn primary">Download report (PDF)</button>
                <button className="btn">Pattern 1:1 (PDF)</button>
                <button className="btn">STL</button>
                <button className="btn">STEP</button>
                <button className="btn">3MF</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
