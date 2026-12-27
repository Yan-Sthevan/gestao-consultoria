import { formatGrade } from '../lib/radar';

export interface EvolutionPoint {
  id: string;
  name: string;
  /** AAAA-MM-DD */
  date: string;
  grade: number | null;
  open: boolean;
}

const HEIGHT = 170;
const TOP = 26;
const BOTTOM = 126;
const y = (grade: number) => BOTTOM - (grade / 10) * (BOTTOM - TOP);

/**
 * Linha de 0 a 10. Os pontos têm a mesma distância entre si; a data vem embaixo.
 * Cada diagnóstico é uma coluna inteira tocável. Sem nota, não há ponto e a linha se interrompe.
 */
export function EvolutionChart({ label, points, selected, onSelect }: { label: string; points: EvolutionPoint[]; selected: string; onSelect: (id: string) => void }) {
  const n = points.length;
  const x = (i: number) => `${((i + 0.5) / n) * 100}%`;
  return (
    <div className="relative" style={{ height: HEIGHT }}>
      <svg className="absolute inset-0 size-full" aria-hidden="true">
        <g className="stroke-line">
          {[0, 5, 10].map((v) => (
            <line key={v} x1="0" x2="100%" y1={y(v)} y2={y(v)} />
          ))}
        </g>
        <g className="stroke-accent" strokeWidth={2} strokeLinecap="round">
          {points.map((p, i) => {
            const next = points[i + 1];
            return p.grade !== null && next && next.grade !== null && <line key={p.id} x1={x(i)} y1={y(p.grade)} x2={x(i + 1)} y2={y(next.grade)} />;
          })}
        </g>
        {points.map(
          (p, i) =>
            p.grade !== null && (
              <g key={p.id}>
                <circle cx={x(i)} cy={y(p.grade)} r={p.id === selected ? 8 : 5} strokeWidth={2} className={p.open ? 'fill-white stroke-accent' : 'fill-accent stroke-white'} />
                <text x={x(i)} y={y(p.grade) - 13} textAnchor="middle" className={`fill-ink text-[13px] ${p.id === selected ? 'font-semibold' : ''}`}>
                  {formatGrade(p.grade)}
                </text>
              </g>
            ),
        )}
      </svg>
      <div className="absolute inset-0 grid" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {points.map((p) => {
          const [year, month, day] = p.date.split('-');
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === selected}
              aria-label={`${p.name}, ${day}/${month}/${year}: ${formatGrade(p.grade)}${p.open ? ', em andamento' : ''}`}
              onClick={() => onSelect(p.id)}
              className={`flex flex-col justify-end rounded-lg pb-1 text-center text-xs leading-tight ${p.id === selected ? 'bg-ink/5 font-semibold' : 'text-muted hover:bg-ink/5'}`}
            >
              <span>
                {day}/{month}
              </span>
              <span>{year}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
