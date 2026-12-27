import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { countClientData, deleteDiagnostic, type DiagnosticData } from '../lib/clientData';
import { formatDate } from '../lib/dates';
import { diagnosticName, type Diagnostic } from '../lib/diagnostics';
import { errorMessage } from '../lib/errors';
import { loadPlan, plural } from '../lib/findings';
import type { Measurement } from '../lib/measurements';
import { listObservations } from '../lib/observations';
import { useUnsavedWarning } from '../lib/useUnsavedWarning';
import { ConfirmDialog } from './ConfirmDialog';
import { ErrorText } from './ui';

/** O botão fica no menu "⋯"; `dialog` precisa continuar na tela depois que o menu fecha. */
export function useDeleteDiagnostic(diagnostic: Diagnostic, measurement: Measurement | undefined) {
  const navigate = useNavigate();
  const ref = useRef<HTMLDialogElement>(null);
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
      const [observations, plan] = await Promise.all([listObservations(diagnostic.id), loadPlan(diagnostic.id)]);
      setItems(describe({ diagnostic, measurements: [], observations, ...plan }));
      ref.current?.showModal();
    } catch (err) {
      setError(errorMessage(err));
    }
    setLoading(false);
  };

  const dialog = (
    <>
      {error && (
        <div className="mb-4">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
      <ConfirmDialog
        ref={ref}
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
        <p>As fotos não voltam. O restante só pode ser restaurado se estiver em uma cópia de segurança.</p>
      </ConfirmDialog>
    </>
  );
  return { open, loading, dialog };
}

function describe(data: DiagnosticData) {
  const count = countClientData({ diagnostics: [data] });
  return [
    plural(count.observations, 'observação', 'observações'),
    plural(count.photos, 'foto', 'fotos'),
    plural(count.findings, 'problema', 'problemas'),
    plural(count.actions, 'ação', 'ações'),
  ].join(', ');
}
