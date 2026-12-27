import { ACTION_STATUSES, plural } from '../lib/findings';
import { QUADRANTS, type Cost, type Numbered, type Progress, type Quadrant } from '../lib/analysis';
import { formatMoney } from '../lib/money';
import { Badge } from './ui';

/* Os mesmos gráficos servem à tela e ao PDF. Não usam medidas da janela, para a impressão sair igual em qualquer aparelho. */

export const NumberDot = ({ children }: { children: number }) => (
  <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-accent px-1 text-[0.8rem] leading-none font-semibold text-white">{children}</span>
);

const LOW = [1, 2, 3];
const HIGH = [4, 5];
const tone = (q: Quadrant) => (q === 'primeiro' ? 'bg-accent/13' : 'bg-line/50');

/** Vários problemas podem ter as mesmas notas: a célula cresce para caber todos. Os nomes ficam na lista ao lado. */
export function MatrixChart({ items, tall }: { items: Numbered[]; tall?: boolean }) {
  const row = (impact: number, last: boolean, left: Quadrant, right: Quadrant) => (
    <div key={impact} className="contents">
      <span className="self-center pr-2 text-right text-sm text-muted">{impact}</span>
      {[LOW, HIGH].map((efforts, side) => (
        <div key={side} className={`grid ${side ? 'grid-cols-2' : 'grid-cols-3'} ${tone(side ? right : left)} ${last ? 'rounded-b-lg' : ''}`}>
          {efforts.map((effort) => (
            <div key={effort} className={`flex flex-wrap content-center items-center justify-center gap-0.5 p-1 ${tall ? 'min-h-20' : 'min-h-11'}`}>
              {items
                .filter((i) => i.impacto === impact && i.esforco === effort)
                .map((i) => (
                  <NumberDot key={i.id}>{i.number}</NumberDot>
                ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
  const title = (q: Quadrant, extra = '') => (
    <p className={`rounded-t-lg px-2.5 pt-2 text-sm leading-tight font-semibold ${tone(q)} ${q === 'primeiro' ? 'text-accent-ink' : 'text-ink/70'} ${extra}`}>{QUADRANTS[q]}</p>
  );
  return (
    <div aria-hidden="true" className="grid grid-cols-[auto_1.5rem_minmax(0,3fr)_minmax(0,2fr)] gap-x-1">
      <span className="row-span-7 self-center text-sm text-muted rotate-180 [writing-mode:vertical-rl]">Impacto</span>
      <div className="col-span-3 grid grid-cols-subgrid">
        <span />
        {title('primeiro')}
        {title('planejar')}
        {[5, 4, 3].map((n) => row(n, n === 3, 'primeiro', 'planejar'))}
        <span className="col-span-3 h-1" />
        <span />
        {title('encaixar')}
        {title('adiar')}
        {[2, 1].map((n) => row(n, n === 1, 'encaixar', 'adiar'))}
        <span />
        {[LOW, HIGH].map((efforts, side) => (
          <div key={side} className={`grid pt-1 text-center text-sm text-muted ${side ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {efforts.map((n) => (
              <span key={n}>{n}</span>
            ))}
          </div>
        ))}
        <span />
        <span className="col-span-2 text-center text-sm text-muted">Esforço</span>
      </div>
    </div>
  );
}

/** 100% só na última linha. */
const percent = (share: number) => (share < 1 ? Math.min(99, Math.round(share * 100)) : 100);

/** `max`: o maior custo da lista inteira, para as páginas do PDF usarem a mesma escala. */
export const CostChart = ({ items, max }: { items: Cost[]; max: number }) => (
  <ul className="flex flex-col gap-3.5">
    {items.map((c) => (
      <li key={c.id}>
        <p className="mb-1 flex items-baseline justify-between gap-4">
          <span className="line-clamp-2 min-w-0 wrap-anywhere">{c.titulo}</span>
          <span className="shrink-0 font-semibold">{formatMoney(c.value).replace(',00', '')}</span>
        </p>
        <p className="flex items-center gap-3">
          <span className="min-w-0 flex-1">
            <span aria-hidden="true" className="block h-3 min-w-1 rounded-r bg-accent" style={{ width: `${(c.value / max) * 100}%` }} />
          </span>
          <span className="w-11 shrink-0 text-right text-sm text-muted">{percent(c.cumulative)}%</span>
        </p>
      </li>
    ))}
  </ul>
);

const PROGRESS = {
  concluida: { label: 'Concluídas', color: 'bg-ok' },
  em_andamento: { label: ACTION_STATUSES.em_andamento, color: 'bg-[#d9a14a]' },
  a_fazer: { label: ACTION_STATUSES.a_fazer, color: 'bg-field/50' },
};

export const ProgressChart = ({ progress }: { progress: Progress[] }) => (
  <div>
    <div aria-hidden="true" className="mb-3 flex h-6 gap-0.5 overflow-hidden rounded">
      {progress.map((p) => p.count > 0 && <span key={p.status} className={PROGRESS[p.status].color} style={{ flex: p.count }} />)}
    </div>
    <ul className="divide-y divide-line">
      {progress.map((p) => (
        <li key={p.status} className="flex min-h-11 items-center gap-2.5">
          <span aria-hidden="true" className={`size-3 shrink-0 rounded-sm ${PROGRESS[p.status].color}`} />
          {PROGRESS[p.status].label}
          {p.late > 0 && <Badge tone="bad">{plural(p.late, 'atrasada', 'atrasadas')}</Badge>}
          <span className="ml-auto font-serif text-xl">{p.count}</span>
        </li>
      ))}
    </ul>
  </div>
);
