import { AREAS, formatGrade, type Area, type AreaResult } from '../lib/radar';

const CX = 155;
const CY = 108;
const R = 82;

/** Nomes longos em duas linhas, para caber em 360 px. */
const LINES: Partial<Record<Area, string[]>> = { compras: ['Compras', 'e estoque'] };

const point = (index: number, total: number, radius: number) => {
  const angle = (index / total) * 2 * Math.PI - Math.PI / 2;
  return { x: CX + radius * Math.cos(angle), y: CY + radius * Math.sin(angle) };
};

/**
 * Uma área sem nota fica sem ponto e a linha se interrompe nela, para não parecer zero.
 * A lista de áreas ao lado traz os mesmos valores em texto.
 */
export function RadarChart({ areas, previous }: { areas: AreaResult[]; /** Avaliação anterior, tracejada para comparar. */ previous?: AreaResult[] }) {
  const n = areas.length;
  const place = (list: AreaResult[]) => list.map((a, i) => (a.grade === null ? null : { ...point(i, n, (a.grade / 10) * R), ...a, grade: a.grade }));
  const points = place(areas);
  const before = previous ? place(previous) : [];
  const complete = points.every(Boolean);
  const ring = (value: number) =>
    areas
      .map((_, i) => point(i, n, (value / 10) * R))
      .map((p) => `${p.x},${p.y}`)
      .join(' ');
  const describe = (list: AreaResult[]) => list.map((a) => `${AREAS[a.area]}: ${formatGrade(a.grade)}`).join('; ');
  const summary = describe(areas) + (previous ? `. Anterior: ${describe(previous)}` : '');

  return (
    <svg viewBox="0 0 310 218" className="mx-auto block w-full max-w-md" role="img" aria-label={`Gráfico de radar. ${summary}`}>
      <g fill="none" className="stroke-line">
        {[2.5, 5, 7.5, 10].map((v) => (
          <polygon key={v} points={ring(v)} />
        ))}
        {areas.map((a, i) => {
          const end = point(i, n, R);
          return <line key={a.area} x1={CX} y1={CY} x2={end.x} y2={end.y} />;
        })}
      </g>
      {complete && <polygon points={points.map((p) => `${p!.x},${p!.y}`).join(' ')} className="fill-accent/15" />}
      <g className="stroke-muted" strokeWidth={2} strokeDasharray="4 4">
        {before.map((p, i) => {
          const next = before[(i + 1) % n];
          return p && next && <line key={p.area} x1={p.x} y1={p.y} x2={next.x} y2={next.y} />;
        })}
      </g>
      <g className="stroke-accent" strokeWidth={2} strokeLinecap="round">
        {points.map((p, i) => {
          const next = points[(i + 1) % n];
          return p && next && <line key={p.area} x1={p.x} y1={p.y} x2={next.x} y2={next.y} />;
        })}
      </g>
      {points.map(
        (p) =>
          p && (
            <g key={p.area}>
              <circle cx={p.x} cy={p.y} r={4.5} className="fill-accent stroke-white" strokeWidth={2} />
              <circle cx={p.x} cy={p.y} r={16} fill="transparent">
                <title>{`${AREAS[p.area]}: ${formatGrade(p.grade)}`}</title>
              </circle>
            </g>
          ),
      )}
      {areas.map((a, i) => {
        const p = point(i, n, R + 12);
        const lines = LINES[a.area] ?? [AREAS[a.area]];
        const side = p.x - CX;
        return (
          <text key={a.area} x={p.x} y={p.y + (p.y > CY + R / 2 ? 8 : 2)} textAnchor={Math.abs(side) < 5 ? 'middle' : side > 0 ? 'start' : 'end'} className="fill-ink text-[12px]">
            {lines.map((line, j) => (
              <tspan key={line} x={p.x} dy={j ? 14 : 0}>
                {line}
              </tspan>
            ))}
          </text>
        );
      })}
    </svg>
  );
}
