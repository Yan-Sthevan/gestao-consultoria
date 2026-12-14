import { useState } from 'react';
import type { Consultoria, OrcFrente } from '../lib/types';
import { update, useDB } from '../lib/store';
import { DIAS_LONGOS, fmtData, hoje } from '../lib/dates';
import { normalizarUrl, uid } from '../lib/format';
import { CORES } from '../lib/catalog';
import { datasDoContrato, fimDoContrato, textoFrequencia, textoHoras } from '../lib/schedule';
import { Icon } from './Icon';
import { Button, Field, Modal, NumberInput } from './ui';
import { EscolhaEscopo } from './EscolhaEscopo';

export function ConsultoriaModal({ consultoria, clienteId, onClose, onSaved }: { consultoria?: Consultoria; clienteId?: string; onClose: () => void; onSaved?: (id: string) => void }) {
  const db = useDB();
  const [f, setF] = useState<Consultoria>(
    () =>
      structuredClone(consultoria) ?? {
        id: uid(), clienteId: clienteId ?? db.clientes[0]?.id ?? '', titulo: '', status: 'andamento',
        inicio: hoje(), fim: '', meses: 6, frequencia: 'semanal', diaSemana: 2, diaSemana2: 4, semanaDoMes: 1,
        horario: '09:00', duracaoH: 3, duracaoH2: 3, modalidade: 'presencial', escopo: [], valorMensal: 0, diaVencimento: 10,
        orcamentoId: '', notas: '', cor: db.consultorias.length % CORES.length, linkKpi: '',
      },
  );
  const [frentes, setFrentes] = useState<OrcFrente[]>([]);
  const set = <K extends keyof Consultoria>(k: K, v: Consultoria[K]) => setF((p) => ({ ...p, [k]: v }));
  const ok = f.clienteId && f.titulo.trim() && f.inicio;

  const salvar = () => {
    if (!ok) return;
    // o término sai do início, da frequência e dos meses; só uma consultoria concluída guarda o dia em que acabou
    const final = { ...f, linkKpi: normalizarUrl(f.linkKpi), fim: f.status === 'concluida' && f.fim ? f.fim : fimDoContrato(f) };
    if (!consultoria && frentes.length) {
      final.escopo = frentes.flatMap((fr) => fr.itens.map((texto) => ({ id: uid(), frente: fr.frente, texto, feito: false })));
    }
    update((d) => {
      const i = d.consultorias.findIndex((c) => c.id === f.id);
      if (i >= 0) {
        // mudou a programação: encontros ainda previstos (com pauta, por exemplo) acompanham as datas novas
        const antes = datasDoContrato(d.consultorias[i]);
        const depois = datasDoContrato(final);
        if (antes.join() !== depois.join()) {
          for (const e of d.encontros) {
            if (e.consultoriaId !== f.id || !e.origem || e.status !== 'previsto') continue;
            const k = antes.indexOf(e.origem);
            if (k < 0 || !depois[k]) continue;
            if (e.data === e.origem) e.data = depois[k];
            e.origem = depois[k];
          }
        }
        d.consultorias[i] = final;
      }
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
        <Field label="Duração (meses)" span={1} hint={f.inicio ? `${datasDoContrato(f).length} encontros, até ${fmtData(fimDoContrato(f))}` : undefined}>
          <NumberInput value={f.meses} onChange={(n) => set('meses', Math.max(1, Math.round(n)))} min={1} />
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
        <Field label={f.frequencia === 'duas' ? 'Horas no 1º dia' : 'Duração (h)'} span={1}>
          <NumberInput value={f.duracaoH} onChange={(n) => set('duracaoH', n)} step={0.5} min={0} />
        </Field>
        {f.frequencia === 'duas' && (
          <Field label="Horas no 2º dia" span={1}>
            <NumberInput value={f.duracaoH2 ?? f.duracaoH} onChange={(n) => set('duracaoH2', n)} step={0.5} min={0} />
          </Field>
        )}
      </div>
      <p className="field-hint" style={{ marginTop: -6 }}>{textoFrequencia(f)} · {textoHoras(f)}. As datas aparecem sozinhas no calendário.</p>

      <p className="section-label">Valores</p>
      <div className="form-grid">
        <Field label="Valor mensal (R$)" span={1}>
          <NumberInput value={f.valorMensal} onChange={(n) => set('valorMensal', n)} step={100} min={0} />
        </Field>
        <Field label="Dia de vencimento" span={1}>
          <NumberInput value={f.diaVencimento} onChange={(n) => set('diaVencimento', Math.max(1, Math.min(31, n)))} min={1} />
        </Field>
        <Field label="Cor no calendário" span={2}>
          <div className="cores" role="radiogroup" aria-label="Cor no calendário">
            {CORES.map((c, i) => (
              <button key={c} type="button" role="radio" aria-checked={f.cor === i} aria-label={`Cor ${i + 1}`} className={`cor-opcao ${f.cor === i ? 'on' : ''}`} style={{ background: c }} onClick={() => set('cor', i)}>
                {f.cor === i && <Icon name="check" size={13} stroke={3} />}
              </button>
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
