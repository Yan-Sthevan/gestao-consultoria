import { Check, ChevronDown } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDate, today } from '../lib/dates';
import { ACTION_STATUSES, causeOf, deleteAction, describeEvidence, isLate, updateAction, type Action, type ActionStatus } from '../lib/findings';
import { useStatusSave } from '../lib/useStatusSave';
import { useDiagnostic } from '../pages/DiagnosticLayout';
import { ActionForm } from './ActionForm';
import { ConfirmDialog } from './ConfirmDialog';
import { StatusSelect } from './StatusSelect';
import { Badge, dangerLink, ErrorText, secondaryButton } from './ui';

interface Props {
  action: Action;
  /** No plano: mostra de onde a ação veio. O status já está na aba. */
  inPlan?: boolean;
  initiallyOpen?: boolean;
}

/** Uma linha: o círculo conclui, o texto abre os detalhes. */
export function ActionRow({ action, inPlan, initiallyOpen = false }: Props) {
  const { measurements, findings, reloadFindings } = useDiagnostic();
  const finding = findings?.find((f) => f.id === action.achado_id);
  const [open, setOpen] = useState(initiallyOpen);
  const [editing, setEditing] = useState(false);
  const removal = useRef<HTMLDialogElement>(null);
  const details = useId();
  const save = async (situacao: ActionStatus) => {
    await updateAction(action.id, { situacao });
    await reloadFindings();
  };
  const { pending, error, change } = useStatusSave(action.o_que, save);

  if (editing)
    return (
      <div className="p-4">
        <ActionForm
          plain
          action={action}
          finding={finding}
          onCancel={() => setEditing(false)}
          onSaved={async () => {
            await reloadFindings();
            setEditing(false);
          }}
        />
      </div>
    );

  const done = (pending ?? action.situacao) === 'concluida';
  const cause = causeOf(action, finding)?.texto;
  const review = !action.achado_id && describeEvidence(action, measurements).review;
  return (
    <article className="px-2 py-1.5">
      <div className="flex items-start">
        <button
          type="button"
          aria-label={done ? 'Reabrir ação' : 'Concluir ação'}
          title={done ? 'Reabrir ação' : 'Concluir ação'}
          disabled={pending !== null}
          className="group grid size-11 shrink-0 place-items-center"
          onClick={() => change(done ? 'a_fazer' : 'concluida')}
        >
          <span className={`grid size-6 place-items-center rounded-full border-2 ${done ? 'border-ok bg-ok text-white' : 'border-field text-transparent group-hover:border-ok group-hover:text-ok'}`}>
            <Check size={15} strokeWidth={3} aria-hidden="true" />
          </span>
        </button>
        <h3 className="min-w-0 flex-1">
          <button type="button" aria-expanded={open} aria-controls={details} className="flex min-h-11 w-full items-start gap-2 py-2.5 pr-1 pl-1 text-left" onClick={() => setOpen(!open)}>
            <span className="min-w-0 flex-1">
              <span className={`block font-medium whitespace-pre-wrap wrap-anywhere ${done ? 'text-muted' : ''}`}>{action.o_que}</span>
              <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-normal text-muted">
                {!inPlan && <span>{ACTION_STATUSES[action.situacao]}</span>}
                <span className="wrap-anywhere">{action.responsavel ?? 'Sem responsável'}</span>
                <span>{action.prazo ? formatDate(action.prazo) : 'Sem prazo'}</span>
                {isLate(action, today()) && <Badge tone="bad">Atrasada</Badge>}
              </span>
            </span>
            <ChevronDown size={18} aria-hidden="true" className={`mt-0.5 shrink-0 text-field ${open ? 'rotate-180' : ''}`} />
          </button>
        </h3>
      </div>
      {error && <ErrorText>Status não salvo. {error}</ErrorText>}
      {review && <p className="pr-2 pb-2 pl-12 text-sm font-medium text-warn">A resposta mudou. Revise se esta ação ainda vale.</p>}
      {open && (
        <div id={details} className="flex flex-col gap-3 pr-2 pb-3 pl-12">
          <p className="whitespace-pre-wrap text-muted wrap-anywhere">{action.por_que}</p>
          {/* O motivo sugerido já traz a causa: não repete. */}
          {cause && !action.por_que.includes(cause) && <p className="text-muted wrap-anywhere">Causa: {cause}</p>}
          {inPlan && <Origin action={action} />}
          <StatusSelect label="Status" options={ACTION_STATUSES} value={action.situacao} subject={action.o_que} save={save} />
          <div className="flex gap-1">
            <button type="button" className={secondaryButton} onClick={() => setEditing(true)}>
              Editar
            </button>
            <button type="button" className={dangerLink} onClick={() => removal.current?.showModal()}>
              Excluir
            </button>
          </div>
        </div>
      )}
      <ConfirmDialog
        ref={removal}
        title="Excluir ação?"
        action="Excluir"
        busyLabel="Excluindo…"
        onConfirm={async () => {
          await deleteAction(action.id);
          await reloadFindings();
          removal.current?.close();
        }}
      >
        <p>Não é possível desfazer.</p>
      </ConfirmDialog>
    </article>
  );
}

function Origin({ action }: { action: Action }) {
  const { diagnostic, measurements, findings } = useDiagnostic();
  const base = `/diagnosticos/${diagnostic.id}`;
  if (action.achado_id) {
    const finding = findings?.find((f) => f.id === action.achado_id);
    return finding ? <OriginLink to={`${base}/achados/${finding.id}`} text={`Problema: ${finding.titulo}`} /> : null;
  }
  const { origin, text, area } = describeEvidence(action, measurements);
  // O motivo sugerido já traz o texto da origem: não repete.
  const short = action.observacao_id ? 'Ver observação' : 'Ver pergunta no Radar';
  return (
    <OriginLink to={action.observacao_id ? `${base}/observacoes` : area ? `${base}/areas/${area}` : `${base}/radar`} text={action.por_que.includes(text.slice(0, 900)) ? short : `${origin}. ${text}`} />
  );
}

const OriginLink = ({ to, text }: { to: string; text: string }) => (
  <Link to={to} className="flex min-h-11 items-center text-accent-ink underline wrap-anywhere">
    <span className="line-clamp-3">{text}</span>
  </Link>
);
