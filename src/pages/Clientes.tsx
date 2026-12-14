import { useState } from 'react';
import { useDB } from '../lib/store';
import { normalizar, iniciais } from '../lib/format';
import { STATUS_CLIENTE } from '../lib/labels';
import { ir } from '../lib/router';
import type { StatusCliente } from '../lib/types';
import { Avatar, Badge, Button, Card, Empty, PageHeader, Segmented } from '../components/ui';
import { ClienteModal } from '../components/ClienteModal';
import { Icon } from '../components/Icon';

export default function Clientes() {
  const db = useDB();
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<'todos' | StatusCliente>('todos');
  const [novo, setNovo] = useState(false);

  const lista = db.clientes
    .filter((c) => filtro === 'todos' || c.status === filtro)
    .filter((c) => !q || normalizar(`${c.nome} ${c.razaoSocial} ${c.cidade} ${c.segmento} ${c.contatos.map((x) => x.nome).join(' ')}`).includes(normalizar(q)))
    .sort((a, b) => a.nome.localeCompare(b.nome));

  const conta = (s: StatusCliente) => db.clientes.filter((c) => c.status === s).length;

  return (
    <>
      <PageHeader
        title="Clientes"
        sub={`${db.clientes.length} empresas na base · ${conta('ativo')} ativas · ${conta('prospect')} em prospecção`}
        actions={<Button variant="primary" icon="plus" onClick={() => setNovo(true)}>Novo cliente</Button>}
      />
      <div className="row-between" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
        <Segmented
          value={filtro}
          onChange={setFiltro}
          options={[
            { value: 'todos', label: 'Todos' },
            { value: 'ativo', label: 'Ativos' },
            { value: 'prospect', label: 'Prospects' },
            { value: 'inativo', label: 'Inativos' },
          ]}
        />
        <div className="search">
          <Icon name="search" size={15} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar empresa, contato, cidade…" aria-label="Buscar clientes" />
        </div>
      </div>
      <Card pad={false}>
        {lista.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Empresa</th>
                  <th>Segmento</th>
                  <th>Cidade</th>
                  <th>Contato principal</th>
                  <th>Consultorias</th>
                  <th>Situação</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => {
                  const ct = c.contatos[0];
                  const ncons = db.consultorias.filter((x) => x.clienteId === c.id && x.status === 'andamento').length;
                  return (
                    <tr key={c.id} className="click" onClick={() => ir(`clientes/${c.id}`)}>
                      <td>
                        <div className="row" style={{ gap: 10 }}>
                          <Avatar texto={iniciais(c.nome)} />
                          <div>
                            <div className="cell-main">{c.nome}</div>
                            {c.razaoSocial && <div className="cell-sub">{c.razaoSocial}</div>}
                          </div>
                        </div>
                      </td>
                      <td>{c.segmento || <span className="muted">—</span>}</td>
                      <td>{c.cidade || <span className="muted">—</span>}</td>
                      <td>
                        {ct ? (
                          <>
                            <div>{ct.nome}</div>
                            <div className="cell-sub">{ct.cargo || ct.telefone}</div>
                          </>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td className="num">{ncons ? `${ncons} ativa${ncons > 1 ? 's' : ''}` : <span className="muted">—</span>}</td>
                      <td><Badge tom={STATUS_CLIENTE[c.status].tom}>{STATUS_CLIENTE[c.status].label}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={q ? 'Nada encontrado' : 'Nenhum cliente ainda'} action={!q && <Button icon="plus" onClick={() => setNovo(true)}>Cadastrar o primeiro</Button>}>
            {q ? 'Tente outro nome ou cidade.' : 'Cadastre as empresas que você atende ou está prospectando.'}
          </Empty>
        )}
      </Card>
      {novo && <ClienteModal onClose={() => setNovo(false)} onSaved={(id) => ir(`clientes/${id}`)} />}
    </>
  );
}
