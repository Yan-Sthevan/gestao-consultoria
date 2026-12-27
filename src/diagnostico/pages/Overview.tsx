import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DeleteDiagnostic } from '../components/DeleteDiagnostic';
import { Badge, ErrorText, LevelBadge, LoadError, Loading, primaryButton, StatusBadge } from '../components/ui';
import { formatDate, today } from '../lib/dates';
import { finishDiagnostic, statusOf } from '../lib/diagnostics';
import { isLate, nextActions, plural, topFindings } from '../lib/findings';
import { measurementResult, type Measurement } from '../lib/measurements';
import { AREAS, formatGrade } from '../lib/radar';
import { useDiagnostic } from './DiagnosticLayout';

const card = 'rounded-2xl border border-line bg-white p-4';
const moreLink = 'inline-flex min-h-11 items-center text-accent-ink underline';

export function Overview() {
  const { measurement } = useDiagnostic();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Visão geral</h2>
        <StatusBadge status={statusOf(measurement)} />
      </div>
      <Grades />
      <FindingsSummary />
      {measurement?.situacao === 'em_andamento' && <FinishButton measurement={measurement} />}
      <DeleteDiagnostic />
    </div>
  );
}

function Grades() {
  const { diagnostic, measurement } = useDiagnostic();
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
      <p className="mt-2 font-medium">{missing ? `${plural(missing, 'pergunta', 'perguntas')} sem resposta` : 'Todas as perguntas respondidas'}</p>
      <ul className="mt-3">
        {result.areas.map((a) => (
          <li key={a.area} className="border-t border-line">
            <Link to={`${base}/areas/${a.area}`} className="flex min-h-12 items-center justify-between gap-3 py-1.5">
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
  const { diagnostic, findings, actions, findingsError, reloadFindings } = useDiagnostic();
  if (!findings || !actions) return findingsError ? <LoadError message={findingsError} retry={reloadFindings} /> : <Loading />;

  const base = `/diagnosticos/${diagnostic.id}`;
  const top = topFindings(findings);
  const next = nextActions(actions);
  return (
    <>
      <Section title="Principais achados" empty={findings.length ? 'Todos os achados estão resolvidos.' : 'Nenhum achado ainda.'} more={{ label: 'Ver achados', to: `${base}/achados` }}>
        {top.map((f) => (
          <Row key={f.id} to={`${base}/achados/${f.id}`}>
            <span className="block font-medium wrap-anywhere">{f.titulo}</span>
            <span className="block text-sm text-muted">
              {AREAS[f.area]} · Impacto {f.impacto} · Esforço {f.esforco}
            </span>
          </Row>
        ))}
      </Section>
      <Section title="Próximas ações" empty={actions.length ? 'Todas as ações estão concluídas.' : 'Nenhuma ação ainda.'} more={{ label: 'Ver plano de ação', to: `${base}/plano` }}>
        {next.map((a) => (
          <Row key={a.id} to={a.achado_id ? `${base}/achados/${a.achado_id}` : `${base}/plano`}>
            <span className="line-clamp-3 font-medium wrap-anywhere">{a.o_que}</span>
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <span className="wrap-anywhere">{a.responsavel ?? 'Sem responsável'}</span>
              <span>{a.prazo ? formatDate(a.prazo) : 'Sem prazo'}</span>
              {isLate(a, today()) && <Badge tone="bad">Atrasada</Badge>}
            </span>
          </Row>
        ))}
      </Section>
      {findingsError && <ErrorText>Os achados e as ações podem estar desatualizados. {findingsError}</ErrorText>}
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

function FinishButton({ measurement }: { measurement: Measurement }) {
  const { diagnostic, saving, reload } = useDiagnostic();
  const dialog = useRef<HTMLDialogElement>(null);
  const missing = measurement.respostas.filter((q) => !q.resposta).length;
  return (
    <>
      <button type="button" className={`${primaryButton} self-start`} disabled={saving} onClick={() => dialog.current?.showModal()}>
        {saving ? 'Salvando respostas…' : 'Concluir diagnóstico'}
      </button>
      <ConfirmDialog
        ref={dialog}
        title="Concluir diagnóstico?"
        action="Concluir"
        busyLabel="Concluindo…"
        onConfirm={async () => {
          await finishDiagnostic(diagnostic.id, measurement.id);
          reload();
        }}
      >
        {missing > 0 && <p className="font-medium">{missing === 1 ? 'Falta responder 1 pergunta.' : `Faltam responder ${missing} perguntas.`}</p>}
        <p>As respostas e a nota ficam travadas. Não é possível reabrir.</p>
        <p>Observações, achados e ações continuam editáveis.</p>
      </ConfirmDialog>
    </>
  );
}
