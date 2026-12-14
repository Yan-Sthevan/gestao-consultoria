import { useState } from 'react';
import type { Consultoria, OrcFrente } from '../lib/types';
import { update, useDB } from '../lib/store';
import { addMonths, DIAS_LONGOS, hoje } from '../lib/dates';
import { normalizarUrl, uid } from '../lib/format';
import { CORES } from '../lib/catalog';
import { textoFrequencia } from '../lib/schedule';
import { Button, Field, Modal, NumberInput } from './ui';
import { EscolhaEscopo } from './EscolhaEscopo';

export function ConsultoriaModal({ consultoria, clienteId, onClose, onSaved }: { consultoria?: Consultoria; clienteId?: string; onClose: () => void; onSaved?: (id: string) => void }) {
  const db = useDB();
  const [f, setF] = useState<Consultoria>(
    () =>
      structuredClone(consultoria) ?? {
        id: uid(), clienteId: clienteId ?? db.clientes[0]?.id ?? '', titulo: '', status: 'andamento',
        inicio: hoje(), fim: addMonths(hoje(), 6), frequencia: 'semanal', diaSemana: 2, diaSemana2: 4, semanaDoMes: 1,
        horario: '09:00', duracaoH: 4, modalidade: 'presencial', escopo: [], valorMensal: 0, diaVencimento: 10,
        orcamentoId: '', notas: '', cor: db.consultorias.length % CORES.length, linkKpi: '',
      },
  );
  const [frentes, setFrentes] = useState<OrcFrente[]>([]);
  const set = <K extends keyof Consultoria>(k: K, v: Consultoria[K]) => setF((p) => ({ ...p, [k]: v }));
  const ok = f.clienteId && f.titulo.trim() && f.inicio;

  const salvar = () => {
    if (!ok) return;
    const final = { ...f, linkKpi: normalizarUrl(f.linkKpi) };
    if (!consultoria && frentes.length) {
      final.escopo = frentes.flatMap((fr) => fr.itens.map((texto) => ({ id: uid(), frente: fr.frente, texto, feito: false })));
    }
    update((d) => {
      const i = d.consultorias.findIndex((c) => c.id === f.id);
      if (i >= 0) d.consultorias[i] = final;
      else d.consultorias.push(final);
      const cli = d.clientes.find((c) => c.id === f.clienteId);
      if (cli && cli.status === 'prospect' && f.status === 'andamento') cli.status = 'ativo';
    });
    onSaved?.(f.id);
    onClose();
  };

  return (
    <Modal
      wide
      title={consultoria ? 'Editar consultoria' : 'Nova consultoria'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon="check" onClick={salvar} disabled={!ok}>Salvar</Button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Cliente">
          <select value={f.clienteId} onChange={(e) => set('clienteId', e.target.value)}>
            {!db.clientes.length && <option value="">Cadastre um cliente primeiro</option>}
            {db.clientes.map((c) => (
              <option key={c.id} value={c.id}>{c.nome}</option>
            ))}
          </select>
        </Field>
        <Field label="Nome do projeto">
          <input autoFocus={!consultoria} value={f.titulo} onChange={(e) => set('titulo', e.target.value)} placeholder="Ex.: Estruturação da gestão" />
        </Field>
        <Field label="Situação" span={1}>
          <select value={f.status} onChange={(e) => set('status', e.target.value as Consultoria['status'])}>
            <option value="planejada">Planejada</option>
            <option value="andamento">Em andamento</option>
            <option value="pausada">Pausada</option>
            <option value="concluida">Concluída</option>
          </select>
        </Field>
        <Field label="Modalidade" span={1}>
          <select value={f.modalidade} onChange={(e) => set('modalidade', e.target.value as Consultoria['modalidade'])}>
            <option value="presencial">Presencial</option>
            <option value="online">Online</option>
            <option value="hibrido">Híbrido</option>
          </select>
        </Field>
        <Field label="Início" span={1}>
          <input type="date" value={f.inicio} onChange={(e) => set('inicio', e.target.value)} />
        </Field>
        <Field label="Término" span={1} hint="Vazio = sem prazo">
          <input type="date" value={f.fim} onChange={(e) => set('fim', e.target.value)} />
        </Field>
      </div>

      <div className="form-grid">
        <Field label={`Link do ${db.config.nomeAppKpi.toLowerCase()}`} span={4} hint="O app de indicadores e plano de ação liberado para esta empresa">
          <input type="url" inputMode="url" value={f.linkKpi} onChange={(e) => set('linkKpi', e.target.value)} onBlur={(e) => set('linkKpi', normalizarUrl(e.target.value))} placeholder="https://" />
        </Field>
      </div>

      <p className="section-label">Frequência dos encontros</p>
      <div className="form-grid">
        <Field label="Frequência" span={1}>
          <select value={f.frequencia} onChange={(e) => set('frequencia', e.target.value as Consultoria['frequencia'])}>
            <option value="duas">2× por semana</option>
            <option value="semanal">Semanal</option>
            <option value="quinzenal">Quinzenal</option>
            <option value="mensal">Mensal</option>
          </select>
        </Field>
        {f.frequencia === 'mensal' && (
          <Field label="Semana do mês" span={1}>
            <select value={f.semanaDoMes} onChange={(e) => set('semanaDoMes', Number(e.target.value))}>
              <option value={1}>1ª</option>
              <option value={2}>2ª</option>
              <option value={3}>3ª</option>
              <option value={4}>4ª</option>
              <option value={5}>Última</option>
            </select>
          </Field>
        )}
        <Field label={f.frequencia === 'duas' ? '1º dia' : 'Dia da semana'} span={1}>
          <select value={f.diaSemana} onChange={(e) => set('diaSemana', Number(e.target.value))}>
            {DIAS_LONGOS.map((d, i) => (
              <option key={d} value={i}>{d}</option>
            ))}
          </select>
        </Field>
        {f.frequencia === 'duas' && (
          <Field label="2º dia" span={1}>
            <select value={f.diaSemana2} onChange={(e) => set('diaSemana2', Number(e.target.value))}>
              {DIAS_LONGOS.map((d, i) => (
                <option key={d} value={i}>{d}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Horário" span={1}>
          <input type="time" value={f.horario} onChange={(e) => set('horario', e.target.value)} />
        </Field>
        <Field label="Duração (h)" span={1}>
          <NumberInput value={f.duracaoH} onChange={(n) => set('duracaoH', n)} step={0.5} min={0} />
        </Field>
      </div>
      <p className="field-hint" style={{ marginTop: -6 }}>{textoFrequencia(f)}. As datas aparecem sozinhas no calendário.</p>

      <p className="section-label">Valores</p>
      <div className="form-grid">
        <Field label="Valor mensal (R$)">
          <NumberInput value={f.valorMensal} onChange={(n) => set('valorMensal', n)} step={100} min={0} />
        </Field>
        <Field label="Dia de vencimento" span={1}>
          <NumberInput value={f.diaVencimento} onChange={(n) => set('diaVencimento', Math.max(1, Math.min(31, n)))} min={1} />
        </Field>
        <Field label="Cor no calendário" span={1}>
          <div className="row" style={{ height: 36 }}>
            {CORES.map((c, i) => (
              <button key={c} type="button" aria-label={`Cor ${i + 1}`} onClick={() => set('cor', i)} style={{ width: 20, height: 20, borderRadius: 6, border: 0, background: c, cursor: 'pointer', outline: f.cor === i ? `2px solid ${c}` : 'none', outlineOffset: 2 }} />
            ))}
          </div>
        </Field>
      </div>

      {!consultoria && (
        <>
          <p className="section-label">Escopo inicial</p>
          <p className="field-hint" style={{ marginTop: -10 }}>Marque as categorias e escolha os itens. Dá para ajustar depois, na página da consultoria.</p>
          <EscolhaEscopo cfg={db.config} valor={frentes} onChange={setFrentes} />
        </>
      )}
    </Modal>
  );
}
