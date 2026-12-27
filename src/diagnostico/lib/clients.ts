import { supabase } from './supabase';

export interface Client {
  id: string;
  name: string;
}

/** Só leitura: clientes são cadastrados e alterados apenas no Orçamento. Traz só o nome. */
export async function listClients(): Promise<Client[]> {
  const { data, error } = await supabase.from('clientes').select('id, name:data->>nome').returns<{ id: string; name: string | null }[]>();
  if (error) throw error;
  return data
    .map((c) => ({ id: c.id, name: c.name || 'Cliente sem nome' }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}
