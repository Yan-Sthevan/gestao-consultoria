import { Plus } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EvolutionChart } from '../components/EvolutionChart';
import { RadarChart } from '../components/RadarChart';
import { BackLink, LevelBadge, LinkRow, LoadError, Loading, panel, primaryButton, StatusBadge } from '../components/ui';
import { evolution, gradeOf, groupByCompany, overallOf, type Company } from '../lib/companies';
import { formatDate } from '../lib/dates';
import { listDiagnostics, TYPES, type DiagnosticSummary } from '../lib/diagnostics';
import { AREA_IDS, AREAS, formatGrade, type Area } from '../lib/radar';
import { useLoad } from '../lib/useLoad';

const card = `${panel} p-4`;

export function CompanyPage() {
  const { cliente = '' } = useParams();
  const { state, retry } = useLoad(useCallback(() => listDiagnostics(cliente), [cliente]));
  const company = state.status === 'ready' ? groupByCompany(state.data)[0] : undefined;
  return (
    <>
      <BackLink to="/">Todas as empresas</BackLink>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <LoadError message={state.message} retry={retry} />}
      {state.status === 'ready' && (company ? <Content key={company.id} company={company} /> : <p>Nenhum diagnóstico desta empresa.</p>)}
    </>
  );
}

function Content({ company }: { company: Company }) {
  const id = encodeURIComponent(company.id);
  const graded = evolution(company);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl wrap-anywhere md:text-4xl">{company.name}</h1>
          {company.missing && <p className="text-muted">Cliente excluído na Gestão</p>}
        </div>
        {!company.missing && (
          <Link to={`/diagnosticos/novo?empresa=${id}`} className={`${primaryButton} gap-1.5 pl-4`}>
            <Plus size={18} aria-hidden="true" />
            Novo diagnóstico
          </Link>
        )}
      </div>
      {graded.length > 0 && <Charts graded={graded} />}
      <section className={`overflow-hidden ${panel}`}>
        <h2 className="px-4 py-3 font-serif text-xl">Diagnósticos</h2>
        <ul className="divide-y divide-line border-t border-line">
          {company.diagnostics.map((d) => (
            <li key={d.id}>
              <LinkRow to={`/diagnosticos/${d.id}`} end={<span className={`shrink-0 ${overallOf(d) === null ? 'text-sm text-muted' : 'font-serif text-2xl'}`}>{formatGrade(overallOf(d))}</span>}>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold wrap-anywhere">{d.name}</span>
                  <StatusBadge status={d.situacao} />
                </span>
                <span className="mt-0.5 block text-sm text-muted">
                  {TYPES[d.tipo].label} · {formatDate(d.data)}
                </span>
              </LinkRow>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Mais do que isso não cabe com folga em 360 px. Os anteriores continuam na lista. */
const SHOWN = 8;
const METRICS: (Area | 'geral')[] = ['geral', ...AREA_IDS];
const metricName = (m: Area | 'geral') => (m === 'geral' ? 'Nota geral' : AREAS[m]);

function Charts({ graded }: { graded: DiagnosticSummary[] }) {
  const [chosen, setChosen] = useState(graded.at(-1)!.id);
  const [metric, setMetric] = useState<Area | 'geral'>('geral');
  const index = Math.max(0, graded.findIndex((d) => d.id === chosen));
  const current = graded[index];
  const previous = graded[index - 1] as DiagnosticSummary | undefined;
  const result = current.result!;
  const open = current.situacao === 'em_andamento';

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className={card} aria-label="Radar">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-serif text-xl wrap-anywhere">{current.name}</h2>
            <p className="text-sm text-muted">{formatDate(current.data)}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="font-serif text-4xl">{formatGrade(result.overall)}</span>
            <LevelBadge grade={result.overall} />
          </div>
        </div>
        {open && (
          <p className="mt-2 text-sm font-medium text-warn">
            Em andamento: {result.answered} de {result.total} respondidas. A nota ainda pode mudar.
          </p>
        )}
        <RadarChart areas={result.areas} previous={previous?.result!.areas} />
        {previous && (
          <p className="mt-1 flex flex-wrap justify-center gap-x-5 text-sm">
            <Key label={current.name} />
            <Key label={`${previous.name} (anterior)`} dashed />
          </p>
        )}
      </section>

      {graded.length > 1 && (
        <section className={card} aria-label="Evolução">
          <h2 className="mb-2 font-serif text-xl">Evolução: {metricName(metric)}</h2>
          <EvolutionChart
            label={`Evolução: ${metricName(metric)}. Escolha um diagnóstico`}
            selected={current.id}
            onSelect={setChosen}
            points={graded.slice(-SHOWN).map((d) => ({ id: d.id, name: d.name, date: d.data, grade: gradeOf(d, metric), open: d.situacao === 'em_andamento' }))}
          />
          <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line" role="group" aria-label="Nota mostrada na evolução">
            {METRICS.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={m === metric}
                onClick={() => setMetric(m)}
                className={`min-h-12 px-3 py-1.5 text-left text-sm leading-tight -outline-offset-2 ${m === metric ? 'bg-ink text-white' : 'bg-white hover:bg-bg'}`}
              >
                <span className="block font-medium">{metricName(m)}</span>
                <span className={m === metric ? '' : 'text-muted'}>
                  {formatGrade(gradeOf(current, m))}
                  {previous && gradeOf(previous, m) !== null && `, antes ${formatGrade(gradeOf(previous, m))}`}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

const Key = ({ label, dashed }: { label: string; dashed?: boolean }) => (
  <span className="inline-flex min-w-0 items-center gap-2">
    <svg width="24" height="4" aria-hidden="true" className={`shrink-0 ${dashed ? 'stroke-muted' : 'stroke-accent'}`}>
      <line x1="1" x2="23" y1="2" y2="2" strokeWidth="2" strokeDasharray={dashed ? '4 4' : undefined} />
    </svg>
    <span className="wrap-anywhere">{label}</span>
  </span>
);
