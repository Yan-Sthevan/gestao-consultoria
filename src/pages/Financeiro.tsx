import { useState } from 'react';
import { update, useDB } from '../lib/store';
import { atrasadas, cobrancas, type Cobranca } from '../lib/schedule';
import { fmtData, fmtMes, hoje } from '../lib/dates';
import { cap, fmtBRL, fmtBRL0, uid } from '../lib/format';
import { CORES } from '../lib/catalog';
import { Badge, Button, Card, Empty, PageHeader, Progress, Stat } from '../components/ui';
import { mudarMes } from '../components/Calendario';

function marcar(c: Cobranca, pago: boolean) {
  update((d) => {
    const p = d.pagamentos.find((x) => x.consultoriaId === c.consultoria.id && x.competencia === c.competencia);
    if (p) p.pagoEm = pago ? hoje() : '';
    else d.pagamentos.push({ id: uid(), consultoriaId: c.consultoria.id, competencia: c.competencia, valor: c.valor, pagoEm: pago ? hoje() : '' });
  });
}

export default function Financeiro() {
  const db = useDB();
  const [mes, setMes] = useState(hoje().slice(0, 7));
  const lista = cobrancas(db, mes);
  const previsto = lista.reduce((s, c) => s + c.valor, 0);
  const recebido = lista.filter((c) => c.situacao === 'pago').reduce((s, c) => s + c.valor, 0);
  const atraso = atrasadas(db).filter((c) => c.competencia !== mes);

  const historico = Array.from({ length: 6 }, (_, i) => mudarMes(hoje().slice(0, 7), -5 + i)).map((m) => {
    const l = cobrancas(db, m);
    return { m, prev: l.reduce((s, c) => s + c.valor, 0), rec: l.filter((c) => c.situacao === 'pago').reduce((s, c) => s + c.valor, 0) };
  });
  const maxHist = Math.max(1, ...historico.map((x) => x.prev));

  return (
    <>
      <PageHeader
        title="Financeiro"
        sub="Mensalidades geradas pelo valor de cada consultoria. Marque quando o cliente pagar."
        actions={
          <div className="row">
            <Button variant="ghost" icon="left" aria-label="Mês anterior" onClick={() => setMes(mudarMes(mes, -1))} />
            <span style={{ fontFamily: 'var(--serif)', fontSize: 22, minWidth: 190, textAlign: 'center' }}>{cap(fmtMes(mes))}</span>
            <Button variant="ghost" icon="right" aria-label="Próximo mês" onClick={() => setMes(mudarMes(mes, 1))} />
          </div>
        }
      />

      {atraso.length > 0 && (
        <div className="alert-bar">
          {atraso.length === 1 ? '1 mensalidade' : `${atraso.length} mensalidades`} de meses anteriores em aberto:{' '}
          {atraso.map((c, i) => (
            <span key={c.chave}>
              {i > 0 && ', '}
              <a href="#/financeiro" onClick={(e) => { e.preventDefault(); setMes(c.competencia); }}>{c.cliente?.nome} ({fmtMes(c.competencia)})</a>
            </span>
          ))}
        </div>
      )}

      <div className="grid cols-3" style={{ marginBottom: 16 }}>
        <Stat label="Previsto no mês" value={fmtBRL0(previsto)} sub={`${lista.length} mensalidades`} />
        <Stat label="Recebido" value={fmtBRL0(recebido)} sub={previsto ? `${Math.round((recebido / previsto) * 100)}% do previsto` : '—'} />
        <Stat label="A receber" value={fmtBRL0(previsto - recebido)} sub={`${lista.filter((c) => c.situacao === 'atrasado').length} em atraso`} />
      </div>

      <div className="split">
        <Card pad={false}>
          {lista.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Vencimento</th>
                    <th className="r">Valor</th>
                    <th>Situação</th>
                    <th className="r"></th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((c) => (
                    <tr key={c.chave}>
                      <td>
                        <div className="row" style={{ gap: 8 }}>
                          <span className="dot" style={{ background: CORES[c.consultoria.cor % CORES.length] }} />
                          <div>
                            <a className="cell-main" href={`#/consultorias/${c.consultoria.id}`} style={{ textDecoration: 'none' }}>{c.cliente?.nome}</a>
                            <div className="cell-sub">{c.consultoria.titulo}</div>
                          </div>
                        </div>
                      </td>
                      <td>{fmtData(c.vencimento)}</td>
                      <td className="r num">{fmtBRL(c.valor)}</td>
                      <td>
                        {c.situacao === 'pago' ? (
                          <Badge tom="green">Pago em {fmtData(c.pagamento!.pagoEm)}</Badge>
                        ) : c.situacao === 'atrasado' ? (
                          <Badge tom="red">Atrasado</Badge>
                        ) : (
                          <Badge>A receber</Badge>
                        )}
                      </td>
                      <td className="r">
                        {c.situacao === 'pago' ? (
                          <Button size="sm" variant="ghost" onClick={() => marcar(c, false)}>Desfazer</Button>
                        ) : (
                          <Button size="sm" icon="check" onClick={() => marcar(c, true)}>Recebido</Button>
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
              <button key={x.m} type="button" onClick={() => setMes(x.m)} style={{ border: 0, background: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', opacity: x.m === mes ? 1 : 0.8 }}>
                <div className="row-between" style={{ marginBottom: 6, fontSize: 13 }}>
                  <span style={{ fontWeight: x.m === mes ? 600 : 400 }}>{cap(fmtMes(x.m))}</span>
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
    </>
  );
}
