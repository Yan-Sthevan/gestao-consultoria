import type { Answer, Area, RadarResult } from './radar';
import { radarResult } from './radar';
import { supabase } from './supabase';

export interface Question {
  id: string;
  area: Area;
  ordem: number;
  texto: string;
  como_comprovar: string;
  resposta: Answer | null;
}

export interface ConsultantGrade {
  area: Area;
  nota: number;
}

export interface MeasurementSummary {
  id: string;
  nome: string;
  data: string;
  situacao: 'em_andamento' | 'concluida';
  /** Só existe depois de concluída: o peso em vigor naquele momento. */
  peso_consultor: number | null;
  criado_em: string;
  respostas: Pick<Question, 'area' | 'resposta'>[];
  notas_consultor: ConsultantGrade[];
}

export interface Measurement extends MeasurementSummary {
  respostas: Question[];
}

const BASE = 'id, nome, data, situacao, peso_consultor, criado_em, notas_consultor(area, nota)';
/** Para embutir na consulta de diagnósticos: só o necessário para a nota. */
export const SUMMARY_COLUMNS = `${BASE}, respostas(area, resposta)`;
const FULL_COLUMNS = `${BASE}, respostas(id, area, ordem, texto, como_comprovar, resposta)`;

/** Mais recente primeiro. */
export const newestFirst = <T extends { data: string; criado_em: string }>(list: T[]): T[] =>
  [...list].sort((a, b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em));

/** Medição concluída usa o peso guardado nela; a aberta usa o do diagnóstico. */
export const measurementResult = (m: MeasurementSummary, diagnosticWeight: number): RadarResult =>
  radarResult(m.respostas, m.notas_consultor, m.peso_consultor ?? diagnosticWeight);

export async function listMeasurements(diagnosticId: string): Promise<Measurement[]> {
  const { data, error } = await supabase.from('medicoes').select(FULL_COLUMNS).eq('diagnostico_id', diagnosticId).returns<Measurement[]>();
  if (error) throw error;
  return newestFirst(data).map((m) => ({ ...m, respostas: [...m.respostas].sort((a, b) => a.ordem - b.ordem) }));
}

/**
 * Cada diagnóstico tem uma única medição, que guarda o nome e as respostas. Na tela ela não aparece.
 * O banco copia as perguntas do modelo ao criá-la.
 */
export async function startRadar(diagnosticId: string, nome: string, data: string) {
  const { error } = await supabase.from('medicoes').insert({ diagnostico_id: diagnosticId, nome, data });
  if (error?.code === '23505') {
    // Já existe: um envio anterior chegou, mas a resposta se perdeu.
    const { error: failed } = await supabase.from('medicoes').update({ nome, data }).eq('diagnostico_id', diagnosticId).eq('situacao', 'em_andamento');
    if (failed) throw failed;
  } else if (error) throw error;
}

// `.single()` confirma que a linha foi mesmo alterada: sem ele, zero linhas passaria como sucesso.
export async function saveAnswer(questionId: string, answer: Answer | null) {
  const { error } = await supabase.from('respostas').update({ resposta: answer }).eq('id', questionId).select('id').single();
  if (error) throw error;
}

export async function saveConsultantGrade(measurementId: string, area: Area, grade: number | null) {
  const table = supabase.from('notas_consultor');
  const { error } =
    grade === null
      ? await table.delete().eq('medicao_id', measurementId).eq('area', area)
      : await table.upsert({ medicao_id: measurementId, area, nota: grade }, { onConflict: 'user_id,medicao_id,area' });
  if (error) throw error;
}

export async function saveWeight(diagnosticId: string, weight: number) {
  const { error } = await supabase.from('diagnosticos').update({ peso_consultor: weight }).eq('id', diagnosticId).select('id').single();
  if (error) throw error;
}

export async function finishMeasurement(id: string) {
  const { error } = await supabase.from('medicoes').update({ situacao: 'concluida' }).eq('id', id).select('id').single();
  // Repetição de um envio que já tinha chegado: está concluída, como se queria.
  if (error && !/já foi concluída/.test(error.message)) throw error;
}
