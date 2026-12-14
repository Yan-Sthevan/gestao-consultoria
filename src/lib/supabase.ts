import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const chave = import.meta.env.VITE_SUPABASE_KEY as string | undefined;

/** null = modo local (sem login, dados só no navegador). */
export const supabase = url && chave ? createClient(url, chave, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;

export const URL_SUPABASE = url ?? '';

/** Endereço para onde os e-mails de confirmação e de nova senha voltam. */
export const voltarPara = () => window.location.origin + window.location.pathname;
