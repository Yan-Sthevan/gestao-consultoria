import type { Tom } from '../components/ui';
import type { StatusCliente, StatusConsultoria, StatusOrcamento } from './types';
import type { SituacaoEvento } from './schedule';

export const STATUS_CONSULTORIA: Record<StatusConsultoria, { label: string; tom: Tom }> = {
  planejada: { label: 'Planejada', tom: 'blue' },
  andamento: { label: 'Em andamento', tom: 'green' },
  pausada: { label: 'Pausada', tom: 'amber' },
  concluida: { label: 'Concluída', tom: 'neutral' },
};

export const STATUS_ORCAMENTO: Record<StatusOrcamento, { label: string; tom: Tom }> = {
  rascunho: { label: 'Rascunho', tom: 'neutral' },
  enviado: { label: 'Enviado', tom: 'blue' },
  aprovado: { label: 'Aprovado', tom: 'green' },
  recusado: { label: 'Recusado', tom: 'red' },
};

export const STATUS_CLIENTE: Record<StatusCliente, { label: string; tom: Tom }> = {
  ativo: { label: 'Ativo', tom: 'green' },
  prospect: { label: 'Prospect', tom: 'copper' },
  inativo: { label: 'Inativo', tom: 'neutral' },
};

export const SITUACAO_EVENTO: Record<SituacaoEvento, { label: string; tom: Tom }> = {
  previsto: { label: 'Previsto', tom: 'neutral' },
  realizado: { label: 'Realizado', tom: 'green' },
  cancelado: { label: 'Cancelado', tom: 'red' },
  pendente: { label: 'Sem registro', tom: 'amber' },
};
