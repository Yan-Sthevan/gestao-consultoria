import { supabase } from './supabase';

/** Categorias do Ishikawa, na ordem do diagrama: as três primeiras em cima, as outras embaixo. */
export const CAUSE_CATEGORIES = { metodo: 'Método', pessoas: 'Pessoas', maquinas: 'Máquinas', materiais: 'Materiais', medicao: 'Medição', ambiente: 'Ambiente' } as const;
export type CauseCategory = keyof typeof CAUSE_CATEGORIES;
export const CATEGORY_IDS = Object.keys(CAUSE_CATEGORIES) as CauseCategory[];

/** O mesmo limite do banco. */
export const CAUSE_LENGTH = 120;
/** Mais que isso não cabe legível em uma página. */
export const CAUSES_PER_CATEGORY = 5;

export interface CauseFields {
  categoria: CauseCategory;
  texto: string;
}
export interface Cause extends CauseFields {
  id: string;
}

export const causesOf = (causes: Cause[], category: CauseCategory) => causes.filter((c) => c.categoria === category);

/** O id é escolhido na tela, para repetir o envio sem duplicar. */
export async function addCause(id: string, findingId: string, fields: CauseFields) {
  const { error } = await supabase.from('causas_possiveis').insert({ id, achado_id: findingId, ...fields });
  // A tentativa anterior foi gravada: iguala ao que está na tela agora.
  if (error?.code === '23505') return updateCause(id, fields);
  if (error) throw error;
}

export async function updateCause(id: string, fields: Partial<CauseFields>) {
  const { error } = await supabase.from('causas_possiveis').update(fields).eq('id', id).select('id').single();
  if (error) throw error;
}

export async function deleteCause(id: string) {
  const { error } = await supabase.from('causas_possiveis').delete().eq('id', id);
  if (error) throw error;
}
