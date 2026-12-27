# Mudanças no banco: Diagnóstico

| Mudança | Etapa | Situação |
|---|---|---|
| 1. Diagnósticos | 1 | Aplicada: `20261227000000_diagnosticos.sql` |
| 2. Radar de Maturidade | 2 | Aplicada: `20261227100000_radar.sql` |
| 3. Observações com foto | 3 | Aplicada: `20261227200000_observacoes.sql` |
| 4. Achados e plano de ação | 4 | Aplicada: `20261228000000_achados.sql` |
| 5. Ações direto de respostas e observações | Depois da 6 | Aplicada: `20261228100000_acoes_diretas.sql` |
| 6. Cópias de segurança | Depois da 6 | Aplicada: `20261228200000_copias_diagnostico.sql` |
| 7. Causas do Ishikawa | Análises | Aplicada: `20261229000000_causas_ishikawa.sql` |
| 8. Ações a partir das causas | Análises | **Proposta, não aplicada**: `20261229100000_acoes_por_causa.sql` |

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

## 5. Ações direto de respostas e observações

Altera só a tabela `acoes`. O achado passa a ser opcional.

- **Origem:** toda ação vem de uma resposta, uma observação ou um achado, sempre uma só, e isso não muda depois.
- **Resposta:** precisa estar como "Não" ou "Parcial" ao criar a ação. Se mudar depois, a ação continua.
- **Observação:** o banco recusa excluir uma observação que tenha ações. A tela deve conferir antes de apagar a foto.
- **Diagnóstico:** cada ação passa a guardar o diagnóstico, preenchido pelo banco a partir da origem.
- **Ações existentes:** continuam ligadas aos achados delas.
- A versão do site de antes desta mudança continua funcionando.

Testada em banco local, com dados fictícios: 9 cenários, desfazer e reaplicar. Não foram testadas duas alterações ao mesmo tempo.

### Como desfazer

Apaga as ações que não vieram de um achado. Antes, volte o site à versão anterior.

```sql
delete from public.acoes where achado_id is null;
drop trigger conferir_origem on public.acoes;
drop function public.conferir_origem_acao();
alter table public.acoes
  drop column resposta_id,
  drop column observacao_id,
  drop column diagnostico_id,
  alter column achado_id set not null;
```

## 6. Cópias de segurança

Cria a tabela `copias_diagnostico`, separada de `backups`. Não altera nenhuma tabela nem registro existente.

- **Automática:** toda segunda, às 3h de Brasília, em tarefa separada da cópia da gestão. A primeira é feita ao aplicar.
- **Manual:** `guardar_copia_diagnostico()`. As duas somadas ficam em 12; a mais antiga sai. Sem diagnósticos, nenhuma cópia é feita.
- **Conteúdo:** tudo de cada diagnóstico, menos os arquivos das fotos. O app só lê e apaga cópias; não consegue gravar nem alterar o conteúdo.
- **Restaurar:** `restaurar_diagnostico(cópia, diagnóstico)` traz de volta um diagnóstico que não existe mais, igual ao da cópia. Recusa se ele ainda existir. Devolve quantas fotos não voltaram.
- **Gatilhos na restauração:** ficam desligados só durante a operação, com as tabelas reservadas. Sem isso, as perguntas seriam copiadas de novo e as respostas concluídas seriam recusadas. Se algo falhar, tudo é desfeito.
- **Exclusão definitiva:** `apagar_empresa_das_copias(cliente)` tira uma empresa de todas as cópias. Os diagnósticos atuais não mudam.
- As três funções rodam com permissão própria e só alcançam a conta de quem chama. O verificador do Supabase aponta isso em três avisos; é proposital.
- Ao mudar as colunas das tabelas do Diagnóstico, conferir se as cópias antigas ainda podem ser restauradas.

Testada em banco local, com dados fictícios: 14 cenários, também com um dono sem superusuário, como no Supabase, desfazer e reaplicar. Não foram testadas duas operações ao mesmo tempo.

### Como desfazer

Apaga todas as cópias. Os diagnósticos não mudam.

```sql
select cron.unschedule('yb-copia-diagnostico');
drop function public.apagar_empresa_das_copias(text);
drop function public.restaurar_diagnostico(bigint, uuid);
drop function public.guardar_copia_diagnostico();
drop function privado.copiar_diagnosticos_de_todos();
drop function privado.copiar_diagnosticos(uuid, text);
drop table public.copias_diagnostico;
```

## 7. Causas do Ishikawa

Cria a tabela `causas_possiveis`. Nenhum registro existente muda.

- **Causa possível:** pertence a um achado, tem uma categoria (Método, Pessoas, Máquinas, Materiais, Medição ou Ambiente) e um texto de até 120 letras.
- **Causa principal:** continua no campo `causa` do achado, e a regra de exigi-la antes da primeira ação não muda.
- **Exclusão:** excluir o achado apaga as causas possíveis dele.
- **Cópias de segurança:** as funções de guardar e de restaurar são trocadas para incluir a tabela. Cópias antigas continuam podendo ser restauradas.
- Sem login, ou com outra conta, nada é visível.
- A versão atual do site continua funcionando.

Testada em banco local, com dados fictícios: 6 cenários novos, os 14 das cópias de segurança, desfazer e reaplicar. Não foram testadas duas alterações ao mesmo tempo.

### Como desfazer

Apaga todas as causas possíveis. Antes, volte o site à versão anterior.

1. Recriar `privado.copiar_diagnosticos` e `public.restaurar_diagnostico` com o texto de `20261228200000_copias_diagnostico.sql`, trocando `create function` por `create or replace function`.
2. `drop table public.causas_possiveis;`

## 8. Ações a partir das causas

A causa deixa de ser obrigatória, e uma ação pode apontar a causa possível de onde veio. Nenhum registro existente muda.

- **Causa opcional:** sai a regra que exigia a causa antes da primeira ação e impedia de apagá-la depois.
- **Ligação:** `acoes` ganha a coluna opcional `causa_id`. Só vale para ação de um achado, e a causa precisa ser do mesmo achado. Uma causa pode ter várias ações, e a ligação pode ser trocada depois.
- **Exclusão:** excluir a causa mantém as ações no achado, sem a ligação. Excluir o achado continua apagando as ações e as causas dele.
- **Cópias de segurança:** a restauração passa a repor as causas antes das ações. Cópias antigas continuam podendo ser restauradas.
- A versão atual do site continua funcionando.

Testada em banco local (Postgres 16; o Supabase usa o 17), com dados fictícios: 10 cenários novos, os 14 das cópias de segurança, desfazer e reaplicar. Não foram testadas duas alterações ao mesmo tempo.

### Como desfazer

Apaga só a ligação entre ações e causas; as ações ficam. Antes, volte o site à versão anterior.

1. `alter table public.acoes drop column causa_id;`
2. `alter table public.causas_possiveis drop constraint causas_possiveis_no_achado;`
3. Recriar a função `exigir_causa` e os seus dois gatilhos com o texto de `20261228000000_achados.sql`. Achados que já tiverem ações sem causa ficam como estão; a regra só vale para mudanças novas.
4. Recriar `public.restaurar_diagnostico` com o texto de `20261229000000_causas_ishikawa.sql`.

## Pontos para as próximas etapas

- **Catálogo sem identificador (etapa 5).** Os itens de escopo são textos dentro de um JSON. Renomear um item no Orçamento quebraria a ligação com as perguntas. Também não existe item "inativo": ele só some da lista.
- **Catálogo junto com horas e preços (etapa 5).** Os itens ficam no mesmo registro das horas e valores. Uma visão no banco deve entregar ao Diagnóstico só categoria e item.
- **Backup.** A cópia semanal da gestão não inclui os diagnósticos; eles têm cópias próprias (item 6).
