import { AREAS, formatAreaGrade, formatGrade, notApplicable, radarAxes, radarOutline, type Area, type AreaResult } from '../lib/radar';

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
 * A área que não se aplica sai do desenho e é citada abaixo dele. A que falta responder fica sem ponto
 * e a linha se interrompe nela, para não parecer zero.
 * A lista de áreas ao lado traz os mesmos valores em texto.
 */
export function RadarChart({ areas, previous }: { areas: AreaResult[]; /** Avaliação anterior, tracejada para comparar. */ previous?: AreaResult[] }) {
  const axes = radarAxes(areas, ...(previous ? [previous] : []));
  const n = axes.length;
  const at = (area: Area, grade: number) => point(axes.indexOf(area), n, (grade / 10) * R);
  const place = (list: AreaResult[]) => list.flatMap((a) => (a.grade === null ? [] : [{ ...at(a.area, a.grade), area: a.area, grade: a.grade }]));
  const lines = (list: AreaResult[]) => {
    const placed = new Map(place(list).map((p) => [p.area, p]));
    return radarOutline(list).segments.map(([from, to]) => {
      const a = placed.get(from)!;
      const b = placed.get(to)!;
      return <line key={from} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
    });
  };
  const points = place(areas);
  const ring = (value: number) =>
    axes
      .map((area) => at(area, value))
      .map((p) => `${p.x},${p.y}`)
      .join(' ');
  const describe = (list: AreaResult[]) => list.map((a) => `${AREAS[a.area]}: ${formatAreaGrade(a)}`).join('; ');
  const summary = describe(areas) + (previous ? `. Anterior: ${describe(previous)}` : '');
  const skipped = areas.filter(notApplicable).map((a) => AREAS[a.area]);

  return (
    <>
      <svg viewBox="0 0 310 218" className="mx-auto block w-full max-w-md overflow-visible" role="img" aria-label={`Gráfico de radar. ${summary}`}>
        <g fill="none" className="stroke-line">
          {n > 2 && [2.5, 5, 7.5, 10].map((v) => <polygon key={v} points={ring(v)} />)}
          {axes.map((area) => {
            const end = at(area, 10);
            return <line key={area} x1={CX} y1={CY} x2={end.x} y2={end.y} />;
          })}
        </g>
        {radarOutline(areas).closed && <polygon points={points.map((p) => `${p.x},${p.y}`).join(' ')} className="fill-accent/15" />}
        <g className="stroke-muted" strokeWidth={2} strokeDasharray="4 4">
          {previous && lines(previous)}
        </g>
        <g className="stroke-accent" strokeWidth={2} strokeLinecap="round">
          {lines(areas)}
        </g>
        {points.map((p) => (
          <g key={p.area}>
            <circle cx={p.x} cy={p.y} r={4.5} className="fill-accent stroke-white" strokeWidth={2} />
            <circle cx={p.x} cy={p.y} r={16} fill="transparent">
              <title>{`${AREAS[p.area]}: ${formatGrade(p.grade)}`}</title>
            </circle>
          </g>
        ))}
        {axes.map((area, i) => {
          const p = point(i, n, R + 12);
          const side = p.x - CX;
          const centered = Math.abs(side) < 5;
          // No centro cabe em uma linha; a segunda sairia do desenho.
          const text = (!centered && LINES[area]) || [AREAS[area]];
          return (
            <text key={area} x={p.x} y={p.y + (p.y > CY + R / 2 ? 8 : 2)} textAnchor={centered ? 'middle' : side > 0 ? 'start' : 'end'} className="fill-ink text-[12px]">
              {text.map((line, j) => (
                <tspan key={line} x={p.x} dy={j ? 14 : 0}>
                  {line}
                </tspan>
              ))}
            </text>
          );
        })}
      </svg>
      {skipped.length > 0 && <p className="mt-2 text-center text-sm text-muted">Não se aplica: {skipped.join(', ')}</p>}
    </>
  );
}
