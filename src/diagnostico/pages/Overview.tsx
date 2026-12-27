import { useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Badge, ErrorText, LevelBadge, LoadError, Loading, primaryButton, secondaryButton, StatusBadge } from '../components/ui';
import { formatDate, today } from '../lib/dates';
import { saveStatus } from '../lib/diagnostics';
import { errorMessage } from '../lib/errors';
import { isLate, nextActions, plural, topFindings } from '../lib/findings';
import { measurementResult } from '../lib/measurements';
import { AREAS, formatGrade } from '../lib/radar';
import { useDiagnostic } from './DiagnosticLayout';

const card = 'rounded-2xl border border-line bg-white p-4';
const moreLink = 'inline-flex min-h-11 items-center text-accent-ink underline';

export function Overview() {
  const { diagnostic } = useDiagnostic();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Visão geral</h2>
        <StatusBadge status={diagnostic.situacao} />
      </div>
      <Grades />
      <FindingsSummary />
      <div className="flex flex-wrap items-start gap-3">
        <StatusButton />
        <Link to={`/clientes/${encodeURIComponent(diagnostic.cliente_id)}`} className={secondaryButton}>
          Exportar ou excluir dados
        </Link>
      </div>
    </div>
  );
}

function Grades() {
  const { diagnostic, measurement, search } = useDiagnostic();
  const base = `/diagnosticos/${diagnostic.id}`;
  if (!measurement)
    return (
      <section className={card}>
        <p className="mb-4">O Radar ainda não foi respondido.</p>
        <Link to={`${base}/radar`} className={primaryButton}>
          Começar o Radar
        </Link>
      </section>
    );

  const result = measurementResult(measurement, diagnostic.peso_consultor);
  const missing = result.total - result.answered;
  return (
    <section className={card} aria-label="Notas">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-muted">Nota geral</p>
          <p className="font-serif text-5xl">{formatGrade(result.overall)}</p>
        </div>
        <LevelBadge grade={result.overall} />
      </div>
      <p className="mt-2 text-muted wrap-anywhere">
        {measurement.nome} · {formatDate(measurement.data)}
      </p>
      <p className="mt-1 font-medium">{missing ? `${plural(missing, 'pergunta', 'perguntas')} sem resposta` : 'Todas as perguntas respondidas'}</p>
      <ul className="mt-3">
        {result.areas.map((a) => (
          <li key={a.area} className="border-t border-line">
            <Link to={`${base}/areas/${a.area}${search}`} className="flex min-h-12 items-center justify-between gap-3 py-1.5">
              <span>
                <span className="block">{AREAS[a.area]}</span>
                {a.answered < a.total && <span className="block text-sm text-muted">{a.total - a.answered} sem resposta</span>}
              </span>
              <span className={a.grade === null ? 'text-muted' : 'font-serif text-xl'}>{formatGrade(a.grade)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FindingsSummary() {
  const { diagnostic, findings, findingsError, reloadFindings, search } = useDiagnostic();
  if (!findings) return findingsError ? <LoadError message={findingsError} retry={reloadFindings} /> : <Loading />;

  const base = `/diagnosticos/${diagnostic.id}`;
  const top = topFindings(findings);
  const next = nextActions(findings);
  const hasActions = findings.some((f) => f.acoes.length);
  return (
    <>
      <Section title="Principais achados" empty={findings.length ? 'Todos os achados estão resolvidos.' : 'Nenhum achado ainda.'} more={{ label: 'Ver achados', to: `${base}/achados${search}` }}>
        {top.map((f) => (
          <Row key={f.id} to={`${base}/achados/${f.id}${search}`}>
            <span className="block font-medium wrap-anywhere">{f.titulo}</span>
            <span className="block text-sm text-muted">
              {AREAS[f.area]} · Impacto {f.impacto} · Esforço {f.esforco}
            </span>
          </Row>
        ))}
      </Section>
      <Section title="Próximas ações" empty={hasActions ? 'Todas as ações estão concluídas.' : 'Nenhuma ação ainda.'} more={{ label: 'Ver plano de ação', to: `${base}/plano${search}` }}>
        {next.map((a) => (
          <Row key={a.id} to={`${base}/achados/${a.achado_id}${search}`}>
            <span className="line-clamp-3 font-medium wrap-anywhere">{a.o_que}</span>
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <span className="wrap-anywhere">{a.responsavel ?? 'Sem responsável'}</span>
              <span>{a.prazo ? formatDate(a.prazo) : 'Sem prazo'}</span>
              {isLate(a, today()) && <Badge tone="bad">Atrasada</Badge>}
            </span>
          </Row>
        ))}
      </Section>
      {findingsError && <ErrorText>Os achados podem estar desatualizados. {findingsError}</ErrorText>}
    </>
  );
}

const Section = ({ title, empty, more, children }: { title: string; empty: string; more: { label: string; to: string }; children: ReactNode[] }) => (
  <section className={card}>
    <h3 className="font-serif text-xl">{title}</h3>
    {children.length ? <ul className="mt-2">{children}</ul> : <p className="mt-2 text-muted">{empty}</p>}
    <Link to={more.to} className={moreLink}>
      {more.label}
    </Link>
  </section>
);

const Row = ({ to, children }: { to: string; children: ReactNode }) => (
  <li className="border-b border-line">
    <Link to={to} className="block min-h-11 py-3">
      {children}
    </Link>
  </li>
);

function StatusButton() {
  const { diagnostic, measurements, setStatus } = useDiagnostic();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const open = measurements.find((m) => m.situacao === 'em_andamento');

  if (diagnostic.situacao === 'concluido')
    return (
      <div className="flex flex-col items-start gap-2">
        <button
          type="button"
          className={secondaryButton}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError('');
            try {
              await saveStatus(diagnostic.id, 'em_andamento');
              setStatus('em_andamento');
            } catch (err) {
              setError(errorMessage(err));
            }
            setBusy(false);
          }}
        >
          {busy ? 'Reabrindo…' : 'Reabrir diagnóstico'}
        </button>
        {error && <ErrorText>{error}</ErrorText>}
      </div>
    );

  return (
    <>
      <button type="button" className={primaryButton} onClick={() => dialog.current?.showModal()}>
        Concluir diagnóstico
      </button>
      <ConfirmDialog
        ref={dialog}
        title="Concluir diagnóstico?"
        action="Concluir"
        busyLabel="Concluindo…"
        onConfirm={async () => {
          await saveStatus(diagnostic.id, 'concluido');
          dialog.current?.close();
          setStatus('concluido');
        }}
      >
        {open && <p className="font-medium">A medição “{open.nome}” ainda está em andamento.</p>}
        <p>Achados e ações continuam editáveis. Você pode reabrir quando quiser.</p>
      </ConfirmDialog>
    </>
  );
}
