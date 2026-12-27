import { useCallback, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { dangerButton, ErrorText, field, LoadError, Loading, primaryButton } from '../components/ui';
import { countClientData, deleteClientData, downloadPhotos, loadClientData, photoPaths, type ClientData } from '../lib/clientData';
import { removeCompanyFromBackups } from '../lib/backups';
import { today } from '../lib/dates';
import { downloadFile } from '../lib/download';
import { errorMessage } from '../lib/errors';
import { exportFileName, exportHtml } from '../lib/exportHtml';
import { plural } from '../lib/findings';
import { useLoad } from '../lib/useLoad';
import { useUnsavedWarning } from '../lib/useUnsavedWarning';

export function ClientDataPage() {
  const { cliente = '' } = useParams();
  const { state, retry } = useLoad(useCallback(() => loadClientData(cliente), [cliente]));
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <Link to={`/empresas/${encodeURIComponent(cliente)}`} className="flex min-h-11 items-center self-start text-accent-ink underline">
        Voltar para a empresa
      </Link>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <LoadError message={state.message} retry={retry} />}
      {state.status === 'ready' && (state.data ? <Content data={state.data} /> : <p>Não há diagnósticos desta empresa.</p>)}
    </div>
  );
}

function Content({ data }: { data: ClientData }) {
  const count = countClientData(data);
  const items = [
    plural(count.diagnostics, 'diagnóstico', 'diagnósticos'),
    plural(count.observations, 'observação', 'observações'),
    plural(count.photos, 'foto', 'fotos'),
    plural(count.findings, 'achado', 'achados'),
    plural(count.actions, 'ação', 'ações'),
  ];
  return (
    <>
      <h1 className="font-serif text-3xl wrap-anywhere">{data.clientName}</h1>
      <section className="rounded-2xl border border-line bg-white p-4">
        <h2 className="mb-2 font-serif text-2xl">Dados do Diagnóstico</h2>
        <ul>
          {items.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
        <Export clientId={data.clientId} />
      </section>
      <Removal data={data} items={items} />
    </>
  );
}

function Export({ clientId }: { clientId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const run = async () => {
    setBusy(true);
    setError('');
    setDone('');
    try {
      // Lê de novo, para levar o que mudou desde que a tela abriu.
      const data = await loadClientData(clientId);
      if (!data) throw { code: 'PGRST116' };
      const paths = photoPaths(data.diagnostics);
      const photos = await downloadPhotos(paths);
      downloadFile(exportFileName(data.clientName, today()), 'text/html', exportHtml(data, photos));
      const missing = paths.filter((p) => !photos[p]).length;
      if (missing) setError(`O arquivo foi gerado sem ${plural(missing, 'foto', 'fotos')}. Confira a internet e exporte de novo.`);
      else setDone('Arquivo gerado. Confira os downloads do aparelho.');
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
  };

  return (
    <div className="mt-4 flex flex-col items-start gap-3">
      <button type="button" className={primaryButton} disabled={busy} onClick={run}>
        {busy ? 'Preparando…' : 'Exportar'}
      </button>
      {done && <p role="status">{done}</p>}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}

const normalize = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');

function Removal({ data, items }: { data: ClientData; items: string[] }) {
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState('');
  const [backupsToo, setBackupsToo] = useState(false);
  const [busy, setBusy] = useState(false);
  useUnsavedWarning(busy);

  return (
    <section className="rounded-2xl border border-line bg-white p-4">
      <h2 className="mb-2 font-serif text-2xl">Excluir</h2>
      <p className="mb-4">O cliente e os orçamentos dele não são afetados.</p>
      <button type="button" className={dangerButton} onClick={() => dialog.current?.showModal()}>
        Excluir dados do Diagnóstico
      </button>
      <ConfirmDialog
        ref={dialog}
        title="Excluir todos os diagnósticos desta empresa?"
        action="Excluir tudo"
        busyLabel="Excluindo…"
        disabled={normalize(typed) !== normalize(data.clientName)}
        onConfirm={async () => {
          setBusy(true);
          try {
            await deleteClientData(data.clientId);
            if (backupsToo) await removeCompanyFromBackups(data.clientId);
          } catch (err) {
            throw { code: 'P0001', message: `A exclusão não terminou, e parte dos dados pode já ter sido apagada. Tente de novo. ${errorMessage(err)}` };
          } finally {
            setBusy(false);
          }
          navigate('/', { replace: true });
        }}
      >
        <p>Serão apagados: {items.join(', ')}.</p>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={backupsToo} onChange={(e) => setBackupsToo(e.target.checked)} />
          Apagar também das cópias de segurança
        </label>
        <p>{backupsToo ? 'Não será possível restaurar.' : 'As fotos não voltam. O restante só pode ser restaurado se estiver em uma cópia de segurança.'}</p>
        <label className="flex flex-col gap-1.5 font-medium">
          <span>
            Digite <span className="wrap-anywhere">{data.clientName}</span> para confirmar
          </span>
          <input className={`${field} font-normal`} autoComplete="off" autoCapitalize="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
        </label>
      </ConfirmDialog>
    </section>
  );
}
