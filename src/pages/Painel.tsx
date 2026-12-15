import { useState } from 'react';
import { useDB } from '../lib/store';
import { agenda, cobrancas, horasNoDia, progresso, type Evento } from '../lib/schedule';
import { addDays, DIAS_CURTOS, DIAS_LONGOS, MESES, fmtExtenso, fromISO, hoje, mesKey, relativo, startOfWeek, weekday } from '../lib/dates';
import { cap, fmtBRL0, plural } from '../lib/format';
import { CORES, MODALIDADE_LABEL } from '../lib/catalog';
import { novoOrcamento, valorFinal } from '../lib/actions';
import { ir } from '../lib/router';
import { Badge, Button, Card, Empty, PageHeader, Progress, Stat, btn } from '../components/ui';
import { EncontroModal } from '../components/EncontroModal';
import { Icon } from '../components/Icon';

export function LinhaEvento({ ev, onClick, semCliente }: { ev: Evento; onClick: () => void; semCliente?: boolean }) {
  const d = fromISO(ev.data);
  return (
    <button type="button" className="list-item" onClick={onClick}>
      <span className={`date-chip ${ev.data === hoje() ? 'today' : ''}`}>
        <small className="mes">{MESES[d.getMonth()].slice(0, 3)}</small>
        <b>{d.getDate()}</b>
        <small>{DIAS_CURTOS[d.getDay()]}</small>
      </span>
      <span className="grow">
        <span className="row" style={{ gap: 7 }}>
          <span className="dot" style={{ background: CORES[ev.consultoria.cor % CORES.length] }} />
          <span className="cell-main">{semCliente ? `${ev.horario} · ${horasNoDia(ev.consultoria, ev.origem || ev.data)}h` : ev.cliente?.nome}</span>
          {ev.remarcado && <span className="badge badge-amber">Remarcado</span>}
        </span>
        <span className="cell-sub" style={{ display: 'block' }}>
          {semCliente
            ? ev.encontro?.pauta || MODALIDADE_LABEL[ev.consultoria.modalidade]
            : `${ev.horario} · ${ev.consultoria.titulo} · ${MODALIDADE_LABEL[ev.consultoria.modalidade]}${ev.encontro?.pauta ? ` · ${ev.encontro.pauta}` : ''}`}
        </span>
      </span>
      <span className="cell-sub">{cap(relativo(ev.data))}</span>
    </button>
  );
}

export default function Painel() {
  const db = useDB();
  const h = hoje();
  const [aberto, setAberto] = useState<Evento | null>(null);

  const ativas = db.consultorias.filter((c) => c.status === 'andamento');
  const mrr = ativas.reduce((s, c) => s + c.valorMensal, 0);
  const seg = startOfWeek(h);
  const semana = agenda(db, seg, addDays(seg, 6)).filter((e) => e.situacao !== 'cancelado');
  const proximos = agenda(db, h, addDays(h, 28)).filter((e) => e.situacao === 'previsto').slice(0, 6);
  const pendentes = agenda(db, addDays(h, -30), addDays(h, -1)).filter((e) => e.situacao === 'pendente');
  const enviados = db.orcamentos.filter((o) => o.status === 'enviado');
  const mes = cobrancas(db, mesKey(h));
  const recebido = mes.filter((c) => c.situacao === 'pago').reduce((s, c) => s + c.valor, 0);
  const previsto = mes.reduce((s, c) => s + c.valor, 0);
  const cliente = (id: string) => db.clientes.find((c) => c.id === id);

  const hora = new Date().getHours();
  const saudacao = hora < 12 ? 'Bom dia,' : hora < 18 ? 'Boa tarde,' : 'Boa noite,';

  return (
    <>
      <PageHeader
        title={saudacao}
        italic={db.config.nome.split(' ')[0]}
        sub={cap(`${DIAS_LONGOS[weekday(h)]}, ${fmtExtenso(h)}`)}
        actions={
          <>
            <Button icon="consultorias" onClick={() => ir('consultorias')}>Calendário</Button>
            <Button variant="primary" icon="plus" onClick={() => ir(`orcamentos/${novoOrcamento()}`)}>Novo orçamento</Button>
          </>
        }
      />

      <div className="grid cols-4 stats" style={{ marginBottom: 16 }}>
        <Stat label="Consultorias em andamento" value={ativas.length} sub={plural(db.clientes.filter((c) => c.status === 'ativo').length, 'cliente ativo', 'clientes ativos')} />
        <Stat label="Receita mensal recorrente" value={mrr} moeda sub="Soma das mensalidades ativas" />
        <Stat label="Encontros nesta semana" value={semana.length} sub={`${semana.reduce((s, e) => s + horasNoDia(e.consultoria, e.origem || e.data), 0)}h de agenda`} />
        <Stat label="Recebido no mês" value={recebido} moeda sub={`de ${fmtBRL0(previsto)} previstos`} />
      </div>

      <div className="split">
        <div className="stack">
          {pendentes.length > 0 && (
            <Card title={<span className="row">Encontros sem registro <Badge tom="amber">{pendentes.length}</Badge></span>} pad={false}>
              <div className="list">
                {pendentes.slice(0, 5).map((ev) => (
                  <LinhaEvento key={ev.chave} ev={ev} onClick={() => setAberto(ev)} />
                ))}
              </div>
            </Card>
          )}
          <Card title="Próximos encontros" action={<a className={btn('ghost', 'sm')} href="#/consultorias">Ver calendário <Icon name="arrow" size={14} /></a>} pad={false}>
            {proximos.length ? (
              <div className="list">
                {proximos.map((ev) => (
                  <LinhaEvento key={ev.chave} ev={ev} onClick={() => setAberto(ev)} />
                ))}
              </div>
            ) : (
              <Empty title="Agenda livre">Nenhum encontro nas próximas quatro semanas.</Empty>
            )}
          </Card>
          <Card title="Andamento do escopo" pad={false}>
            {ativas.length ? (
              <div className="list">
                {ativas.map((c) => {
                  const p = progresso(c);
                  return (
                    <a key={c.id} className="list-item" href={`#/consultorias/${c.id}`}>
                      <span className="grow">
                        <span className="row-between">
                          <span className="cell-main">{cliente(c.clienteId)?.nome}</span>
                          <span className="cell-sub num">{p.feitos}/{p.total} entregas</span>
                        </span>
                        <span className="cell-sub" style={{ display: 'block', marginBottom: 8 }}>{c.titulo}</span>
                        <Progress pct={p.pct} cor={CORES[c.cor % CORES.length]} />
                      </span>
                    </a>
                  );
                })}
              </div>
            ) : (
              <Empty title="Nenhuma consultoria ativa" action={<Button icon="plus" onClick={() => ir('consultorias')}>Abrir consultorias</Button>} />
            )}
          </Card>
        </div>

        <div className="stack">
          <Card title="Orçamentos aguardando resposta" pad={false}>
            {enviados.length ? (
              <div className="list">
                {enviados.map((o) => {
                  const vence = addDays(o.data, o.validadeDias);
                  return (
                    <a key={o.id} className="list-item" href={`#/orcamentos/${o.id}`}>
                      <span className="grow">
                        <span className="cell-main">{cliente(o.clienteId)?.nome ?? 'Sem cliente'}</span>
                        <span className="cell-sub" style={{ display: 'block' }}>
                          <span className="mono">{o.numero}</span> · {o.titulo}
                        </span>
                      </span>
                      <span style={{ textAlign: 'right' }}>
                        <span className="cell-main num" style={{ display: 'block' }}>{fmtBRL0(valorFinal(o))}</span>
                        <span className="cell-sub" style={{ color: vence < h ? 'var(--red)' : undefined }}>{vence < h ? 'validade vencida' : `válido até ${fromISO(vence).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}`}</span>
                      </span>
                    </a>
                  );
                })}
              </div>
            ) : (
              <Empty title="Nada pendente">Orçamentos enviados aparecem aqui até você marcar a resposta.</Empty>
            )}
          </Card>
          <Card title="Mensalidades do mês" action={<a className={btn('ghost', 'sm')} href="#/financeiro">Financeiro <Icon name="arrow" size={14} /></a>} pad={false}>
            {mes.length ? (
              <div className="list">
                {mes.map((c) => (
                  <div key={c.chave} className="list-item">
                    <span className="grow">
                      <span className="cell-main">{c.cliente?.nome}</span>
                      <span className="cell-sub" style={{ display: 'block' }}>vence dia {c.vencimento.slice(8)}</span>
                    </span>
                    <span className="num">{fmtBRL0(c.valor)}</span>
                    <Badge tom={c.situacao === 'pago' ? 'green' : c.situacao === 'atrasado' ? 'red' : 'neutral'}>{c.situacao === 'pago' ? 'Pago' : c.situacao === 'atrasado' ? 'Atrasado' : 'A receber'}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <Empty title="Sem mensalidades">Defina o valor mensal nas consultorias.</Empty>
            )}
          </Card>
        </div>
      </div>
      {aberto && <EncontroModal ev={aberto} onClose={() => setAberto(null)} />}
    </>
  );
}
