import { listClients } from './clients';
import { getDiagnosticsOf, type Diagnostic } from './diagnostics';
import { listFindings, type Finding } from './findings';
import { listMeasurements, type Measurement } from './measurements';
import { listObservations, type Observation } from './observations';
import { supabase } from './supabase';

export interface DiagnosticData {
  diagnostic: Diagnostic;
  measurements: Measurement[];
  observations: Observation[];
  findings: Finding[];
}

export interface ClientData {
  clientId: string;
  clientName: string;
  diagnostics: DiagnosticData[];
}

const bucket = () => supabase.storage.from('observacoes');

/** Tudo o que o Diagnóstico guarda de um cliente. `null` quando não há nada. */
export async function loadClientData(clientId: string): Promise<ClientData | null> {
  const rows = await getDiagnosticsOf(clientId, await listClients());
  if (!rows.length) return null;
  const diagnostics = await Promise.all(
    rows.map(async (diagnostic) => {
      const [measurements, observations, findings] = await Promise.all([
        listMeasurements(diagnostic.id),
        listObservations(diagnostic.id),
        listFindings(diagnostic.id),
      ]);
      return { diagnostic, measurements, observations, findings };
    }),
  );
  return { clientId, clientName: rows[0].clientName, diagnostics };
}

export const countClientData = ({ diagnostics }: Pick<ClientData, 'diagnostics'>) => ({
  diagnostics: diagnostics.length,
  observations: diagnostics.reduce((n, d) => n + d.observations.length, 0),
  photos: photoPaths(diagnostics).length,
  findings: diagnostics.reduce((n, d) => n + d.findings.length, 0),
  actions: diagnostics.reduce((n, d) => n + d.findings.reduce((m, f) => m + f.acoes.length, 0), 0),
});

export const photoPaths = (diagnostics: DiagnosticData[]) => diagnostics.flatMap((d) => d.observations.flatMap((o) => o.foto_caminho ?? []));

const PARALLEL = 4;

/** Baixa as fotos para dentro do arquivo. As que falharem ficam de fora do resultado. */
export async function downloadPhotos(paths: string[]): Promise<Record<string, string>> {
  const photos: Record<string, string> = {};
  const queue = [...paths];
  const worker = async () => {
    for (let path = queue.shift(); path; path = queue.shift()) {
      const { data } = await bucket().download(path);
      if (data) photos[path] = await toDataUrl(data);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return photos;
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    // Tipo fixo: o bucket só aceita JPEG.
    reader.readAsDataURL(new Blob([blob], { type: 'image/jpeg' }));
  });

const PAGE = 1000;

async function listFolder(path: string) {
  const { data, error } = await bucket().list(path, { limit: PAGE });
  if (error) throw error;
  return data.map((item) => `${path}/${item.name}`);
}

/** Apaga e confere: o Supabase não acusa erro quando um arquivo não pôde ser apagado. */
async function emptyFolder(path: string) {
  let files = await listFolder(path);
  while (files.length) {
    const { error } = await bucket().remove(files);
    if (error) throw error;
    const left = await listFolder(path);
    if (left.some((file) => files.includes(file))) throw { code: 'P0001', message: 'Algumas fotos não puderam ser apagadas. Tente de novo.' };
    files = left;
  }
}

async function accountId() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('Sessão encerrada.');
  return data.session.user.id;
}

/** Apaga só este diagnóstico, na mesma ordem: primeiro as fotos da pasta dele. */
export async function deleteDiagnostic(diagnostic: Pick<Diagnostic, 'id' | 'cliente_id'>) {
  await emptyFolder(`${await accountId()}/${diagnostic.cliente_id}/${diagnostic.id}`);
  const { error } = await supabase.from('diagnosticos').delete().eq('id', diagnostic.id);
  if (error) throw error;
}

/**
 * Apaga todos os diagnósticos do cliente. Não toca no cliente nem nos orçamentos.
 * As fotos saem antes: se parar no meio, os diagnósticos continuam na lista e dá para repetir.
 */
export async function deleteClientData(clientId: string) {
  // Pela pasta, e não pelas observações: leva também fotos de registros que não foram concluídos.
  for (const folder of await listFolder(`${await accountId()}/${clientId}`)) await emptyFolder(folder);
  // O banco apaga junto medições, respostas, observações, achados e ações.
  const { error } = await supabase.from('diagnosticos').delete().eq('cliente_id', clientId);
  if (error) throw error;
}
