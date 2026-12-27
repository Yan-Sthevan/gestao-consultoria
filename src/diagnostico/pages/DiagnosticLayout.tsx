import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { LoadError, Loading } from '../components/ui';
import { formatDate } from '../lib/dates';
import { getDiagnostic, TYPES, type Diagnostic } from '../lib/diagnostics';
import { errorMessage } from '../lib/errors';
import { loadPlan, type Action, type Finding, type Plan } from '../lib/findings';
import { listMeasurements, saveAnswer, saveConsultantGrade, type Measurement } from '../lib/measurements';
import type { Answer, Area } from '../lib/radar';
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
  /** Todas as ações, com ou sem achado. Carrega junto com os achados. */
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

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'error') return <LoadError message={state.message} retry={retry} />;
  if (!state.data)
    return (
      <>
        <BackLink to="/">Todas as empresas</BackLink>
        <h1 className="font-serif text-4xl">Diagnóstico não encontrado</h1>
      </>
    );
  return <Content initial={state.data} reload={retry} />;
}

const BackLink = ({ to, children }: { to: string; children: string }) => (
  <Link to={to} className="inline-flex min-h-11 items-center text-accent-ink underline">
    {children}
  </Link>
);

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

  return (
    <>
      <BackLink to={`/empresas/${encodeURIComponent(diagnostic.cliente_id)}`}>Voltar para a empresa</BackLink>
      <h1 className="font-serif text-3xl wrap-anywhere">{diagnostic.clientName}</h1>
      <p className="mb-5 text-muted wrap-anywhere">
        {measurement && measurement.nome !== TYPES[diagnostic.tipo].label && `${measurement.nome} · `}
        {TYPES[diagnostic.tipo].label} · {formatDate(diagnostic.data)}
        {diagnostic.clientMissing && ' · Cliente excluído na Gestão'}
      </p>
      <div className="gap-8 md:grid md:grid-cols-[11rem_minmax(0,1fr)]">
        <Menu base={`/diagnosticos/${diagnostic.id}`} />
        <div className="min-w-0">
          <Outlet context={context} />
        </div>
      </div>
    </>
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

/** Lateral no computador; no celular, uma faixa que desliza. Só entram telas prontas. */
function Menu({ base }: { base: string }) {
  const { pathname } = useLocation();
  const nav = useRef<HTMLElement>(null);
  const section = pathname.slice(base.length + 1).split('/')[0];
  const sections = [
    { label: 'Radar', path: 'radar', also: ['areas'] },
    { label: 'Observações', path: 'observacoes' },
    { label: 'Achados', path: 'achados' },
    { label: 'Plano de ação', path: 'plano' },
  ];
  const items = [
    { label: 'Visão geral', to: base, active: !section },
    ...sections.map((s) => ({ label: s.label, to: `${base}/${s.path}`, active: s.path === section || !!s.also?.includes(section) })),
  ];

  // Na faixa do celular, traz o item atual para a vista.
  useEffect(() => {
    const current = nav.current?.querySelector<HTMLElement>('[aria-current]');
    if (current) nav.current!.scrollLeft = current.offsetLeft - 16;
  }, [section]);

  return (
    <nav ref={nav} aria-label="Menu do diagnóstico" className="relative -mx-4 mb-6 overflow-x-auto px-4 md:mx-0 md:mb-0 md:px-0">
      <ul className="flex w-max gap-2 py-1 md:w-auto md:flex-col">
        {items.map((item) => (
          <li key={item.to} className="shrink-0">
            <Link
              to={item.to}
              aria-current={item.active ? 'page' : undefined}
              className={`flex min-h-11 items-center rounded-xl border px-4 font-medium ${item.active ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-field'}`}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
