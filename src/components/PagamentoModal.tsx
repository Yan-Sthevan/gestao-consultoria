import { useState } from 'react';
import type { Cobranca } from '../lib/schedule';
import { updateComDesfazer } from '../lib/store';
import { fmtData, fmtMes, hoje } from '../lib/dates';
import { cap, fmtBRL, uid } from '../lib/format';
import { avisar, Button, Field, Modal, MoneyInput } from './ui';

/** Baixa de uma mensalidade: data em que o dinheiro entrou, valor recebido e uma anotação. */
export function PagamentoModal({ c, onClose }: { c: Cobranca; onClose: () => void }) {
  const pg = c.pagamento;
  const pago = !!pg?.pagoEm;
  const [data, setData] = useState(pg?.pagoEm || hoje());
  const [valor, setValor] = useState(c.valor);
  const [obs, setObs] = useState(pg?.obs ?? '');
  const nome = c.cliente?.nome ?? 'Cliente';

  const gravar = (pagoEm: string) =>
    updateComDesfazer((d) => {
      const p = d.pagamentos.find((x) => x.consultoriaId === c.consultoria.id && x.competencia === c.competencia);
      const dados = { valor, pagoEm, obs: obs.trim() || undefined };
      if (p) Object.assign(p, dados);
      else d.pagamentos.push({ id: uid(), consultoriaId: c.consultoria.id, competencia: c.competencia, ...dados });
    });

  const salvar = () => {
    if (!data || valor <= 0) return;
    const desfazer = gravar(data);
    onClose();
    avisar(pago ? `Recebimento de ${nome} atualizado.` : `${nome}: ${fmtBRL(valor)} recebido em ${fmtData(data)}.`, desfazer);
  };
  const estornar = () => {
    const desfazer = gravar('');
    onClose();
    avisar(`Baixa de ${nome} desfeita: a mensalidade volta a ficar em aberto.`, desfazer);
  };
  const diferenca = valor - c.consultoria.valorMensal;

  return (
    <Modal
      title={pago ? 'Recebimento' : 'Registrar recebimento'}
      onClose={onClose}
      footer={
        <>
          {pago && (
            <Button variant="danger" className="left" icon="undo" onClick={estornar}>
              Desfazer baixa
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon="check" onClick={salvar} disabled={!data || valor <= 0}>
            {pago ? 'Salvar' : 'Marcar como recebido'}
          </Button>
        </>
      }
    >
      <div>
        <div className="cell-main">{nome}</div>
        <div className="cell-sub">
          {c.consultoria.titulo} · {cap(fmtMes(c.competencia))} · vence em {fmtData(c.vencimento)}
        </div>
      </div>
      <div className="form-grid">
        <Field label="Data do pagamento">
          <input type="date" value={data} max={hoje()} onChange={(e) => setData(e.target.value)} />
        </Field>
        <Field label="Valor recebido (R$)" hint={Math.abs(diferenca) >= 0.01 ? `${diferenca > 0 ? 'Acima' : 'Abaixo'} da mensalidade (${fmtBRL(c.consultoria.valorMensal)})` : undefined}>
          <MoneyInput value={valor} onChange={setValor} />
        </Field>
        <Field label="Anotação" span={4}>
          <input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: PIX, boleto, pagou com desconto de pontualidade" />
        </Field>
      </div>
    </Modal>
  );
}
