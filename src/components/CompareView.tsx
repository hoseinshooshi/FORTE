import type { CompareVariant, ComputedOrthosis } from '../types/orthosis';

interface Props {
  variants: CompareVariant[];
  current: ComputedOrthosis;
  currentMaterial: string;
}

export function CompareView({ variants, current, currentMaterial }: Props) {
  const curVolCm3 = current.totals.volume / 1000;
  const curRatio = current.totals.overallOpenAreaRatio;

  const allRatios = [...variants.map((v) => v.openAreaRatio), curRatio];
  const allVols = [...variants.map((v) => v.volumeCm3), curVolCm3];

  const rawMinR = Math.min(...allRatios);
  const rawMaxR = Math.max(...allRatios);
  const rawMinV = Math.min(...allVols);
  const rawMaxV = Math.max(...allVols);

  const minR = Math.max(0, Math.floor((rawMinR - 2) / 5) * 5);
  const maxR = Math.max(minR + 10, Math.ceil((rawMaxR + 3) / 5) * 5);
  const minV = Math.max(0, Math.floor((rawMinV - 4) / 5) * 5);
  const maxV = Math.max(minV + 10, Math.ceil((rawMaxV + 4) / 5) * 5);

  const plotL = 52;
  const plotR = 390;
  const plotT = 18;
  const plotB = 192;
  const plotW = plotR - plotL;
  const plotH = plotB - plotT;

  const toX = (ratio: number) =>
    plotL + ((ratio - minR) / Math.max(1e-6, maxR - minR)) * plotW;
  const toY = (vol: number) =>
    plotB - ((vol - minV) / Math.max(1e-6, maxV - minV)) * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({
    val: minV + f * (maxV - minV),
    y: plotB - f * plotH,
  }));
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({
    val: minR + f * (maxR - minR),
    x: plotL + f * plotW,
  }));

  return (
    <div className="wide">
      <h2>Compare designs</h2>
      <p style={{ color: 'var(--soft)' }}>
        Nine geometry variants anchored to your current patient measurements ({currentMaterial},{' '}
        {current.side} hand): three uniform thicknesses × three pattern sizes.
      </p>

      <svg
        viewBox="0 0 415 228"
        style={{
          width: '100%',
          maxWidth: 620,
          background: '#fff',
          border: '1px solid var(--line)',
          margin: '8px 0 20px',
        }}
        role="img"
        aria-label="Volume against overall open area ratio"
        data-testid="compare-chart-svg"
      >
        {yTicks.map((t, i) => (
          <g key={'y' + i}>
            <line x1={plotL} x2={plotR} y1={t.y} y2={t.y} stroke="#E3E9E5" />
            <text
              x={plotL - 6}
              y={t.y + 3}
              textAnchor="end"
              fontSize="8"
              fill="#5C6F6B"
            >
              {t.val.toFixed(0)}
            </text>
          </g>
        ))}

        {xTicks.map((t, i) => (
          <g key={'x' + i}>
            <line x1={t.x} x2={t.x} y1={plotT} y2={plotB} stroke="#E3E9E5" />
            <text
              x={t.x}
              y={plotB + 12}
              textAnchor="middle"
              fontSize="8"
              fill="#5C6F6B"
            >
              {t.val.toFixed(1)}%
            </text>
          </g>
        ))}

        <rect
          x={plotL}
          y={plotT}
          width={plotW}
          height={plotH}
          fill="none"
          stroke="#C5D0CB"
        />

        {variants.map((g, i) => {
          const cx = toX(g.openAreaRatio);
          const cy = toY(g.volumeCm3);
          const r = 3.5 + g.thickness * 1.4;
          const colIdx = i % 3;
          const labelDy = colIdx === 1 ? -(r + 4) : colIdx === 2 ? r + 10 : -(r + 4);
          return (
            <g key={i}>
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="#2E9A67"
                opacity={0.35 + (g.thickness - 2) * 0.25}
                stroke="#1B2B29"
                strokeWidth="0.6"
              />
              <text
                x={cx}
                y={cy + labelDy}
                textAnchor="middle"
                fontSize="6.5"
                fill="#5C6F6B"
              >
                {g.thickness}mm/{g.majorAxis}
              </text>
            </g>
          );
        })}

        {/* Current user design marker */}
        <g>
          <circle
            cx={toX(curRatio)}
            cy={toY(curVolCm3)}
            r="5.5"
            fill="#6A4FB8"
            stroke="#1B2B29"
            strokeWidth="1"
          />
          <text
            x={toX(curRatio)}
            y={toY(curVolCm3) + 12}
            textAnchor="middle"
            fontSize="7"
            fontWeight="700"
            fill="#6A4FB8"
          >
            Current
          </text>
        </g>

        <text
          x={(plotL + plotR) * 0.5}
          y="220"
          textAnchor="middle"
          fontSize="9"
          fill="#5C6F6B"
        >
          Overall open area (%)
        </text>
        <text
          x="14"
          y={(plotT + plotB) * 0.5}
          fontSize="9"
          fill="#5C6F6B"
          transform={`rotate(-90 14 ${(plotT + plotB) * 0.5})`}
          textAnchor="middle"
        >
          Volume (cm³)
        </text>
      </svg>

      <table>
        <thead>
          <tr>
            <th>Thickness</th>
            <th>Forearm major axis</th>
            <th>Volume</th>
            <th>Open area</th>
            <th>Total holes</th>
            <th>Est. mass ({currentMaterial})</th>
          </tr>
        </thead>
        <tbody>
          <tr className="cur">
            <td>
              Current ({current.regions.forearm.thickness}/{current.regions.wrist.thickness}/
              {current.regions.palm.thickness} mm)
            </td>
            <td>{current.regions.forearm.ventStats.majorAxis} mm</td>
            <td>{curVolCm3.toFixed(1)} cm³</td>
            <td>{curRatio.toFixed(1)}%</td>
            <td>{current.totals.holeCount}</td>
            <td>{current.totals.massGrams.toFixed(1)} g</td>
          </tr>
          {variants.map((g, i) => (
            <tr key={i}>
              <td>{g.thickness} mm</td>
              <td>{g.majorAxis} mm</td>
              <td>{g.volumeCm3.toFixed(1)} cm³</td>
              <td>{g.openAreaRatio.toFixed(1)}%</td>
              <td>{g.holeCount}</td>
              <td>{g.massGrams.toFixed(1)} g</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
