/** Traduz erros do Supabase para mensagens que o usuário entende. */
export function errorMessage(error: unknown): string {
  const { message = '', code = '' } = (error ?? {}) as { message?: string; code?: string };
  if (/failed to fetch|networkerror|load failed/i.test(message)) return 'Sem conexão. Confira a internet e tente de novo.';
  if (code === 'invalid_credentials' || /invalid login/i.test(message)) return 'E-mail ou senha incorretos.';
  if (code === 'email_not_confirmed') return 'Este e-mail ainda não foi confirmado.';
  if (code === 'weak_password') return 'Escolha uma senha mais forte.';
  if (code === 'same_password') return 'A nova senha precisa ser diferente da atual.';
  if (/^over_.*rate_limit$/.test(code)) return 'Muitas tentativas. Aguarde alguns minutos.';
  if (code === '23503' && /on table "(acoes|evidencias|causas_possiveis|achados|observacoes)"/.test(message)) return 'Este registro foi excluído. Atualize a página.';
  if (code === '23503') return 'Este cliente não existe mais na Gestão. Atualize a página e escolha outro.';
  if (code === '23505') return 'Este registro já existe. Atualize a página.';
  if (code === 'PGRST116') return 'Este registro não existe mais. Atualize a página.';
  // Mensagens escritas por nós nos gatilhos do banco, já em português.
  // Na tela, a medição é o próprio diagnóstico.
  // O banco ainda diz "achado"; na tela, é "problema".
  if (code === 'P0001')
    return message
      .replace('Esta medição já foi concluída e não pode ser alterada.', 'Este diagnóstico já foi concluído, e as respostas não podem mudar.')
      .replace(/^(O|Este) achado |(causa do|ou de um) achado/, (text) => text.replace('achado', 'problema'));
  return 'Não foi possível concluir. Tente de novo.';
}
