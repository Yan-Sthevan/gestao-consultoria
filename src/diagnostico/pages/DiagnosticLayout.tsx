import { ArrowLeft, ChartColumn, LayoutDashboard, ListChecks, NotebookPen, Radar as RadarIcon, Search } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { useDeleteDiagnostic } from '../components/DeleteDiagnostic';
import { menuItem, MoreMenu } from '../components/MoreMenu';
import { Notices } from '../components/Notices';
import { Bar, LoadError, Loading } from '../components/ui';
import { getDiagnostic, TYPES, type Diagnostic } from '../lib/diagnostics';
import { formatDate } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { loadPlan, type Action, type Finding, type Plan } from '../lib/findings';
import { listMeasurements, measurementResult, saveAnswer, saveConsultantGrade, type Measurement } from '../lib/measurements';
import { AREAS, formatGrade, isArea, type Answer, type Area } from '../lib/radar';
import { useLoad } from '../lib/useLoad';
import { useSaveQueue } from '../lib/useSaveQueue';

interface Loaded {
  diagnostic: Diagnostic;
  measurements: Measurement[];
}

export interface DiagnosticContext extends Loaded {
  /** As respostas. Cada diagnóstico tem uma medição; `undefined` se o Radar não foi começado. */
  measurement: Measurement | undefined;
  saving: boolean;
  errors: Record<string, string>;
  answer: (questionId: string, value: Answer | null) => void;
  grade: (area: Area, value: number | null) => void;
  setWeight: (weight: number) => void;
  reload: () => void;
  /** `null` enquanto não carregou. Uma falha aqui não impede o uso do Radar. */
  findings: Finding[] | null;
  /** Todas as ações, com ou sem problema. Carrega junto com os problemas. */
  actions: Action[] | null;
  findingsError: string;
  /** Nunca rejeita: a falha aparece em `findingsError`, e a lista anterior continua. */
  reloadFindings: () => Promise<void>;
}

export const useDiagnostic = () => useOutletContext<DiagnosticContext>();

export function DiagnosticLayout() {
  const { id = '' } = useParams();
  const load = useCallback(async (): Promise<Loaded | null> => {
    const diagnostic = await getDiagnostic(id);
    return diagnostic && { diagnostic, measurements: await listMeasurements(id) };
  }, [id]);
  const { state, retry } = useLoad(load);

  if (state.status !== 'ready' || !state.data)
    return (
      <main className="mx-auto max-w-5xl px-4 py-4">
        <Link to="/" className="inline-flex min-h-11 items-center text-accent-ink underline">
          Todas as empresas
        </Link>
        {state.status === 'loading' && <Loading />}
        {state.status === 'error' && <LoadError message={state.message} retry={retry} />}
        {state.status === 'ready' && <h1 className="font-serif text-4xl">Diagnóstico não encontrado</h1>}
      </main>
    );
  return <Content initial={state.data} reload={retry} />;
}

function Content({ initial, reload }: { initial: Loaded; reload: () => void }) {
  const [{ diagnostic, measurements }, setData] = useState(initial);
  const { save, saving, errors } = useSaveQueue(diagnostic.clientName);

  const { findings, actions, findingsError, reloadFindings } = usePlan(diagnostic.id);

  const [measurement] = measurements as [Measurement?];

  const change = (measurementId: string, update: (m: Measurement) => Measurement) =>
    setData((d) => ({ ...d, measurements: d.measurements.map((m) => (m.id === measurementId ? update(m) : m)) }));

  const answer = (questionId: string, value: Answer | null) => {
    if (!measurement) return;
    const previous = measurement.respostas.find((q) => q.id === questionId)?.resposta ?? null;
    if (previous === value) return;
    const show = (resposta: Answer | null) =>
      change(measurement.id, (m) => ({ ...m, respostas: m.respostas.map((q) => (q.id === questionId ? { ...q, resposta } : q)) }));
    show(value);
    save(questionId, previous, value, (v) => saveAnswer(questionId, v), show);
  };

  const grade = (area: Area, value: number | null) => {
    if (!measurement) return;
    const previous = measurement.notas_consultor.find((g) => g.area === area)?.nota ?? null;
    if (previous === value) return;
    const show = (nota: number | null) =>
      change(measurement.id, (m) => ({
        ...m,
        notas_consultor: [...m.notas_consultor.filter((g) => g.area !== area), ...(nota === null ? [] : [{ area, nota }])],
      }));
    show(value);
    save(`${measurement.id}:${area}`, previous, value, (v) => saveConsultantGrade(measurement.id, area, v), show);
  };

  const context: DiagnosticContext = {
    diagnostic,
    measurements,
    measurement,
    saving,
    errors,
    answer,
    grade,
    setWeight: (peso_consultor) => setData((d) => ({ ...d, diagnostic: { ...d.diagnostic, peso_consultor } })),
    reload,
    findings,
    actions,
    findingsError,
    reloadFindings,
  };

  const { pathname } = useLocation();
  const base = `/diagnosticos/${diagnostic.id}`;
  const [section = '', item = ''] = pathname.slice(base.length + 1).split('/');
  const company = `/empresas/${encodeURIComponent(diagnostic.cliente_id)}`;
  const removal = useDeleteDiagnostic(diagnostic, measurement);

  const more = (
    <MoreMenu inSidebar>
      <Link to={`${company}/dados`} className={menuItem}>
        Exportar ou excluir dados
      </Link>
      <a href="../" className={menuItem}>
        Ir para a Gestão
      </a>
      <button type="button" className={`${menuItem} text-bad`} disabled={saving || removal.loading} onClick={removal.open}>
        Excluir diagnóstico
      </button>
    </MoreMenu>
  );

  return (
    <div className="md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      <Menu
        base={base}
        section={section}
        top={
          <>
            <Link to={company} className="flex min-h-11 items-center gap-2.5 px-3 text-sm text-muted hover:text-ink">
              <ArrowLeft size={18} aria-hidden="true" />
              Voltar para a empresa
            </Link>
            <div className="mb-3 flex items-start gap-1 py-2 pl-3">
              <div className="min-w-0 flex-1">
                <p className="font-serif text-xl leading-tight wrap-anywhere">{diagnostic.clientName}</p>
                <Subtitle diagnostic={diagnostic} measurement={measurement} />
              </div>
              {more}
            </div>
          </>
        }
      />
      <div className="min-w-0 pb-24 md:pb-0">
        {section === 'areas' && isArea(item) && measurement ? (
          <AreaHeader area={item} back={`${base}/radar`} context={context} measurement={measurement} />
        ) : (
          <header className="sticky top-0 z-20 flex min-h-15 items-center gap-1 border-b border-line bg-white px-2 py-1.5 md:hidden">
            <Link to={item ? `${base}/${section}` : company} aria-label={item ? 'Todos os problemas' : 'Voltar para a empresa'} className={iconLink}>
              <ArrowLeft size={22} aria-hidden="true" />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="truncate font-serif text-lg leading-tight">{diagnostic.clientName}</p>
              <Subtitle diagnostic={diagnostic} measurement={measurement} truncate />
            </div>
            {more}
          </header>
        )}
        <main className="mx-auto max-w-5xl px-4 py-5 md:px-9 md:py-8">
          <Notices />
          {removal.dialog}
          <Outlet context={context} />
        </main>
      </div>
    </div>
  );
}

const iconLink = 'grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-paper hover:text-ink';

function Subtitle({ diagnostic, measurement, truncate }: { diagnostic: Diagnostic; measurement?: Measurement; truncate?: boolean }) {
  return (
    <p className={`text-sm text-muted ${truncate ? 'truncate' : 'wrap-anywhere'}`}>
      {measurement && measurement.nome !== TYPES[diagnostic.tipo].label && `${measurement.nome} · `}
      {TYPES[diagnostic.tipo].label} · {formatDate(diagnostic.data)}
      {diagnostic.clientMissing && ' · Cliente excluído na Gestão'}
    </p>
  );
}

/** Fica à vista enquanto se responde: a área, a nota, o progresso e se já foi salvo. */
function AreaHeader({ area, back, context, measurement }: { area: Area; back: string; context: DiagnosticContext; measurement: Measurement }) {
  const { diagnostic, saving, errors } = context;
  const result = measurementResult(measurement, diagnostic.peso_consultor).areas.find((a) => a.area === area)!;
  const locked = measurement.situacao === 'concluida';
  return (
    <header className="sticky top-0 z-20 bg-white">
      <div className="mx-auto flex min-h-15 max-w-5xl items-center gap-1 px-2 py-1.5 md:px-7">
        <Link to={back} aria-label="Voltar para o Radar" className={iconLink}>
          <ArrowLeft size={22} aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1 pr-2">
          <h2 className="truncate font-serif text-xl leading-tight">{AREAS[area]}</h2>
          <p className="truncate text-sm text-muted md:hidden">{diagnostic.clientName}</p>
        </div>
        <div className="shrink-0 pr-2 text-right">
          <p className={result.grade === null ? 'text-muted' : 'font-serif text-xl leading-tight'}>{formatGrade(result.grade)}</p>
          <p className="flex justify-end gap-2 text-sm text-muted">
            <span>
              {result.answered} de {result.total}
            </span>
            <span role="status" className="empty:hidden">
              {locked ? 'Concluído' : saving ? 'Salvando…' : Object.keys(errors).length ? 'Não salvo' : result.answered ? 'Salvo' : ''}
            </span>
          </p>
        </div>
      </div>
      <Bar value={result.answered / result.total} square />
    </header>
  );
}

function usePlan(diagnosticId: string) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [findingsError, setError] = useState('');
  const last = useRef(0);
  const reloadFindings = useCallback(async () => {
    const request = ++last.current;
    try {
      const loaded = await loadPlan(diagnosticId);
      // Uma resposta atrasada não substitui a mais nova.
      if (request !== last.current) return;
      setPlan(loaded);
      setError('');
    } catch (err) {
      if (request === last.current) setError(errorMessage(err));
    }
  }, [diagnosticId]);
  useEffect(() => void reloadFindings(), [reloadFindings]);
  return { findings: plan?.findings ?? null, actions: plan?.actions ?? null, findingsError, reloadFindings };
}

const SECTIONS = [
  { label: 'Visão geral', path: '', Icon: LayoutDashboard },
  { label: 'Radar', path: 'radar', also: 'areas', Icon: RadarIcon },
  { label: 'Observações', path: 'observacoes', Icon: NotebookPen },
  { label: 'Problemas', path: 'achados', Icon: Search },
  { label: 'Plano de ação', short: 'Plano', path: 'plano', Icon: ListChecks },
  { label: 'Análises', path: 'analises', Icon: ChartColumn },
];

/** Só dentro de um diagnóstico. Lateral no computador; barra embaixo no celular. */
function Menu({ base, section, top }: { base: string; section: string; top: ReactNode }) {
  return (
    <nav
      aria-label="Menu do diagnóstico"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:sticky md:z-30 md:inset-auto md:top-0 md:flex md:h-dvh md:flex-col md:border-t-0 md:border-r md:bg-bg md:px-3.5 md:py-5"
    >
      <div className="hidden md:block">
        <Link to="/" className="mb-3 flex min-h-11 items-center px-3 font-serif text-xl">
          YB&nbsp;<span className="text-accent-ink">Consultoria</span>
        </Link>
        {top}
      </div>
      <ul className="flex md:flex-col md:gap-1">
        {SECTIONS.map(({ label, short, path, also, Icon }) => {
          const active = section === path || section === also;
          return (
            <li key={path} className="flex-auto">
              <Link
                to={path ? `${base}/${path}` : base}
                aria-label={short && label}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[0.72rem] md:h-11 md:flex-row md:justify-start md:gap-3 md:rounded-xl md:border md:px-3 md:text-base ${
                  active
                    ? 'font-semibold before:absolute before:-top-px before:h-0.75 before:w-9 before:rounded-b-sm before:bg-accent md:border-line md:bg-white md:before:hidden'
                    : 'text-muted hover:text-ink md:border-transparent md:hover:bg-paper'
                }`}
              >
                <Icon size={22} strokeWidth={1.75} aria-hidden="true" className={active ? 'text-accent' : undefined} />
                {short ? (
                  <>
                    <span className="md:hidden">{short}</span>
                    <span className="hidden md:inline">{label}</span>
                  </>
                ) : (
                  label
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
