import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { actionsOf, findingsOf, type Source } from '../lib/findings';
import { useDiagnostic } from '../pages/DiagnosticLayout';
import { ActionForm } from './ActionForm';
import { textAction } from './ui';

const link = 'flex min-h-11 items-center text-accent-ink underline wrap-anywhere';

interface Props {
  source: Source;
  /** Motivo sugerido para a ação. */
  reason: string;
  canCreate: boolean;
}

/** Ações e problemas ligados a uma resposta ou observação, e os botões para criar. */
export function SourceLinks({ source, reason, canCreate }: Props) {
  const { diagnostic, findings, actions, saving, reloadFindings } = useDiagnostic();
  const [adding, setAdding] = useState(false);
  const base = `/diagnosticos/${diagnostic.id}`;
  const linked = findingsOf(findings, source);

  if (adding)
    return (
      <div className="w-full border-t border-line pt-4">
        <ActionForm
          plain
          origin={source}
          reason={reason}
          blocked={saving ? 'Aguarde: a resposta ainda está sendo salva.' : undefined}
          onCancel={() => setAdding(false)}
          onSaved={async () => {
            await reloadFindings();
            setAdding(false);
          }}
        />
      </div>
    );

  return (
    <>
      {actionsOf(actions, source).map((a) => (
        <Link key={a.id} to={`${base}/plano?acao=${a.id}`} className={`w-full ${link}`}>
          <span className="line-clamp-2">Ação: {a.o_que}</span>
        </Link>
      ))}
      {linked.map((f) => (
        <Link key={f.id} to={`${base}/achados/${f.id}`} className={`w-full ${link}`}>
          Problema: {f.titulo}
        </Link>
      ))}
      {canCreate && (
        <button type="button" className={textAction} onClick={() => setAdding(true)}>
          <Plus size={18} aria-hidden="true" />
          Criar ação
        </button>
      )}
      {canCreate && !linked.length && (
        <Link to={`${base}/achados/novo?${source.type}=${source.id}`} className={textAction}>
          <Search size={17} aria-hidden="true" />
          Registrar problema
        </Link>
      )}
    </>
  );
}
