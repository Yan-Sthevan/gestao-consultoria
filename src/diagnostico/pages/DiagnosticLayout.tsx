import { useCallback, useState } from 'react';
import { Link, Outlet, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { LoadError, Loading } from '../components/ui';
import { formatDate } from '../lib/dates';
import { getDiagnostic, TYPES, type Diagnostic } from '../lib/diagnostics';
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
  reload: () => void;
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
  const { save, saving, errors } = useSaveQueue();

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
    reload,
  };

  return (
    <>
      <BackLink />
      <h1 className="font-serif text-3xl wrap-anywhere">{diagnostic.clientName}</h1>
      <p className="mb-8 text-muted">
        {TYPES[diagnostic.tipo].label} · {formatDate(diagnostic.data)}
        {diagnostic.clientMissing && ' · Cliente excluído na Gestão'}
      </p>
      <Outlet context={context} />
    </>
  );
}
