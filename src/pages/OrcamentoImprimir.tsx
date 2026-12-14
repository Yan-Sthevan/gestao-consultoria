import { useEffect } from 'react';
import { useDB } from '../lib/store';
import { OrcamentoDoc } from '../components/OrcamentoDoc';
import { Button, Empty, btn } from '../components/ui';
import { Icon } from '../components/Icon';

export default function OrcamentoImprimir({ id }: { id: string }) {
  const db = useDB();
  const o = db.orcamentos.find((x) => x.id === id);
  const cli = db.clientes.find((c) => c.id === o?.clienteId);

  useEffect(() => {
    if (!o) return;
    const antes = document.title;
    // vira o nome do arquivo ao salvar em PDF
    document.title = `Proposta ${o.numero} · ${cli?.nome ?? o.titulo} · ${db.config.nome}`;
    return () => {
      document.title = antes;
    };
  }, [o?.numero, cli?.nome]);

  if (!o) return <Empty title="Orçamento não encontrado" action={<a className={btn('secondary', 'md')} href="#/orcamentos">Voltar</a>} />;

  return (
    <div className="print-screen">
      <div className="print-bar">
        <a className={btn('secondary', 'sm', false, 'print-voltar')} href={`#/orcamentos/${o.id}`}>
          <Icon name="back" size={14} /> Voltar ao editor
        </a>
        <span className="hint">No diálogo, escolha “Salvar como PDF” e marque “Gráficos de fundo”.</span>
        <Button variant="primary" className="btn-copper" icon="print" onClick={() => window.print()}>
          Imprimir ou salvar PDF
        </Button>
      </div>
      <OrcamentoDoc o={o} db={db} />
    </div>
  );
}
