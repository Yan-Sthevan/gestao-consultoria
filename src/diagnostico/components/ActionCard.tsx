import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDate, today } from '../lib/dates';
import { ACTION_STATUSES, deleteAction, describeEvidence, isLate, updateAction, type Action } from '../lib/findings';
import { useDiagnostic } from '../pages/DiagnosticLayout';
import { ActionForm } from './ActionForm';
import { ConfirmDialog } from './ConfirmDialog';
import { StatusSelect } from './StatusSelect';
import { Badge, dangerLink, secondaryButton } from './ui';

/** `showOrigin`: de onde a ação veio, quando ela aparece fora do achado. */
export function ActionCard({ action, showOrigin }: { action: Action; showOrigin?: boolean }) {
  const { reloadFindings } = useDiagnostic();
  const [editing, setEditing] = useState(false);
  const removal = useRef<HTMLDialogElement>(null);

  if (editing)
    return (
      <ActionForm
        action={action}
        onCancel={() => setEditing(false)}
        onSaved={async () => {
          await reloadFindings();
          setEditing(false);
        }}
      />
    );

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
      <div>
        <h3 className="font-medium whitespace-pre-wrap wrap-anywhere">{action.o_que}</h3>
        <p className="mt-1 whitespace-pre-wrap text-muted wrap-anywhere">{action.por_que}</p>
      </div>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="wrap-anywhere">{action.responsavel ?? 'Sem responsável'}</span>
        <span>{action.prazo ? formatDate(action.prazo) : 'Sem prazo'}</span>
        {isLate(action, today()) && <Badge tone="bad">Atrasada</Badge>}
      </p>
      {showOrigin && <Origin action={action} />}
      <StatusSelect
        label="Status"
        options={ACTION_STATUSES}
        value={action.situacao}
        subject={action.o_que}
        save={async (situacao) => {
          await updateAction(action.id, { situacao });
          await reloadFindings();
        }}
      />
      <div className="flex gap-3">
        <button type="button" className={secondaryButton} onClick={() => setEditing(true)}>
          Editar
        </button>
        <button type="button" className={dangerLink} onClick={() => removal.current?.showModal()}>
          Excluir
        </button>
      </div>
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
    return finding ? <OriginLink to={`${base}/achados/${finding.id}`} text={`Achado: ${finding.titulo}`} /> : null;
  }
  const { origin, text, area, review } = describeEvidence(action, measurements);
  // O motivo sugerido já traz o texto da origem: não repete.
  const short = action.observacao_id ? 'Ver observação' : 'Ver pergunta no Radar';
  return (
    <div>
      <OriginLink to={action.observacao_id ? `${base}/observacoes` : area ? `${base}/areas/${area}` : `${base}/radar`} text={action.por_que.includes(text.slice(0, 900)) ? short : `${origin}. ${text}`} />
      {review && <p className="text-sm font-medium text-warn">A resposta mudou. Revise se esta ação ainda vale.</p>}
    </div>
  );
}

const OriginLink = ({ to, text }: { to: string; text: string }) => (
  <Link to={to} className="flex min-h-11 items-center text-accent-ink underline wrap-anywhere">
    <span className="line-clamp-3">{text}</span>
  </Link>
);
