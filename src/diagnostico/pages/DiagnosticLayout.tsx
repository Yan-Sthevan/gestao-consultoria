import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { LoadError, Loading } from '../components/ui';
import { formatDate } from '../lib/dates';
import { getDiagnostic, TYPES, type Diagnostic, type DiagnosticStatus } from '../lib/diagnostics';
import { errorMessage } from '../lib/errors';
import { listFindings, type Finding } from '../lib/findings';
import { listMeasurements, saveAnswer, saveConsultantGrade, type Measurement } from '../lib/measurements';
import type { Answer, Area } from '../lib/radar';
import { useLoad } from '../lib/useLoad';
import { useSaveQueue } from '../lib/useSaveQueue';

interface Loaded {
  diagnostic: Diagnostic;
  measurements: Measurement[];
}

export interface DiagnosticContext extends Loaded {
  /** Medição em exibição: a do endereço (?medicao=) ou a mais recente. */
  measurement: Measurement | undefined;
  /** Mantém a medição escolhida ao trocar de tela. */
  search: string;
  saving: boolean;
  errors: Record<string, string>;
  answer: (questionId: string, value: Answer | null) => void;
  grade: (area: Area, value: number | null) => void;
  setWeight: (weight: number) => void;
  setStatus: (status: DiagnosticStatus) => void;
  reload: () => void;
  /** `null` enquanto não carregou. Uma falha aqui não impede o uso do Radar. */
  findings: Finding[] | null;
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
        <BackLink />
        <h1 className="font-serif text-4xl">Diagnóstico não encontrado</h1>
      </>
    );
  return <Content initial={state.data} reload={retry} />;
}

const BackLink = () => (
  <Link to="/" className="inline-flex min-h-11 items-center text-accent-ink underline">
    Todos os diagnósticos
  </Link>
);

function Content({ initial, reload }: { initial: Loaded; reload: () => void }) {
  const [{ diagnostic, measurements }, setData] = useState(initial);
  const [params] = useSearchParams();
  const { save, saving, errors } = useSaveQueue(diagnostic.clientName);

  const { findings, findingsError, reloadFindings } = useFindings(diagnostic.id);

  const chosen = params.get('medicao');
  const measurement = measurements.find((m) => m.id === chosen) ?? measurements[0];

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
    search: measurement && measurement.id === chosen ? `?medicao=${chosen}` : '',
    saving,
    errors,
    answer,
    grade,
    setWeight: (peso_consultor) => setData((d) => ({ ...d, diagnostic: { ...d.diagnostic, peso_consultor } })),
    setStatus: (situacao) => setData((d) => ({ ...d, diagnostic: { ...d.diagnostic, situacao } })),
    reload,
    findings,
    findingsError,
    reloadFindings,
  };

  return (
    <>
      <BackLink />
      <h1 className="font-serif text-3xl wrap-anywhere">{diagnostic.clientName}</h1>
      <p className="mb-5 text-muted">
        {TYPES[diagnostic.tipo].label} · {formatDate(diagnostic.data)}
        {diagnostic.clientMissing && ' · Cliente excluído na Gestão'}
      </p>
      <div className="gap-8 md:grid md:grid-cols-[11rem_minmax(0,1fr)]">
        <Menu base={`/diagnosticos/${diagnostic.id}`} search={context.search} />
        <div className="min-w-0">
          <Outlet context={context} />
        </div>
      </div>
    </>
  );
}

function useFindings(diagnosticId: string) {
  const [findings, setFindings] = useState<Finding[] | null>(null);
  const [findingsError, setError] = useState('');
  const last = useRef(0);
  const reloadFindings = useCallback(async () => {
    const request = ++last.current;
    try {
      const list = await listFindings(diagnosticId);
      // Uma resposta atrasada não substitui a mais nova.
      if (request !== last.current) return;
      setFindings(list);
      setError('');
    } catch (err) {
      if (request === last.current) setError(errorMessage(err));
    }
  }, [diagnosticId]);
  useEffect(() => void reloadFindings(), [reloadFindings]);
  return { findings, findingsError, reloadFindings };
}

/** Lateral no computador; no celular, uma faixa que desliza. Só entram telas prontas. */
function Menu({ base, search }: { base: string; search: string }) {
  const { pathname } = useLocation();
  const nav = useRef<HTMLElement>(null);
  const section = pathname.slice(base.length + 1).split('/')[0];
  const sections = [
    // Áreas e medições fazem parte do Radar.
    { label: 'Radar', path: 'radar', also: ['areas', 'medicoes'] },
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
              to={item.to + search}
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
