import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDate, today } from '../lib/dates';
import { ACTION_STATUSES, deleteAction, isLate, updateAction, type Action } from '../lib/findings';
import { useDiagnostic } from '../pages/DiagnosticLayout';
import { ActionForm } from './ActionForm';
import { ConfirmDialog } from './ConfirmDialog';
import { StatusSelect } from './StatusSelect';
import { Badge, dangerLink, secondaryButton } from './ui';

/** `origin`: o achado, quando a ação aparece fora dele. */
export function ActionCard({ action, origin }: { action: Action; origin?: { title: string; to: string } }) {
  const { reloadFindings } = useDiagnostic();
  const [editing, setEditing] = useState(false);
  const removal = useRef<HTMLDialogElement>(null);

  if (editing)
    return (
      <ActionForm
        findingId={action.achado_id}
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
      {origin && (
        <Link to={origin.to} className="flex min-h-11 items-center text-accent-ink underline wrap-anywhere">
          Achado: {origin.title}
        </Link>
      )}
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
