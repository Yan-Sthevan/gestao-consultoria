import { useState, type FormEvent } from 'react';
import { errorMessage } from '../lib/errors';
import { CATEGORY_IDS, CAUSE_CATEGORIES, causesOf } from '../lib/causes';
import { ACTION_STATUSES, causeOf, createAction, updateAction, type Action, type ActionOrigin, type ActionStatus, type Finding } from '../lib/findings';
import { useUnsavedWarning } from '../lib/useUnsavedWarning';
import { ErrorText, field, primaryButton, secondaryButton } from './ui';

interface Props {
  /** Sem ação, o formulário cria uma nova a partir desta origem. */
  action?: Action;
  origin?: ActionOrigin;
  /** Problema da ação. Permite indicar a causa e sugere o "por quê". */
  finding?: Finding;
  /** Causa já escolhida em uma ação nova. */
  causeId?: string;
  /** Sugestão para o "por quê" de uma ação nova sem problema. */
  reason?: string;
  /** Motivo para ainda não poder salvar. */
  blocked?: string;
  /** Sem moldura, para ficar dentro de outro cartão. */
  plain?: boolean;
  onSaved: (status: ActionStatus) => void;
  onCancel: () => void;
}

export function ActionForm({ action, origin, finding, causeId, reason = '', blocked, plain, onSaved, onCancel }: Props) {
  // Fixo durante a vida do formulário: repetir o envio não duplica.
  const [id] = useState(() => action?.id ?? crypto.randomUUID());
  const [what, setWhat] = useState(action?.o_que ?? '');
  // Nulo até ser editado: a sugestão acompanha a origem, se ela for trocada.
  const [typedWhy, setWhy] = useState<string | null>(null);
  const [chosen, setChosen] = useState(action?.causa_id ?? causeId ?? '');
  // Se o problema for trocado, a causa do anterior deixa de valer.
  const cause = causeOf({ causa_id: chosen }, finding);
  const main = cause?.texto ?? finding?.causa;
  const suggestion = action?.por_que ?? (main ? `Causa: ${main}`.slice(0, 1000) : reason);
  const why = typedWhy ?? suggestion;
  const [owner, setOwner] = useState(action?.responsavel ?? '');
  const [due, setDue] = useState(action?.prazo ?? '');
  const [status, setStatus] = useState<ActionStatus>(action?.situacao ?? 'a_fazer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useUnsavedWarning(busy || what !== (action?.o_que ?? '') || why !== suggestion);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (blocked) return setError(blocked);
    if (!what.trim() || !why.trim()) return setError('Preencha o que fazer e por quê.');
    setBusy(true);
    setError('');
    const fields = { o_que: what.trim(), por_que: why.trim(), responsavel: owner.trim() || null, prazo: due || null, situacao: status, ...(finding && { causa_id: cause?.id ?? null }) };
    try {
      await (action ? updateAction(id, fields) : createAction(id, origin!, fields));
      onSaved(status);
    } catch (err) {
      setError(`Nada foi perdido: confira e salve de novo. ${errorMessage(err)}`);
      setBusy(false);
    }
  };

  return (
    <form className={`@container flex flex-col gap-4 ${plain ? '' : 'rounded-2xl border border-line bg-white p-4'}`} onSubmit={submit}>
      <label className="flex flex-col gap-1.5 font-medium">
        O que fazer
        <textarea className={`${field} py-2.5 font-normal`} rows={2} required maxLength={1000} value={what} onChange={(e) => setWhat(e.target.value)} />
      </label>
      {finding && finding.causas_possiveis.length > 0 && (
        <label className="flex flex-col gap-1.5 font-medium">
          <span>
            Causa <span className="text-sm font-normal text-muted">Opcional</span>
          </span>
          <select className={`${field} font-normal`} value={cause?.id ?? ''} onChange={(e) => setChosen(e.target.value)}>
            <option value="">Nenhuma</option>
            {CATEGORY_IDS.map((id) => {
              const list = causesOf(finding.causas_possiveis, id);
              return (
                list.length > 0 && (
                  <optgroup key={id} label={CAUSE_CATEGORIES[id]}>
                    {list.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.texto}
                      </option>
                    ))}
                  </optgroup>
                )
              );
            })}
          </select>
        </label>
      )}
      <label className="flex flex-col gap-1.5 font-medium">
        Por quê
        <textarea className={`${field} py-2.5 font-normal`} rows={2} required maxLength={1000} value={why} onChange={(e) => setWhy(e.target.value)} />
      </label>
      <div className="grid gap-4 @lg:grid-cols-3">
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
