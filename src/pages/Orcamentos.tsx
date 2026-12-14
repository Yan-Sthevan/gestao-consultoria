import { useState } from 'react';
import { useDB } from '../lib/store';
import { addDays, fmtData, hoje } from '../lib/dates';
import { fmtBRL0, normalizar } from '../lib/format';
import { STATUS_ORCAMENTO } from '../lib/labels';
import { novoOrcamento, valorFinal, valorTotal } from '../lib/actions';
import type { StatusOrcamento } from '../lib/types';
import { ir } from '../lib/router';
import { Badge, Button, Card, Empty, PageHeader, Segmented, Stat, btn } from '../components/ui';
import { Icon } from '../components/Icon';

export default function Orcamentos() {
  const db = useDB();
  const [filtro, setFiltro] = useState<'todos' | StatusOrcamento>('todos');
  const [q, setQ] = useState('');
  const cliente = (id: string) => db.clientes.find((c) => c.id === id);
  const h = hoje();

  const lista = db.orcamentos
    .filter((o) => filtro === 'todos' || o.status === filtro)
    .filter((o) => !q || normalizar(`${o.numero} ${o.titulo} ${cliente(o.clienteId)?.nome ?? ''}`).includes(normalizar(q)))
    .sort((a, b) => b.data.localeCompare(a.data) || b.numero.localeCompare(a.numero));

  const decididos = db.orcamentos.filter((o) => o.status === 'aprovado' || o.status === 'recusado');
  const aprovados = db.orcamentos.filter((o) => o.status === 'aprovado');
  const enviados = db.orcamentos.filter((o) => o.status === 'enviado');
  const taxa = decididos.length ? Math.round((aprovados.length / decididos.length) * 100) : 0;

  return (
    <>
      <PageHeader
        title="Orçamentos"
        sub="Monte a proposta, imprima no padrão do site e, quando aprovada, transforme em consultoria."
        actions={<Button variant="primary" icon="plus" onClick={() => ir(`orcamentos/${novoOrcamento()}`)}>Novo orçamento</Button>}
      />
      <div className="grid cols-3" style={{ marginBottom: 16 }}>
        <Stat label="Aguardando resposta" value={enviados.length} sub={`${fmtBRL0(enviados.reduce((s, o) => s + valorTotal(o), 0))} em contratos`} />
        <Stat label="Taxa de aprovação" value={taxa} sufixo="%" sub={`${aprovados.length} de ${decididos.length} respondidos`} />
        <Stat label="Contratado via orçamentos" value={aprovados.reduce((s, o) => s + valorTotal(o), 0)} moeda sub="Valor total dos aprovados" />
      </div>
      <div className="row-between" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
        <Segmented
          value={filtro}
          onChange={setFiltro}
          options={[
            { value: 'todos', label: 'Todos' },
            { value: 'rascunho', label: 'Rascunhos' },
            { value: 'enviado', label: 'Enviados' },
            { value: 'aprovado', label: 'Aprovados' },
            { value: 'recusado', label: 'Recusados' },
          ]}
        />
        <div className="search">
          <Icon name="search" size={15} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar número, cliente…" aria-label="Buscar orçamentos" />
        </div>
      </div>
      <Card pad={false}>
        {lista.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Número</th>
                  <th>Cliente e proposta</th>
                  <th>Data</th>
                  <th>Validade</th>
                  <th className="r">Valor</th>
                  <th>Situação</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {lista.map((o) => {
                  const vence = addDays(o.data, o.validadeDias);
                  const vencido = o.status === 'enviado' && vence < h;
                  return (
                    <tr key={o.id} className="click" onClick={() => ir(`orcamentos/${o.id}`)}>
                      <td className="mono">{o.numero}</td>
                      <td>
                        <div className="cell-main">{cliente(o.clienteId)?.nome ?? <span className="muted">Sem cliente</span>}</div>
                        <div className="cell-sub">{o.titulo}</div>
                      </td>
                      <td>{fmtData(o.data)}</td>
                      <td style={{ color: vencido ? 'var(--red)' : undefined }}>{fmtData(vence)}</td>
                      <td className="r num">
                        <div className="cell-main">{fmtBRL0(valorFinal(o))}{o.tipoInvestimento === 'mensal' ? '/mês' : ''}</div>
                        {o.tipoInvestimento === 'mensal' && <div className="cell-sub">{o.duracaoMeses} meses</div>}
                      </td>
                      <td><Badge tom={STATUS_ORCAMENTO[o.status].tom}>{STATUS_ORCAMENTO[o.status].label}</Badge></td>
                      <td className="r" onClick={(e) => e.stopPropagation()}>
                        <a className={btn('ghost', 'sm', true)} href={`#/orcamentos/${o.id}/imprimir`} aria-label="Imprimir" title="Imprimir">
                          <Icon name="print" size={15} />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={db.orcamentos.length ? 'Nada com esse filtro' : 'Nenhum orçamento ainda'} action={!db.orcamentos.length && <Button icon="plus" onClick={() => ir(`orcamentos/${novoOrcamento()}`)}>Criar o primeiro</Button>} />
        )}
      </Card>
    </>
  );
}
