import { ChevronRight } from 'lucide-react';
import { useRef, type ReactNode, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Badge, Bar, ErrorText, LevelBadge, LinkRow, LoadError, Loading, Panel, primaryButton, StatusBadge, textAction } from '../components/ui';
import { formatDate, today } from '../lib/dates';
import { finishDiagnostic, statusOf } from '../lib/diagnostics';
import { isLate, nextActions, topFindings } from '../lib/findings';
import { measurementResult, type Measurement } from '../lib/measurements';
import { AREAS, formatAreaGrade, formatGrade, type Area } from '../lib/radar';
import { useDiagnostic } from './DiagnosticLayout';

const card = 'rounded-2xl border border-line bg-white p-4';

export function Overview() {
  const { diagnostic, measurement, saving } = useDiagnostic();
  const base = `/diagnosticos/${diagnostic.id}`;
  const result = measurement && measurementResult(measurement, diagnostic.peso_consultor);
  const dialog = useRef<HTMLDialogElement>(null);
  const finish = measurement?.situacao === 'em_andamento' && (
    <button type="button" className={`${primaryButton} max-md:w-full`} disabled={saving} onClick={() => dialog.current?.showModal()}>
      {saving ? 'Salvando respostas…' : 'Concluir diagnóstico'}
    </button>
  );
  return (
    <>
      <div className="mb-4 flex min-h-11 items-center gap-3 md:mb-6">
        <h2 className="font-serif text-3xl md:text-4xl">Visão geral</h2>
        <StatusBadge status={statusOf(measurement)} />
        <div className="ml-auto hidden md:block">{finish}</div>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="contents lg:flex lg:flex-col lg:gap-4">
          {result ? (
            <Score result={result} next={measurement.situacao === 'em_andamento' ? result.areas.find((a) => a.answered < a.total)?.area : undefined} />
          ) : (
            <section className={card}>
              <p className="mb-4">O Radar ainda não foi respondido.</p>
              <Link to={`${base}/radar`} className={primaryButton}>
                Começar o Radar
              </Link>
            </section>
          )}
          <div className="flex flex-col gap-4 max-lg:order-last">
            <FindingsSummary />
          </div>
        </div>
        {result && <Areas areas={result.areas} />}
      </div>
      <div className="mt-6 md:hidden">{finish}</div>
      {measurement && <FinishDialog ref={dialog} measurement={measurement} />}
    </>
  );
}

type Result = ReturnType<typeof measurementResult>;

/** `next`: a primeira área com pergunta em branco. */
function Score({ result, next }: { result: Result; next?: Area }) {
  const { diagnostic } = useDiagnostic();
  return (
    <section className="rounded-2xl bg-ink p-5 text-white" aria-label="Nota geral">
      <div className="flex min-h-7 items-center justify-between gap-3">
        <p className="text-white/70">Nota geral</p>
        <LevelBadge grade={result.overall} />
      </div>
      <p className={`font-serif ${result.overall === null ? 'my-3 text-3xl' : 'my-1 text-6xl'}`}>{formatGrade(result.overall)}</p>
      <Bar value={result.answered / result.total} dark />
      <div className="-mb-2 flex min-h-11 items-center justify-between gap-3 text-sm">
        <p className="text-white/70">
          {result.answered} de {result.total} respondidas
        </p>
        {next && (
          <Link to={`/diagnosticos/${diagnostic.id}/areas/${next}`} className="inline-flex min-h-11 items-center gap-1 font-medium hover:underline">
            Continuar
            <ChevronRight size={17} aria-hidden="true" />
          </Link>
        )}
      </div>
    </section>
  );
}

function Areas({ areas }: { areas: Result['areas'] }) {
  const { diagnostic } = useDiagnostic();
  return (
    <section className={`${card} pb-2`} aria-label="Áreas">
      <h3 className="mb-1 font-serif text-xl">Áreas</h3>
      <ul>
        {areas.map((a) => (
          <li key={a.area}>
            <Link to={`/diagnosticos/${diagnostic.id}/areas/${a.area}`} className="block min-h-11 py-2.5 hover:text-accent-ink">
              <span className="mb-1.5 flex items-baseline justify-between gap-3">
                <span>
                  {AREAS[a.area]}
                  {a.answered < a.total && <span className="ml-2 text-sm text-muted">{a.total - a.answered} sem resposta</span>}
                </span>
                <span className={a.grade === null ? 'text-sm text-muted' : 'font-semibold'}>{formatAreaGrade(a)}</span>
              </span>
              <Bar value={(a.grade ?? 0) / 10} />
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
      <Section title="Principais problemas" empty={findings.length ? 'Todos os problemas estão resolvidos.' : 'Nenhum problema ainda.'} more={{ label: 'Ver todos os problemas', to: `${base}/achados` }}>
        {top.map((f) => (
          <Row key={f.id} to={`${base}/achados/${f.id}`}>
            <span className="block font-medium wrap-anywhere">{f.titulo}</span>
            <span className="block text-sm text-muted">
              {AREAS[f.area]} · Impacto {f.impacto} · Esforço {f.esforco}
            </span>
          </Row>
        ))}
      </Section>
      <Section title="Próximas ações" empty={actions.length ? 'Todas as ações estão concluídas.' : 'Nenhuma ação ainda.'} more={{ label: 'Ver todas as ações', to: `${base}/plano` }}>
        {next.map((a) => (
          <Row key={a.id} to={`${base}/plano?acao=${a.id}`}>
            <span className="line-clamp-3 font-medium wrap-anywhere">{a.o_que}</span>
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <span className="wrap-anywhere">{a.responsavel ?? 'Sem responsável'}</span>
              <span>{a.prazo ? formatDate(a.prazo) : 'Sem prazo'}</span>
              {isLate(a, today()) && <Badge tone="bad">Atrasada</Badge>}
            </span>
          </Row>
        ))}
      </Section>
      {findingsError && <ErrorText>Os problemas e as ações podem estar desatualizados. {findingsError}</ErrorText>}
    </>
  );
}

const Section = ({ title, empty, more, children }: { title: string; empty: string; more: { label: string; to: string }; children: ReactNode[] }) => (
  <Panel
    title={title}
    action={
      <Link to={more.to} aria-label={more.label} className={`text-sm ${textAction}`}>
        {more.label.split(' ').slice(0, 2).join(' ')}
        <ChevronRight size={17} aria-hidden="true" />
      </Link>
    }
  >
    {children.length ? <ul className="divide-y divide-line overflow-hidden rounded-b-2xl border-t border-line">{children}</ul> : <p className="px-4 pb-4 text-muted">{empty}</p>}
  </Panel>
);

const Row = ({ to, children }: { to: string; children: ReactNode }) => (
  <li>
    <LinkRow to={to}>{children}</LinkRow>
  </li>
);

function FinishDialog({ ref, measurement }: { ref: RefObject<HTMLDialogElement | null>; measurement: Measurement }) {
  const { diagnostic, reload } = useDiagnostic();
  const missing = measurement.respostas.filter((q) => !q.resposta).length;
  return (
    <ConfirmDialog
      ref={ref}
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
      <p>Observações, problemas e ações continuam editáveis.</p>
    </ConfirmDialog>
  );
}
