import { useState } from 'react';
import type { StatusEncontro } from '../lib/types';
import type { Evento } from '../lib/schedule';
import { removerEncontro, salvarEncontro } from '../lib/actions';
import { fmtExtenso, DIAS_LONGOS, weekday } from '../lib/dates';
import { CORES, MODALIDADE_LABEL } from '../lib/catalog';
import { cap } from '../lib/format';
import { Button, Field, Modal, Segmented } from './ui';

export type EventoBase = Pick<Evento, 'consultoria' | 'cliente' | 'data' | 'horario' | 'origem' | 'encontro'>;

export function EncontroModal({ ev, onClose }: { ev: EventoBase; onClose: () => void }) {
  const e = ev.encontro;
  const [status, setStatus] = useState<StatusEncontro>(e?.status ?? 'previsto');
  const [data, setData] = useState(e?.data ?? ev.data);
  const [horario, setHorario] = useState(e?.horario ?? ev.horario);
  const [pauta, setPauta] = useState(e?.pauta ?? '');
  const [notas, setNotas] = useState(e?.notas ?? '');
  const [proximos, setProximos] = useState(e?.proximosPassos ?? '');
  const c = ev.consultoria;

  const salvar = () => {
    salvarEncontro(ev, { status, data, horario, pauta, notas, proximosPassos: proximos });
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
                removerEncontro(e.id);
                onClose();
              }}
            >
              {extra ? 'Excluir encontro' : 'Limpar registro'}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" icon="check" onClick={salvar}>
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
            {c.titulo} · {MODALIDADE_LABEL[c.modalidade]} · {c.duracaoH}h
          </div>
        </div>
      </div>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <span className="muted">
          {cap(`${DIAS_LONGOS[weekday(data)]}, ${fmtExtenso(data)}`)}
          {ev.origem && ev.origem !== data && <> · remarcado de {fmtExtenso(ev.origem)}</>}
        </span>
        <Segmented<StatusEncontro>
          value={status}
          onChange={setStatus}
          options={[
            { value: 'previsto', label: 'Previsto' },
            { value: 'realizado', label: 'Realizado', icon: 'check' },
            { value: 'cancelado', label: 'Cancelado' },
          ]}
        />
      </div>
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
        <Field label="Anotações do encontro" span={4}>
          <textarea rows={4} value={notas} onChange={(x) => setNotas(x.target.value)} placeholder="Decisões, números discutidos, observações" />
        </Field>
        <Field label="Próximos passos" span={4}>
          <textarea rows={2} value={proximos} onChange={(x) => setProximos(x.target.value)} placeholder="Quem faz o quê até quando" />
        </Field>
      </div>
    </Modal>
  );
}
