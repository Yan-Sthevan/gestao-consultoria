import { CATEGORY_IDS, CAUSE_CATEGORIES, causesOf, type Cause } from '../lib/causes';
import { fishbone, WIDTH } from '../lib/fishbone';

/** Diagrama de Ishikawa. Só para telas largas e PDF: no celular o texto ficaria ilegível, e entra a `CauseList`. */
export function Fishbone({ title, causes, className = '' }: { title: string; causes: Cause[]; className?: string }) {
  const { height, spine, bones, head } = fishbone(title, causes);
  return (
    <svg viewBox={`0 0 ${WIDTH} ${height}`} aria-hidden="true" className={`block w-full ${className}`}>
      <line x1={90} y1={spine} x2={head.x} y2={spine} className="stroke-ink" strokeWidth={3} />
      {bones.map((b) => (
        <g key={b.category}>
          <line x1={b.tip.x} y1={b.tip.y} x2={b.joint} y2={spine} className="stroke-accent" strokeWidth={2.5} />
          <rect x={b.tip.x - 52} y={b.labelY} width={104} height={32} rx={8} className="fill-[color-mix(in_oklab,var(--color-accent)_13%,white)]" />
          <text x={b.tip.x} y={b.labelY + 21} textAnchor="middle" className="fill-accent-ink text-[15px] font-semibold">
            {CAUSE_CATEGORIES[b.category]}
          </text>
          {b.causes.map((c) => (
            <g key={c.id}>
              <line x1={c.x - 160} y1={c.lineY} x2={c.lineX} y2={c.lineY} className="stroke-field/50" />
              <text textAnchor="end" className="fill-ink text-[14px]">
                {c.lines.map((line, i) => (
                  <tspan key={i} x={c.x} y={c.textY + i * 18}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          ))}
        </g>
      ))}
      <rect x={head.x} y={head.y} width={head.width} height={head.height} rx={14} className="fill-ink" />
      <text textAnchor="middle" className="fill-white font-serif text-[20px]">
        {head.lines.map((line, i) => (
          <tspan key={i} x={head.x + head.width / 2} y={spine + 7 + (i - (head.lines.length - 1) / 2) * 25}>
            {line}
          </tspan>
        ))}
      </text>
    </svg>
  );
}

/** As mesmas causas em texto, por categoria. */
export const CauseList = ({ causes }: { causes: Cause[] }) => (
  <dl className="divide-y divide-line">
    {CATEGORY_IDS.filter((id) => causesOf(causes, id).length).map((id) => (
      <div key={id} className="py-2.5">
        <dt className="font-semibold">{CAUSE_CATEGORIES[id]}</dt>
        {causesOf(causes, id).map((c) => (
          <dd key={c.id} className="mt-1.5 leading-snug text-muted wrap-anywhere">
            {c.texto}
          </dd>
        ))}
      </div>
    ))}
  </dl>
);
