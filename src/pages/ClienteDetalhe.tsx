import { useState } from 'react';
import { updateComDesfazer, useDB } from '../lib/store';
import { fmtBRL0 } from '../lib/format';
import { fmtCurta, fmtData } from '../lib/dates';
import { STATUS_CLIENTE, STATUS_CONSULTORIA, STATUS_ORCAMENTO } from '../lib/labels';
import { CORES } from '../lib/catalog';
import { progresso, textoFrequencia } from '../lib/schedule';
import { novoOrcamento, valorFinal } from '../lib/actions';
import { ir } from '../lib/router';
import { avisar, Badge, Button, Card, Empty, PageHeader, Progress, btn, linhaLink } from '../components/ui';
import { ClienteModal } from '../components/ClienteModal';
import { ConsultoriaModal } from '../components/ConsultoriaModal';
import { Icon } from '../components/Icon';

const soDigitos = (s: string) => s.replace(/\D/g, '');

export default function ClienteDetalhe({ id }: { id: string }) {
  const db = useDB();
  const [editar, setEditar] = useState(false);
  const [novaCons, setNovaCons] = useState(false);
  const c = db.clientes.find((x) => x.id === id);
  if (!c) return <Empty title="Cliente não encontrado" action={<a className={btn('secondary', 'md')} href="#/clientes">Voltar</a>} />;

  const consultorias = db.consultorias.filter((x) => x.clienteId === id);
  const orcamentos = db.orcamentos.filter((x) => x.clienteId === id);
  const ids = new Set(consultorias.map((x) => x.id));
  const registros = db.encontros
    .filter((e) => ids.has(e.consultoriaId) && e.status === 'realizado' && (e.notas || e.pauta))
    .sort((a, b) => b.data.localeCompare(a.data))
    .slice(0, 6);

  const excluir = () => {
    if (consultorias.length || orcamentos.length) {
      avisar('Este cliente tem consultorias ou orçamentos. Marque como inativo em vez de excluir.');
      return;
    }
    const desfazer = updateComDesfazer((d) => {
      d.clientes = d.clientes.filter((x) => x.id !== id);
    });
    ir('clientes');
    avisar(`Cliente excluído: ${c.nome}.`, () => {
      desfazer();
      ir(`clientes/${id}`);
    });
  };

  return (
    <>
      <PageHeader
        back={{ href: '#/clientes', label: 'Clientes' }}
        title={c.nome}
        sub={
          <span className="row" style={{ flexWrap: 'wrap' }}>
            <Badge tom={STATUS_CLIENTE[c.status].tom}>{STATUS_CLIENTE[c.status].label}</Badge>
            {[c.segmento, c.cidade, c.funcionarios && `${c.funcionarios} funcionários`].filter(Boolean).join(' · ')}
          </span>
        }
        actions={
          <>
            <Button icon="edit" onClick={() => setEditar(true)}>Editar</Button>
            <Button icon="consultorias" onClick={() => setNovaCons(true)}>Nova consultoria</Button>
            <Button variant="primary" icon="plus" onClick={() => ir(`orcamentos/${novoOrcamento(id)}`)}>Novo orçamento</Button>
          </>
        }
      />
      <div className="split">
        <div className="stack">
          <Card title="Consultorias" pad={!consultorias.length}>
            {consultorias.length ? (
              <div className="list">
                {consultorias.map((x) => {
                  const p = progresso(x);
                  return (
                    <a key={x.id} href={`#/consultorias/${x.id}`} className="list-item">
                      <span className="dot" style={{ background: CORES[x.cor % CORES.length] }} />
                      <span className="grow">
                        <span className="row-between">
                          <span className="cell-main">{x.titulo}</span>
                          <Badge tom={STATUS_CONSULTORIA[x.status].tom}>{STATUS_CONSULTORIA[x.status].label}</Badge>
                        </span>
                        <span className="cell-sub" style={{ display: 'block', margin: '2px 0 8px' }}>
                          {textoFrequencia(x)} · {fmtBRL0(x.valorMensal)}/mês · {fmtData(x.inicio)} → {x.fim ? fmtData(x.fim) : 'sem prazo'}
                        </span>
                        <Progress pct={p.pct} cor={CORES[x.cor % CORES.length]} />
                      </span>
                    </a>
                  );
                })}
              </div>
            ) : (
              <Empty title="Sem consultorias">Quando um orçamento for aprovado, converta em consultoria pelo próprio orçamento.</Empty>
            )}
          </Card>

          <Card title="Orçamentos" pad={!orcamentos.length}>
            {orcamentos.length ? (
              <table className="table">
                <tbody>
                  {orcamentos.map((o) => (
                    <tr key={o.id} {...linhaLink(`orcamentos/${o.id}`)}>
                      <td className="mono">{o.numero}</td>
                      <td>
                        <div className="cell-main">{o.titulo}</div>
                        <div className="cell-sub">{fmtData(o.data)}</div>
                      </td>
                      <td className="r num">{fmtBRL0(valorFinal(o))}{o.tipoInvestimento === 'mensal' ? '/mês' : ''}</td>
                      <td className="r"><Badge tom={STATUS_ORCAMENTO[o.status].tom}>{STATUS_ORCAMENTO[o.status].label}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Empty title="Nenhum orçamento" />
            )}
          </Card>

          {registros.length > 0 && (
            <Card title="Últimos encontros registrados" pad={false}>
              <div className="list">
                {registros.map((e) => (
                  <div key={e.id} className="list-item" style={{ alignItems: 'flex-start' }}>
                    <span className="mono muted" style={{ width: 56, flexShrink: 0 }}>{fmtCurta(e.data)}</span>
                    <span className="grow">
                      {e.pauta && <span className="cell-main" style={{ display: 'block' }}>{e.pauta}</span>}
                      {e.notas && <span style={{ display: 'block', color: 'var(--text-2)' }}>{e.notas}</span>}
                      {e.proximosPassos && <span className="cell-sub" style={{ display: 'block', marginTop: 4 }}>→ {e.proximosPassos}</span>}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="stack">
          <Card title="Contatos" pad={!c.contatos.length}>
            {c.contatos.length ? (
              <div className="list">
                {c.contatos.map((ct) => (
                  <div key={ct.id} className="list-item" style={{ alignItems: 'flex-start' }}>
                    <span className="grow">
                      <span className="cell-main" style={{ display: 'block' }}>{ct.nome}</span>
                      {ct.cargo && <span className="cell-sub" style={{ display: 'block' }}>{ct.cargo}</span>}
                      <span className="row" style={{ marginTop: 6, flexWrap: 'wrap' }}>
                        {ct.telefone && (
                          <a className={btn('secondary', 'sm')} href={`https://wa.me/55${soDigitos(ct.telefone)}`} target="_blank" rel="noreferrer">
                            <Icon name="phone" size={13} /> {ct.telefone}
                          </a>
                        )}
                        {ct.email && (
                          <a className={btn('secondary', 'sm')} href={`mailto:${ct.email}`}>
                            <Icon name="mail" size={13} /> E-mail
                          </a>
                        )}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <span className="muted">Nenhum contato cadastrado.</span>
            )}
          </Card>
          <Card title="Dados da empresa">
            <dl className="kv">
              <dt>Razão social</dt><dd>{c.razaoSocial || '—'}</dd>
              <dt>CNPJ</dt><dd className="mono">{c.cnpj || '—'}</dd>
              <dt>Cliente desde</dt><dd>{fmtData(c.criadoEm)}</dd>
              <dt>Faturado até hoje</dt>
              <dd className="num">{fmtBRL0(db.pagamentos.filter((p) => ids.has(p.consultoriaId) && p.pagoEm).reduce((s, p) => s + p.valor, 0))}</dd>
            </dl>
          </Card>
          {c.observacoes && (
            <Card title="Observações">
              <p style={{ whiteSpace: 'pre-wrap', color: 'var(--text-2)' }}>{c.observacoes}</p>
            </Card>
          )}
          <div>
            <Button variant="danger" size="sm" icon="trash" onClick={excluir}>Excluir cliente</Button>
          </div>
        </div>
      </div>
      {editar && <ClienteModal cliente={c} onClose={() => setEditar(false)} />}
      {novaCons && <ConsultoriaModal clienteId={id} onClose={() => setNovaCons(false)} onSaved={(cid) => ir(`consultorias/${cid}`)} />}
    </>
  );
}
