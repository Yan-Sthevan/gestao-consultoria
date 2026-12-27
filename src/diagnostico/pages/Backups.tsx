import { ChevronDown, Download } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BackLink, dangerButton, ErrorText, field, LoadError, Loading, panel, primaryButton, secondaryButton, textAction } from '../components/ui';
import {
  companiesIn,
  createBackup,
  loadBackups,
  missingIn,
  readBackup,
  removeCompanyFromBackups,
  restoreDiagnostic,
  type Backup,
  type BackupItem,
  type BackupList,
} from '../lib/backups';
import { formatDate, formatDateTime, today } from '../lib/dates';
import { TYPES } from '../lib/diagnostics';
import { downloadFile } from '../lib/download';
import { errorMessage } from '../lib/errors';
import { plural } from '../lib/findings';

type Restored = { item: BackupItem; missingPhotos: number };

export function Backups() {
  const [list, setList] = useState<BackupList | null>(null);
  const [error, setError] = useState('');
  /** Qual operação está em curso. Uma por vez. */
  const [busy, setBusy] = useState('');
  const [restored, setRestored] = useState<Restored | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      setList(await loadBackups());
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);
  useEffect(() => void load(), [load]);

  const run = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    setRestored(null);
    let failure = '';
    try {
      await action();
    } catch (err) {
      failure = errorMessage(err);
    }
    // Mesmo com erro: a operação pode ter chegado ao banco e só a resposta ter se perdido.
    if (!key.startsWith('baixar')) await load();
    if (failure) setError(failure);
    setBusy('');
  };

  const download = (backup: Backup) =>
    run(`baixar ${backup.id}`, async () => {
      setError('');
      downloadFile(`copia-diagnostico-${today(new Date(backup.criado_em))}.json`, 'application/json', await readBackup(backup.id));
    });

  const restore = (backup: Backup, item: BackupItem) =>
    run(`restaurar ${item.id}`, async () => {
      setRestored({ item, missingPhotos: await restoreDiagnostic(backup.id, item.id) });
    });

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <BackLink to="/">Todas as empresas</BackLink>
      <h1 className="font-serif text-3xl md:text-4xl">Cópias de segurança</h1>
      <p className="text-muted">Uma cópia automática toda segunda-feira. Ficam as 12 mais recentes. As fotos não entram.</p>
      <button type="button" className={`${primaryButton} self-start`} disabled={!!busy || !list} onClick={() => run('guardar', createBackup)}>
        {busy === 'guardar' ? 'Guardando…' : 'Guardar agora'}
      </button>
      {restored && (
        <div role="status" className="rounded-2xl border border-line bg-white p-4">
          <p className="font-medium wrap-anywhere">
            Restaurado: {restored.item.cliente_nome}, {itemName(restored.item)}
          </p>
          {restored.missingPhotos > 0 && <p>{plural(restored.missingPhotos, 'foto não voltou', 'fotos não voltaram')}, porque o arquivo foi apagado.</p>}
          <Link to={`/diagnosticos/${restored.item.id}`} className="inline-flex min-h-11 items-center text-accent-ink underline">
            Abrir diagnóstico
          </Link>
        </div>
      )}
      {!list && !error && <Loading />}
      {!list && error && <LoadError message={error} retry={load} />}
      {list && error && <ErrorText>{error}</ErrorText>}
      {list?.backups.length === 0 && <p className="py-6 text-center text-muted">Nenhuma cópia ainda.</p>}
      {!!list?.backups.length && (
        <ul className={`divide-y divide-line ${panel}`}>
          {list.backups.map((b) => (
            <li key={b.id}>
              <BackupCard backup={b} existing={list.existing} busy={busy} onDownload={() => download(b)} onRestore={(item) => restore(b, item)} />
            </li>
          ))}
        </ul>
      )}
      {!!list?.backups.length && <Removal backups={list.backups} onDone={load} />}
    </div>
  );
}

const itemName = (item: BackupItem) => item.nome ?? TYPES[item.tipo].label;

interface CardProps {
  backup: Backup;
  existing: Set<string>;
  busy: string;
  onDownload: () => void;
  onRestore: (item: BackupItem) => void;
}

function BackupCard({ backup, existing, busy, onDownload, onRestore }: CardProps) {
  const [open, setOpen] = useState(false);
  const missing = missingIn(backup, existing);
  return (
    <article className="px-4 pt-3 pb-1">
      <h2 className="font-semibold">{formatDateTime(backup.criado_em)}</h2>
      <p className="text-sm text-muted">
        {backup.origem === 'semanal' ? 'Automática' : 'Feita por você'} · {plural(backup.resumo.length, 'diagnóstico', 'diagnósticos')}
      </p>
      {missing.length > 0 && <p className="mt-1 font-medium">{plural(missing.length, 'pode ser restaurado', 'podem ser restaurados')}</p>}
      <div className="flex flex-wrap gap-x-5">
        <button type="button" className={textAction} aria-expanded={open} onClick={() => setOpen(!open)}>
          <ChevronDown size={18} aria-hidden="true" className={open ? 'rotate-180' : ''} />
          {open ? 'Fechar lista' : 'Ver diagnósticos'}
        </button>
        <button type="button" className={textAction} disabled={!!busy} onClick={onDownload}>
          <Download size={17} aria-hidden="true" />
          {busy === `baixar ${backup.id}` ? 'Baixando…' : 'Baixar'}
        </button>
      </div>
      {open && (
        <ul className="mt-1">
          {[...missing, ...backup.resumo.filter((d) => existing.has(d.id))].map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 border-t border-line py-3">
              <span className="min-w-0">
                <span className="block font-medium wrap-anywhere">{d.cliente_nome}</span>
                <span className="block text-sm text-muted wrap-anywhere">
                  {itemName(d)} · {formatDate(d.data)}
                </span>
              </span>
              {existing.has(d.id) ? (
                <span className="shrink-0 text-sm text-muted">Existe hoje</span>
              ) : (
                <button type="button" className={`${secondaryButton} shrink-0`} disabled={!!busy} onClick={() => onRestore(d)}>
                  {busy === `restaurar ${d.id}` ? 'Restaurando…' : 'Restaurar'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

/** Para um pedido de exclusão definitiva, inclusive de empresa que já não tem diagnósticos. */
function Removal({ backups, onDone }: { backups: Backup[]; onDone: () => Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [chosen, setChosen] = useState('');
  const companies = companiesIn(backups);
  const company = companies.find((c) => c.id === chosen);
  return (
    <section className="mt-4 rounded-2xl border border-line bg-white p-4">
      <h2 className="mb-2 font-serif text-xl">Apagar uma empresa das cópias</h2>
      <div className="flex flex-col items-start gap-3">
        <select aria-label="Empresa" className={field} value={company?.id ?? ''} onChange={(e) => setChosen(e.target.value)}>
          <option value="">Escolha a empresa</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button type="button" className={dangerButton} disabled={!company} onClick={() => dialog.current?.showModal()}>
          Apagar das cópias
        </button>
      </div>
      <ConfirmDialog
        ref={dialog}
        title="Apagar das cópias?"
        action="Apagar"
        busyLabel="Apagando…"
        onConfirm={async () => {
          await removeCompanyFromBackups(company!.id);
          dialog.current?.close();
          setChosen('');
          await onDone();
        }}
      >
        <p className="font-medium wrap-anywhere">{company?.name}</p>
        <p>Sai de todas as cópias, sem volta. Os diagnósticos que existem hoje não são apagados.</p>
      </ConfirmDialog>
    </section>
  );
}
