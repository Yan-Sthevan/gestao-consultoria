import { supabase as shared } from '../../lib/supabase';

if (!shared) throw new Error('O Diagnóstico precisa do Supabase: configure o arquivo .env.');

/** A mesma conexão e a mesma sessão do gestão: quem entrou lá já está dentro aqui. */
export const supabase = shared;
