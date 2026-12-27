import type { Diagnostic } from './diagnostics';
import type { Area } from './radar';
import { supabase } from './supabase';

export interface Observation {
  id: string;
  area: Area;
  texto: string;
  foto_caminho: string | null;
  criado_em: string;
}

const bucket = () => supabase.storage.from('observacoes');
const LINK_SECONDS = 600;

export async function listObservations(diagnosticId: string): Promise<Observation[]> {
  const { data, error } = await supabase
    .from('observacoes')
    .select('id, area, texto, foto_caminho, criado_em')
    .eq('diagnostico_id', diagnosticId)
    .order('criado_em', { ascending: false })
    .returns<Observation[]>();
  if (error) throw error;
  return data;
}

/** Links temporários (10 minutos) por caminho. Foto que não puder ser aberta fica de fora. */
export async function photoLinks(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data, error } = await bucket().createSignedUrls(paths, LINK_SECONDS);
  if (error) throw error;
  return Object.fromEntries(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : [])));
}

/** Pasta exigida pelas regras do banco: conta/cliente/diagnóstico. */
export const photoPath = (userId: string, diagnostic: Pick<Diagnostic, 'id' | 'cliente_id'>, photoId: string) =>
  `${userId}/${diagnostic.cliente_id}/${diagnostic.id}/${photoId}.jpg`;

/** O id é escolhido na tela: repetir o envio da mesma foto cai no mesmo arquivo. */
export async function uploadPhoto(diagnostic: Diagnostic, photo: { id: string; blob: Blob }): Promise<string> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('Sessão encerrada.');
  const path = photoPath(data.session.user.id, diagnostic, photo.id);
  const { error } = await bucket().upload(path, photo.blob, { contentType: 'image/jpeg' });
  // Já existe: um envio anterior chegou, mas a resposta se perdeu.
  if (error && !isDuplicate(error)) throw error;
  return path;
}

const isDuplicate = (error: object) => String((error as { statusCode?: string }).statusCode) === '409';

export async function removePhoto(path: string) {
  const { error } = await bucket().remove([path]);
  if (error) throw error;
}

type Fields = Pick<Observation, 'area' | 'texto' | 'foto_caminho'>;

export async function createObservation(id: string, diagnosticId: string, fields: Fields) {
  const { error } = await supabase.from('observacoes').insert({ id, diagnostico_id: diagnosticId, ...fields });
  // Mesmo id: a tentativa anterior foi gravada. Atualiza, porque o texto pode ter mudado desde então.
  if (error?.code === '23505') return updateObservation(id, fields);
  if (error) throw error;
}

export async function updateObservation(id: string, fields: Fields) {
  const { error } = await supabase.from('observacoes').update(fields).eq('id', id).select('id').single();
  if (error) throw error;
}

/** O banco recusa excluir a única evidência de um problema. Confere antes, para a foto não ser apagada à toa. */
async function checkOnlyEvidence(observationId: string) {
  const { data, error } = await supabase
    .from('evidencias')
    .select('achados(titulo, evidencias(id))')
    .eq('observacao_id', observationId)
    .returns<{ achados: { titulo: string; evidencias: { id: string }[] } }[]>();
  if (error) throw error;
  const only = data.find((e) => e.achados.evidencias.length === 1);
  if (only)
    throw { code: 'P0001', message: `Esta é a única evidência do problema “${only.achados.titulo}”. Inclua outra evidência nele ou exclua o problema antes.` };
}

/** O banco também recusa: nenhuma ação pode sumir junto com a observação, sem aviso. */
async function checkActions(observationId: string) {
  const { data, error } = await supabase.from('acoes').select('id').eq('observacao_id', observationId);
  if (error) throw error;
  if (data.length) throw { code: 'P0001', message: 'Há ações criadas a partir desta observação. Exclua as ações antes, no Plano de ação.' };
}

/** Apaga a foto antes: se falhar no meio, a observação continua na lista e dá para tentar de novo. */
export async function deleteObservation(observation: Observation) {
  await checkOnlyEvidence(observation.id);
  await checkActions(observation.id);
  if (observation.foto_caminho) await removePhoto(observation.foto_caminho);
  const { error } = await supabase.from('observacoes').delete().eq('id', observation.id);
  if (error) throw error;
}
