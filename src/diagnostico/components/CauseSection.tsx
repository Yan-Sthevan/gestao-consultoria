import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useRef, useState, type FormEvent } from 'react';
import { addCause, CATEGORY_IDS, CAUSE_CATEGORIES, CAUSE_LENGTH, CAUSES_PER_CATEGORY, causesOf, deleteCause, updateCause, type Cause, type CauseCategory } from '../lib/causes';
import { errorMessage } from '../lib/errors';
import { updateFinding, type Finding } from '../lib/findings';
import { useUnsavedWarning } from '../lib/useUnsavedWarning';
import { useDiagnostic } from '../pages/DiagnosticLayout';
import { ActionForm } from './ActionForm';
import { ConfirmDialog } from './ConfirmDialog';
import { Fishbone } from './Fishbone';
import { menuItem, MoreMenu } from './MoreMenu';
import { ErrorText, field, Panel, primaryButton, secondaryButton, textAction } from './ui';

/** Causas possíveis de um problema, por categoria. Cada uma pode gerar ações. */
export function CauseSection({ finding }: { finding: Finding }) {
  const { diagnostic, reloadFindings } = useDiagnostic();
  /** Categoria com o formulário de nova causa aberto, a causa em edição, ou `acao:` e a causa que vai ganhar uma ação. */
  const [open, setOpen] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [chosen, setChosen] = useState<Cause>();
  const replace = useRef<HTMLDialogElement>(null);
  const causes = finding.causas_possiveis;

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await task();
      await reloadFindings();
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
  };
  const setMain = (cause: Cause | null) => updateFinding(finding.id, { causa: cause?.texto ?? null });
  const choose = (cause: Cause) => {
    if (!finding.causa) return void run(() => setMain(cause));
    setChosen(cause);
    replace.current?.showModal();
  };

  return (
    <Panel title="Causas possíveis">
      {causes.length > 0 && (
        <div className="hidden border-t border-line p-5 lg:block">
          <Fishbone title={finding.titulo} causes={causes} className="mx-auto max-w-5xl" />
        </div>
      )}
      {error && (
        <div className="px-4 pb-4">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
      <div className="grid lg:grid-cols-3">
        {CATEGORY_IDS.map((id) => {
          const list = causesOf(causes, id);
          const name = CAUSE_CATEGORIES[id];
          return (
            <section key={id} aria-label={name} className="border-t border-line py-1 pr-1.5 pl-4">
              <div className="flex min-h-11 items-center justify-between">
                <h4 className="font-semibold">{name}</h4>
                {open !== id &&
                  (list.length < CAUSES_PER_CATEGORY ? (
                    <button type="button" aria-label={`Adicionar causa em ${name}`} className="grid size-11 place-items-center rounded-xl text-accent-ink hover:bg-paper" onClick={() => setOpen(id)}>
                      <Plus size={20} aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="pr-3 text-sm text-muted">Limite de {CAUSES_PER_CATEGORY}</span>
                  ))}
              </div>
              <ul>
                {list.map((cause) =>
                  open === cause.id ? (
                    <li key={cause.id}>
                      <CauseForm finding={finding} category={id} cause={cause} onClose={() => setOpen('')} />
                    </li>
                  ) : (
                    <li key={cause.id}>
                      <div className="flex items-start gap-1">
                        <div className="min-w-0 flex-1 pt-2.5">
                          <p className="wrap-anywhere">{cause.texto}</p>
                          {finding.causa === cause.texto && <p className="text-sm font-medium text-muted">Causa principal</p>}
                        </div>
                        <MoreMenu>
                          {finding.causa === cause.texto ? (
                            <button type="button" className={menuItem} disabled={busy} onClick={() => run(() => setMain(null))}>
                              Desmarcar causa principal
                            </button>
                          ) : (
                            <button type="button" className={menuItem} disabled={busy} onClick={() => choose(cause)}>
                              Usar como causa principal
                            </button>
                          )}
                          <button type="button" className={menuItem} onClick={() => setOpen(cause.id)}>
                            Editar causa
                          </button>
                          <button type="button" className={`${menuItem} text-bad`} disabled={busy} onClick={() => run(() => deleteCause(cause.id))}>
                            Excluir causa
                          </button>
                        </MoreMenu>
                      </div>
                      {finding.acoes
                        .filter((a) => a.causa_id === cause.id)
                        .map((a) => (
                          <Link key={a.id} to={`/diagnosticos/${diagnostic.id}/plano?acao=${a.id}`} className="flex min-h-11 items-center pr-2.5 text-accent-ink underline wrap-anywhere">
                            <span className="line-clamp-2">Ação: {a.o_que}</span>
                          </Link>
                        ))}
                      {open === `acao:${cause.id}` ? (
                        <div className="pt-1 pr-2.5 pb-3">
                          <ActionForm
                            plain
                            origin={{ type: 'achado', id: finding.id }}
                            finding={finding}
                            causeId={cause.id}
                            onCancel={() => setOpen('')}
                            onSaved={async () => {
                              await reloadFindings();
                              setOpen('');
                            }}
                          />
                        </div>
                      ) : (
                        <button type="button" className={`${textAction} text-sm`} onClick={() => setOpen(`acao:${cause.id}`)}>
                          <Plus size={16} aria-hidden="true" />
                          Criar ação
                        </button>
                      )}
                    </li>
                  ),
                )}
              </ul>
              {open === id && <CauseForm finding={finding} category={id} onClose={() => setOpen('')} />}
            </section>
          );
        })}
      </div>
      <ConfirmDialog
        ref={replace}
        title="Trocar a causa principal?"
        action="Trocar"
        busyLabel="Trocando…"
        onConfirm={async () => {
          await setMain(chosen!);
          await reloadFindings();
          replace.current?.close();
        }}
      >
        <p className="wrap-anywhere">
          <span className="block text-sm text-muted">Hoje</span>
          {finding.causa}
        </p>
        <p className="wrap-anywhere">
          <span className="block text-sm text-muted">Nova</span>
          {chosen?.texto}
        </p>
      </ConfirmDialog>
    </Panel>
  );
}

function CauseForm({ finding, category, cause, onClose }: { finding: Finding; category: CauseCategory; cause?: Cause; onClose: () => void }) {
  const { reloadFindings } = useDiagnostic();
  const [id] = useState(() => crypto.randomUUID());
  const [text, setText] = useState(cause?.texto ?? '');
  const [target, setTarget] = useState(category);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useUnsavedWarning(busy || text !== (cause?.texto ?? ''));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const texto = text.trim();
    if (busy || !texto) return;
    if (target !== category && causesOf(finding.causas_possiveis, target).length >= CAUSES_PER_CATEGORY)
      return setError(`${CAUSE_CATEGORIES[target]} já tem ${CAUSES_PER_CATEGORY} causas.`);
    setBusy(true);
    setError('');
    try {
      if (cause) await updateCause(cause.id, { texto, categoria: target });
      else await addCause(id, finding.id, { texto, categoria: target });
      await reloadFindings();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form className="flex flex-col gap-3 pt-1 pr-2.5 pb-3" onSubmit={submit}>
      <label className="flex flex-col gap-1.5 font-medium">
        Causa
        <textarea className={`${field} py-2.5 font-normal`} rows={2} required maxLength={CAUSE_LENGTH} autoFocus value={text} onChange={(e) => setText(e.target.value.replace(/\n/g, ' '))} />
      </label>
      {cause && (
        <label className="flex flex-col gap-1.5 font-medium">
          Categoria
          <select className={`${field} font-normal`} value={target} onChange={(e) => setTarget(e.target.value as CauseCategory)}>
            {CATEGORY_IDS.map((c) => (
              <option key={c} value={c}>
                {CAUSE_CATEGORIES[c]}
              </option>
            ))}
          </select>
        </label>
      )}
      {error && <ErrorText>{error}</ErrorText>}
      <div className="flex flex-wrap gap-3">
        <button className={primaryButton} disabled={busy}>
          {busy ? 'Salvando…' : cause ? 'Salvar' : 'Adicionar'}
        </button>
        <button type="button" className={secondaryButton} disabled={busy} onClick={onClose}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
