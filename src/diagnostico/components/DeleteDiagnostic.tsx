import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { countClientData, deleteDiagnostic, type DiagnosticData } from '../lib/clientData';
import { formatDate } from '../lib/dates';
import { diagnosticName } from '../lib/diagnostics';
import { errorMessage } from '../lib/errors';
import { listFindings, plural } from '../lib/findings';
import { listObservations } from '../lib/observations';
import { useUnsavedWarning } from '../lib/useUnsavedWarning';
import { useDiagnostic } from '../pages/DiagnosticLayout';
import { ConfirmDialog } from './ConfirmDialog';
import { dangerButton, ErrorText } from './ui';

export function DeleteDiagnostic() {
  const { diagnostic, measurement, saving } = useDiagnostic();
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState('');
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  useUnsavedWarning(deleting);

  // Lê na hora, para a confirmação informar o que existe agora.
  const open = async () => {
    setLoading(true);
    setError('');
    try {
      const [observations, findings] = await Promise.all([listObservations(diagnostic.id), listFindings(diagnostic.id)]);
      setItems(describe({ diagnostic, measurements: [], observations, findings }));
      dialog.current?.showModal();
    } catch (err) {
      setError(errorMessage(err));
    }
    setLoading(false);
  };

  return (
    <div className="flex flex-col items-start gap-3">
      <button type="button" className={dangerButton} disabled={loading || saving} onClick={open}>
        {loading ? 'Carregando…' : 'Excluir diagnóstico'}
      </button>
      {error && <ErrorText>{error}</ErrorText>}
      <ConfirmDialog
        ref={dialog}
        title="Excluir este diagnóstico?"
        action="Excluir"
        busyLabel="Excluindo…"
        onConfirm={async () => {
          setDeleting(true);
          try {
            await deleteDiagnostic(diagnostic);
          } catch (err) {
            throw { code: 'P0001', message: `A exclusão não terminou, e parte das fotos pode já ter sido apagada. ${errorMessage(err)}` };
          } finally {
            setDeleting(false);
          }
          navigate(`/empresas/${encodeURIComponent(diagnostic.cliente_id)}`, { replace: true });
        }}
      >
        <p className="font-medium wrap-anywhere">
          {diagnosticName(diagnostic, measurement)}, {formatDate(diagnostic.data)}
        </p>
        <p>Serão apagados: respostas, nota, {items}.</p>
        <p>Não é possível desfazer. Para guardar uma cópia, exporte os dados antes, na página da empresa.</p>
      </ConfirmDialog>
    </div>
  );
}

function describe(data: DiagnosticData) {
  const count = countClientData({ diagnostics: [data] });
  return [
    plural(count.observations, 'observação', 'observações'),
    plural(count.photos, 'foto', 'fotos'),
    plural(count.findings, 'achado', 'achados'),
    plural(count.actions, 'ação', 'ações'),
  ].join(', ');
}
