import { useState, type FormEvent } from 'react';
import { errorMessage } from '../lib/errors';
import { ACTION_STATUSES, createAction, updateAction, type Action, type ActionOrigin, type ActionStatus } from '../lib/findings';
import { useUnsavedWarning } from '../lib/useUnsavedWarning';
import { ErrorText, field, primaryButton, secondaryButton } from './ui';

interface Props {
  /** Sem ação, o formulário cria uma nova a partir desta origem. */
  action?: Action;
  origin?: ActionOrigin;
  /** Sugestão para o "por quê" de uma ação nova. */
  reason?: string;
  /** Motivo para ainda não poder salvar. */
  blocked?: string;
  /** Sem moldura, para ficar dentro de outro cartão. */
  plain?: boolean;
  onSaved: (status: ActionStatus) => void;
  onCancel: () => void;
}

export function ActionForm({ action, origin, reason = '', blocked, plain, onSaved, onCancel }: Props) {
  // Fixo durante a vida do formulário: repetir o envio não duplica.
  const [id] = useState(() => action?.id ?? crypto.randomUUID());
  const [what, setWhat] = useState(action?.o_que ?? '');
  // Nulo até ser editado: a sugestão acompanha a origem, se ela for trocada.
  const [typedWhy, setWhy] = useState<string | null>(null);
  const why = typedWhy ?? action?.por_que ?? reason;
  const [owner, setOwner] = useState(action?.responsavel ?? '');
  const [due, setDue] = useState(action?.prazo ?? '');
  const [status, setStatus] = useState<ActionStatus>(action?.situacao ?? 'a_fazer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useUnsavedWarning(busy || what !== (action?.o_que ?? '') || why !== (action?.por_que ?? reason));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (blocked) return setError(blocked);
    if (!what.trim() || !why.trim()) return setError('Preencha o que fazer e por quê.');
    setBusy(true);
    setError('');
    const fields = { o_que: what.trim(), por_que: why.trim(), responsavel: owner.trim() || null, prazo: due || null, situacao: status };
    try {
      await (action ? updateAction(id, fields) : createAction(id, origin!, fields));
      onSaved(status);
    } catch (err) {
      setError(`Nada foi perdido: confira e salve de novo. ${errorMessage(err)}`);
      setBusy(false);
    }
  };

  return (
    <form className={`flex flex-col gap-4 ${plain ? '' : 'rounded-2xl border border-line bg-white p-4'}`} onSubmit={submit}>
      <label className="flex flex-col gap-1.5 font-medium">
        O que fazer
        <textarea className={`${field} py-2.5 font-normal`} rows={2} required maxLength={1000} value={what} onChange={(e) => setWhat(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5 font-medium">
        Por quê
        <textarea className={`${field} py-2.5 font-normal`} rows={2} required maxLength={1000} value={why} onChange={(e) => setWhy(e.target.value)} />
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5 font-medium">
          Responsável
          <input className={`${field} font-normal`} maxLength={120} autoComplete="off" value={owner} onChange={(e) => setOwner(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5 font-medium">
          Prazo
          <input type="date" className={`${field} font-normal`} max="2100-12-31" value={due} onChange={(e) => setDue(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5 font-medium">
          Status
          <select className={`${field} font-normal`} value={status} onChange={(e) => setStatus(e.target.value as ActionStatus)}>
            {Object.entries(ACTION_STATUSES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <ErrorText>{error}</ErrorText>}
      <div className="flex flex-wrap gap-3">
        <button className={primaryButton} disabled={busy}>
          {busy ? 'Salvando…' : action ? 'Salvar' : 'Criar ação'}
        </button>
        <button type="button" className={secondaryButton} disabled={busy} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
