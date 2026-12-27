# Mudanças no banco: Diagnóstico

| Mudança | Etapa | Situação |
|---|---|---|
| 1. Diagnósticos | 1 | Aplicada: `20261227000000_diagnosticos.sql` |
| 2. Radar de Maturidade | 2 | Aplicada: `20261227100000_radar.sql` |
| 3. Observações com foto | 3 | Aplicada: `20261227200000_observacoes.sql` |
| 4. Achados e plano de ação | 4 | Aplicada: `20261228000000_achados.sql` |

`diagnosticos` não tem chave estrangeira para `clientes` de propósito. O "Desfazer" e a restauração de backup do gestão apagam e recriam o cliente com o mesmo `id`: com cascata, os diagnósticos seriam perdidos; com bloqueio, a sincronização falharia. Um gatilho confere o cliente na criação e guarda uma cópia do nome.

## 3. Observações com foto

Cria a tabela `observacoes` e o bucket privado de mesmo nome. Não altera nenhuma tabela do Orçamento.

- Texto e área são obrigatórios. A foto é opcional, uma por observação.
- As fotos ficam em `conta/cliente/diagnóstico/arquivo.jpg`. O banco só aceita o envio se o diagnóstico existir e for daquele cliente.
- O bucket aceita só JPEG, até 5 MB. O app reduz a foto e converte antes de enviar.
- Sem login, ou com outra conta, nada é visível.

### Como desfazer

Apaga todas as observações. Antes, esvazie e exclua o bucket `observacoes` pelo painel do Supabase, em Storage.

```sql
drop policy "observacoes: dono le" on storage.objects;
drop policy "observacoes: dono apaga" on storage.objects;
drop policy "observacoes: dono envia" on storage.objects;
drop table public.observacoes;
```

## 4. Achados e plano de ação

Cria as tabelas `achados`, `evidencias` e `acoes`. Não altera nenhuma tabela do Orçamento. Em `observacoes`, só acrescenta uma restrição, sem mudar registros.

- **Achado:** título, área, impacto e esforço são obrigatórios. Causa e custo mensal podem ficar em branco.
- **Evidência:** é uma resposta ou uma observação do mesmo diagnóstico. A resposta precisa estar como "Não" ou "Parcial" ao ser ligada; se mudar depois, a evidência continua.
- **Pelo menos uma evidência:** o banco recusa criar um achado sem evidência, retirar a última ou excluir a observação que seja a única.
- **Ação:** exige um achado com causa definida. Enquanto houver ações, a causa não pode ser apagada.
- **Exclusão:** excluir um achado apaga as ações e as ligações dele. As respostas e observações continuam.
- **Função `criar_achado`:** grava o achado e as evidências juntos, ou nada. Roda com as permissões de quem está logado.
- Sem login, ou com outra conta, nada é visível.

A tela confere se a observação é a única evidência de um achado antes de apagar a foto.

Testada em banco local, com dados fictícios: 15 cenários, desfazer e reaplicar. Não foram testadas duas alterações ao mesmo tempo.

### Como desfazer

Apaga todos os achados, evidências e ações.

```sql
drop function public.criar_achado(uuid, uuid, text, text, text, numeric, smallint, smallint, uuid[], uuid[]);
drop table public.acoes;
drop table public.evidencias;
drop table public.achados;
drop function public.exigir_causa();
drop function public.exigir_evidencia();
drop function public.conferir_evidencia();
alter table public.observacoes drop constraint observacoes_no_diagnostico;
```

## Pontos para as próximas etapas

- **Catálogo sem identificador (etapa 5).** Os itens de escopo são textos dentro de um JSON. Renomear um item no Orçamento quebraria a ligação com as perguntas. Também não existe item "inativo": ele só some da lista.
- **Catálogo junto com horas e preços (etapa 5).** Os itens ficam no mesmo registro das horas e valores. Uma visão no banco deve entregar ao Diagnóstico só categoria e item.
- **Backup (etapa 6).** A cópia semanal do Orçamento lista as tabelas uma a uma e não incluirá os diagnósticos.
- **Fotos na exclusão (etapa 6).** Excluir um diagnóstico apaga as observações, mas não os arquivos das fotos. A exclusão dos dados de um cliente precisa apagar os arquivos primeiro.
