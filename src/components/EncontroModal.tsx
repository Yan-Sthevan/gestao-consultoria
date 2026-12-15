import { useState } from 'react';
import type { StatusEncontro } from '../lib/types';
import { horasNoDia, type Evento } from '../lib/schedule';
import { removerEncontro, salvarEncontro } from '../lib/actions';
import { fmtExtenso, DIAS_LONGOS, weekday } from '../lib/dates';
import { CORES, MODALIDADE_LABEL } from '../lib/catalog';
import { cap } from '../lib/format';
import { avisar, Badge, btn, Button, Field, Modal } from './ui';
import { Icon } from './Icon';

const STATUS_TEXTO: Record<StatusEncontro, string> = { previsto: 'Previsto', realizado: 'Realizado', cancelado: 'Cancelado' };

export type EventoBase = Pick<Evento, 'consultoria' | 'cliente' | 'data' | 'horario' | 'origem' | 'encontro'>;

export function EncontroModal({ ev, onClose }: { ev: EventoBase; onClose: () => void }) {
  const e = ev.encontro;
  const [status, setStatus] = useState<StatusEncontro>(e?.status ?? 'previsto');
  const [data, setData] = useState(e?.data ?? ev.data);
  const [horario, setHorario] = useState(e?.horario ?? ev.horario);
  const [pauta, setPauta] = useState(e?.pauta ?? '');
  const [notas, setNotas] = useState(e?.notas ?? '');
  const [proximos, setProximos] = useState(e?.proximosPassos ?? '');
  const [motivo, setMotivo] = useState(e?.motivo ?? '');
  // realizado pede o resumo do dia; cancelado pede o motivo
  const falta = status === 'realizado' && !notas.trim() ? 'Escreva o resumo do dia para marcar como realizado.' : status === 'cancelado' && !motivo.trim() ? 'Escreva o motivo para cancelar.' : '';
  const c = ev.consultoria;

  const salvar = () => {
    if (falta) return;
    salvarEncontro(ev, { status, data, horario, pauta, notas, proximosPassos: proximos, motivo: status === 'cancelado' ? motivo.trim() : motivo });
    onClose();
  };

  const extra = !ev.origem;
  return (
    <Modal
      title={extra && !e ? 'Novo encontro' : 'Encontro'}
      onClose={onClose}
      footer={
        <>
          {e && (
            <Button
              variant="danger"
              className="left"
              icon={extra ? 'trash' : 'repeat'}
              onClick={() => {
                const desfazer = removerEncontro(e.id);
                onClose();
                avisar(extra ? 'Encontro excluído.' : 'Registro do encontro limpo.', desfazer);
              }}
            >
              {extra ? 'Excluir encontro' : 'Limpar registro'}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Fechar
          </Button>
          <Button variant="primary" icon="check" onClick={salvar} disabled={!!falta} title={falta || undefined}>
            Salvar
          </Button>
        </>
      }
    >
      <div className="row" style={{ gap: 12 }}>
        <span className="dot" style={{ background: CORES[c.cor % CORES.length], width: 12, height: 12 }} />
        <div className="grow" style={{ flex: 1 }}>
          <div className="cell-main">{ev.cliente?.nome ?? 'Cliente removido'}</div>
          <div className="cell-sub">
            {c.titulo} · {MODALIDADE_LABEL[c.modalidade]} · {horasNoDia(c, ev.origem || ev.data)}h
          </div>
        </div>
        {/* na própria página da consultoria o botão não faz sentido */}
        {!location.hash.startsWith(`#/consultorias/${c.id}`) && (
          <a className={btn('secondary', 'sm')} href={`#/consultorias/${c.id}`} onClick={onClose}>
            Ver consultoria <Icon name="right" size={14} />
          </a>
        )}
      </div>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <span className="muted">
          {cap(`${DIAS_LONGOS[weekday(data)]}, ${fmtExtenso(data)}`)}
          {ev.origem && ev.origem !== data && <> · remarcado de {fmtExtenso(ev.origem)}</>}
        </span>
        <Badge tom={status === 'realizado' ? 'green' : status === 'cancelado' ? 'red' : 'neutral'}>{STATUS_TEXTO[status]}</Badge>
      </div>

      {status === 'previsto' ? (
        <div className="enc-acoes">
          <Button icon="check" onClick={() => setStatus('realizado')}>Marcar como realizado</Button>
          <Button icon="x" onClick={() => setStatus('cancelado')}>Cancelar encontro</Button>
        </div>
      ) : (
        <div className={`enc-registro ${status}`}>
          <Field label={status === 'realizado' ? 'Resumo do dia' : 'Motivo do cancelamento'} hint={falta || undefined}>
            {status === 'realizado' ? (
              <textarea rows={4} autoFocus value={notas} onChange={(x) => setNotas(x.target.value)} placeholder="O que foi feito, decisões, números discutidos" />
            ) : (
              <textarea rows={3} autoFocus value={motivo} onChange={(x) => setMotivo(x.target.value)} placeholder="Ex.: cliente pediu para remarcar, feriado, imprevisto" />
            )}
          </Field>
          <button type="button" className="link-btn" onClick={() => setStatus('previsto')}>Voltar para previsto</button>
        </div>
      )}
      <div className="form-grid">
        <Field label={ev.origem ? 'Data (altere para remarcar)' : 'Data'}>
          <input type="date" value={data} onChange={(x) => setData(x.target.value)} />
        </Field>
        <Field label="Horário">
          <input type="time" value={horario} onChange={(x) => setHorario(x.target.value)} />
        </Field>
        <Field label="Pauta" span={4}>
          <textarea rows={2} value={pauta} onChange={(x) => setPauta(x.target.value)} placeholder="O que vamos tratar" />
        </Field>
        {status !== 'realizado' && notas && (
          <Field label="Anotações do encontro" span={4}>
            <textarea rows={3} value={notas} onChange={(x) => setNotas(x.target.value)} />
          </Field>
        )}
        <Field label="Próximos passos" span={4}>
          <textarea rows={2} value={proximos} onChange={(x) => setProximos(x.target.value)} placeholder="Quem faz o quê até quando" />
        </Field>
      </div>
    </Modal>
  );
}
