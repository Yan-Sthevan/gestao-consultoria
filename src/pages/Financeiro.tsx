import { useState } from 'react';
import { useDB } from '../lib/store';
import { atrasadas, cobrancas, type Cobranca } from '../lib/schedule';
import { fmtCurta, fmtData, fmtMes, hoje } from '../lib/dates';
import { cap, fmtBRL, fmtBRL0, plural } from '../lib/format';
import { CORES } from '../lib/catalog';
import { Badge, Button, Card, Empty, PageHeader, Progress, Stat } from '../components/ui';
import { mudarMes } from '../components/Calendario';
import { PagamentoModal } from '../components/PagamentoModal';

export default function Financeiro() {
  const db = useDB();
  const [mes, setMes] = useState(hoje().slice(0, 7));
  const [baixa, setBaixa] = useState<Cobranca | null>(null);
  const lista = cobrancas(db, mes);
  const previsto = lista.reduce((s, c) => s + c.valor, 0);
  const recebido = lista.filter((c) => c.situacao === 'pago').reduce((s, c) => s + c.valor, 0);
  const todasAtrasadas = atrasadas(db);
  const atraso = todasAtrasadas.filter((c) => c.competencia !== mes);
  const emAtraso = todasAtrasadas.reduce((s, c) => s + c.valor, 0);

  const historico = Array.from({ length: 6 }, (_, i) => mudarMes(hoje().slice(0, 7), -5 + i)).map((m) => {
    const l = cobrancas(db, m);
    return { m, prev: l.reduce((s, c) => s + c.valor, 0), rec: l.filter((c) => c.situacao === 'pago').reduce((s, c) => s + c.valor, 0) };
  });
  const maxHist = Math.max(1, ...historico.map((x) => x.prev));

  return (
    <>
      <PageHeader
        title="Financeiro"
        sub="Mensalidades geradas pelo valor de cada consultoria. Registre cada recebimento com a data e o valor que entrou."
        actions={
          <div className="mes-nav">
            <Button variant="ghost" icon="left" aria-label="Mês anterior" onClick={() => setMes(mudarMes(mes, -1))} />
            <span className="mes-nav-nome">{cap(fmtMes(mes))}</span>
            <Button variant="ghost" icon="right" aria-label="Próximo mês" onClick={() => setMes(mudarMes(mes, 1))} />
          </div>
        }
      />

      {atraso.length > 0 && (
        <div className="alert-bar">
          <span>
            {plural(atraso.length, 'mensalidade', 'mensalidades')} de outros meses em aberto:{' '}
            {atraso.map((c, i) => (
              <span key={c.chave}>
                {i > 0 && ', '}
                <a href="#/financeiro" onClick={(e) => { e.preventDefault(); setMes(c.competencia); }}>{c.cliente?.nome} ({fmtMes(c.competencia)})</a>
              </span>
            ))}
          </span>
        </div>
      )}

      <div className="grid cols-4 stats" style={{ marginBottom: 16 }}>
        <Stat label="Previsto no mês" value={previsto} moeda sub={plural(lista.length, 'mensalidade', 'mensalidades')} />
        <Stat label="Recebido no mês" value={recebido} moeda sub={previsto ? `${Math.round((recebido / previsto) * 100)}% do previsto` : '—'} />
        <Stat label="A receber no mês" value={previsto - recebido} moeda sub={plural(lista.filter((c) => c.situacao !== 'pago').length, 'em aberto', 'em aberto')} />
        <Stat label="Em atraso" value={emAtraso} moeda sub={todasAtrasadas.length ? `${plural(todasAtrasadas.length, 'mensalidade', 'mensalidades')}, todos os meses` : 'Nada vencido'} />
      </div>

      <div className="split">
        <Card pad={false}>
          {lista.length ? (
            <div className="table-wrap">
              <table className="table empilha">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Vencimento</th>
                    <th className="r">Valor</th>
                    <th className="r">Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((c) => (
                    <tr key={c.chave}>
                      <td className="cel-cliente">
                        <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                          <span className="dot" style={{ background: CORES[c.consultoria.cor % CORES.length], marginTop: 7 }} />
                          <div style={{ minWidth: 0 }}>
                            <a className="cell-main" href={`#/consultorias/${c.consultoria.id}`} style={{ textDecoration: 'none' }}>{c.cliente?.nome}</a>
                            <div className="cell-sub">{c.consultoria.titulo}</div>
                          </div>
                        </div>
                      </td>
                      <td data-rotulo="Vencimento" className="nowrap">{fmtData(c.vencimento)}</td>
                      <td data-rotulo="Valor" className="r num nowrap">
                        {fmtBRL(c.valor)}
                        {c.pagamento?.obs && <div className="cell-sub">{c.pagamento.obs}</div>}
                      </td>
                      <td className="r cel-acao">
                        {c.situacao === 'pago' ? (
                          <button type="button" className="pago-btn" onClick={() => setBaixa(c)} title="Ver ou corrigir o recebimento">
                            <Badge tom="green">Pago em {fmtCurta(c.pagamento!.pagoEm)}</Badge>
                          </button>
                        ) : (
                          <span className="acao-baixa">
                            {c.situacao === 'atrasado' && <Badge tom="red">Atrasado</Badge>}
                            <Button size="sm" icon="check" onClick={() => setBaixa(c)}>Recebido</Button>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="Nenhuma mensalidade neste mês">Consultorias em andamento com valor mensal geram as cobranças aqui.</Empty>
          )}
        </Card>

        <Card title="Últimos seis meses">
          <div className="stack" style={{ gap: 14 }}>
            {historico.map((x) => (
              <button key={x.m} type="button" className={`hist-mes ${x.m === mes ? 'on' : ''}`} onClick={() => setMes(x.m)}>
                <div className="row-between" style={{ marginBottom: 6, fontSize: 13 }}>
                  <span className="hist-nome">{cap(fmtMes(x.m))}</span>
                  <span className="num muted">{fmtBRL0(x.rec)} / {fmtBRL0(x.prev)}</span>
                </div>
                <div style={{ width: `${(x.prev / maxHist) * 100}%`, minWidth: 4 }}>
                  <Progress pct={x.prev ? (x.rec / x.prev) * 100 : 0} />
                </div>
              </button>
            ))}
          </div>
        </Card>
      </div>
      {baixa && <PagamentoModal c={baixa} onClose={() => setBaixa(null)} />}
    </>
  );
}
