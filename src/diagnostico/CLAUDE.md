# Central da consultoria | Yan Begnini, Estratégia e Gestão

Estas regras valem só para a página da consultoria (`src/diagnostico/` e `consultoria/`). O diagnóstico é a primeira etapa dela; as próximas ainda não foram definidas e não devem aparecer. As decisões já aprovadas estão em `docs/diagnostico/decisoes.md` e valem sobre este arquivo.

Página interna para conduzir o diagnóstico de uma empresa, da primeira resposta ao plano de ação.
Interface, textos e mensagens de erro em português do Brasil. Nomes no código em inglês, salvo os que já existirem no banco.

## Papel desta página

Fica dentro do gestão, em `/consultoria` (`/diagnostico` só leva para lá), como o Caderno. Tem código e visual próprios e usa a mesma sessão e o mesmo projeto Supabase.
"Orçamento", neste arquivo, é o restante do gestão.
O diagnóstico não é etapa obrigatória para orçar. Todo diagnóstico tem um tipo:

- **Inicial**: antes do contrato.
- **Etapa dois**: com o cliente ativo, para propor uma nova fase.
- **Revisão de contrato**: compara o contratado com o que se mostrou necessário.

| Responsabilidade | Diagnóstico | Orçamento |
|---|---|---|
| Clientes, usuários e catálogo de escopo | Só lê | Lê e altera |
| Radar, observações, problemas e plano de ação | Lê e altera | Não acessa |
| Lista de necessidades | Cria e altera | Só lê |
| Horas, preços, contratos e aditivos | Não acessa | Lê e altera |

Esta página nunca calcula, mostra nem baixa horas ou preços. Por isso, não importar `src/lib/store.ts` nem componentes que o usem: ele carrega os orçamentos.

## Ideia central

Observação é o que foi visto, **problema** é o que o consultor concluiu e ação é o que será feito. Registrar o problema é opcional: uma resposta ou observação pode virar ação direto. O caminho completo é evidência → problema → causa → ação, mas a causa é opcional.

Na tela, usar sempre "problema". No banco e nos endereços, o nome continua `achado`.

- Evidência é uma resposta do Radar ou uma observação.
- Um problema reúne uma ou mais evidências.
- Toda ação vem de uma resposta "Não" ou "Parcial", de uma observação ou de um problema. Não existe ação sem origem. Ela pode ser criada na própria origem ou no Plano de ação, escolhendo a origem ali.

## Stack

- React, TypeScript, Vite e Tailwind. O Tailwind é usado só aqui; o restante do gestão tem CSS próprio.
- Conexão e sessão de `src/lib/supabase.ts`, a mesma do gestão. "Sair" e "criar nova senha" ficam no gestão.
- Rotas depois do `#` (`/consultoria/#/...`), como no gestão. Não precisa de `.htaccess`.
- Publicada junto com o gestão, a cada envio para a `main`.
- Precisa funcionar bem no celular: Radar e Observações são usados em pé, dentro da empresa.

## Banco de dados

- As migrações ficam em `supabase/migrations/`. Antes de aplicar, descrever a mudança em `docs/diagnostico/mudancas-banco.md`, testar em banco local e esperar aprovação.
- Antes de programar, conferir os nomes reais das tabelas de clientes, usuários e escopo. Não supor.
- Todo registro do diagnóstico tem vínculo obrigatório com o cliente.

Dados necessários: diagnósticos, medições, modelo de perguntas, respostas, notas do consultor, observações, problemas, causas possíveis, evidências, ações, ligação entre perguntas e itens de escopo, e lista de necessidades.

## Versão 1

Fora do menu: login, lista de empresas e página da empresa (radar do último diagnóstico, evolução interativa e lista com nome, tipo, data, status e nota). O cliente é escolhido entre os já cadastrados no Orçamento.
O menu só aparece dentro de um diagnóstico: lateral no computador, barra fixa com ícones embaixo no celular. As opções menos usadas ficam no botão "⋯" do topo, que fora do diagnóstico traz também as cópias de segurança.
O nome do cliente fica visível em todas as telas.

1. **Visão geral**: nota geral, nota por área, itens sem resposta, principais problemas e próximas ações.
2. **Radar de Maturidade**: perguntas por área, gráfico de radar e notas.
3. **Observações**: registro rápido com texto, área e foto opcional.
4. **Problemas**: lista ordenada por prioridade, com as evidências de cada um.
5. **Plano de ação**: ações com responsável, prazo e status.
6. **Análises**: radar, matriz de esforço e impacto, custo dos problemas, andamento do plano e Ishikawa, com exportação em PDF.
7. **Necessidades**: suspensa (etapa 5).

Não construir sem pedido nem mostrar como "em breve": Entrevistas, Documentos, Apresentação, acesso do cliente, inteligência artificial, áudio e uso sem internet.

## Regras do Radar

- Usar as 9 áreas do escopo: Estratégia, Financeiro, Pessoas, Comercial, Marketing, Operações, Compras e estoque, Tecnologia e Governança.
- As 60 perguntas aprovadas estão em `docs/diagnostico/checklist.csv` e na tabela `radar_perguntas`.
- Respostas: Sim = 1, Parcial = 0,5, Não = 0. "Não se aplica" e perguntas sem resposta ficam fora da conta.
- Nota do checklist = soma dos pontos ÷ quantidade de perguntas que contam × 10.
- O consultor pode dar uma nota livre de 0 a 10 por área. Peso padrão: 10%, editável por diagnóstico.
- Nota final = checklist × (1 − peso) + consultor × peso. Sem nota do consultor, vale só a do checklist.
- Sem nenhuma pergunta que conte, a área fica "Sem nota", nunca zero, mesmo que tenha nota do consultor.
- Área com todas as perguntas em "Não se aplica" mostra "Não se aplica" nas listas e sai do gráfico, citada abaixo dele. Área por responder mantém a ponta, com a linha aberta.
- Nota geral = média das áreas que têm nota.
- Nível: abaixo de 4, Crítico; de 4 até menos de 7, Em desenvolvimento; 7 ou mais, Estruturado.
- Calcular com o valor completo e arredondar só na exibição, com uma casa decimal e vírgula.
- Mostrar sempre quantas perguntas foram respondidas ("7 de 10").
- Cada avaliação é um novo diagnóstico, com seu próprio plano de ação. Não há várias medições no mesmo diagnóstico.
- Concluir trava as respostas e a nota, sem volta.
- Cada diagnóstico guarda uma cópia do texto das perguntas. Mudar o modelo não altera os antigos.
- Em respostas "Não" ou "Parcial", oferecer "Criar ação" e "Registrar problema". Nunca criar automaticamente.

## Problemas e ações

- Problema: título, área, causa principal (opcional), causas possíveis (Ishikawa), custo mensal do problema (opcional), impacto de 1 a 5, esforço de 1 a 5 e status.
- Ordenar por maior impacto e, no empate, por menor esforço.
- Ação: o que fazer, por quê, responsável, prazo e status (A fazer, Em andamento, Concluída).
- Ao criar problema ou ação, abrir um formulário para completar os campos.
- Excluir um problema que tem ações exige confirmação e informa quantas ações serão apagadas.

## Lista de necessidades

É a única ligação de saída para o Orçamento.

- Cada pergunta pode apontar para um ou mais itens do catálogo de escopo, e cada item pode vir de várias perguntas. O consultor edita essa ligação.
- Respostas "Não" e "Parcial" sugerem os itens ligados a elas.
- Um item aparece uma única vez, com todos os motivos que o geraram. Exemplo: "Radar: não possui planejamento estratégico atualizado".
- O consultor também pode incluir itens a partir de um problema.
- O consultor classifica cada item em **Agora**, **Depois** ou **Não incluir**. Toda sugestão começa sem classificação.
- Não sugerir o item "Diagnóstico da empresa".
- Itens inativos do catálogo não são sugeridos.
- Ao concluir o diagnóstico, a lista fica disponível para o Orçamento e não muda mais. Para alterar, criar uma nova versão.
- Só é possível concluir quando todos os itens estiverem classificados.

## Segurança

O app guarda informações financeiras e relatos sobre clientes.

- RLS ligada em todas as tabelas. Na versão 1, só o consultor acessa.
- O acesso ao catálogo e aos clientes é só de leitura também nas regras do banco, não apenas na tela, quando o login permitir essa separação. Se não permitir, explicar a limitação.
- Cadastro público desativado.
- Fotos em bucket privado, separadas por cliente e abertas por link temporário.
- Nunca colocar a chave `service_role` no código do site nem no repositório.
- Usar dados fictícios em testes. Nunca testar escrevendo sobre dados reais do Orçamento.
- Permitir exportar e excluir os dados de diagnóstico de um cliente, com confirmação, sem apagar o cliente nem os orçamentos dele. A exclusão pode incluir as cópias de segurança.

## Visual

- Seguir o visual do Orçamento: fundo claro, preto, cinzas neutros, títulos com serifa e cobre como destaque.
- Cor de destaque definida em um único lugar: `#B5643C`.
- Listas em um só painel com linhas divididas (`panel`, `Panel` e `LinkRow` em `components/ui.tsx`), não um cartão por item.
- Pouco texto por tela e botões com pelo menos 44 px de altura.
- Nenhuma tela pode rolar para o lado em 360 px de largura.
- Verde, amarelo e vermelho apenas para respostas e status, sempre com o texto junto.

## Forma de trabalhar

- Não trabalhar direto na `main`: ela publica o gestão inteiro. Uma branch por etapa.
- Antes de cada etapa, apresentar um plano curto e esperar aprovação.
- Testes automáticos para o cálculo das notas (Não se aplica, área sem resposta, peso do consultor, limites de 4 e 7) e para a lista de necessidades (sem duplicar, motivos reunidos, bloqueio após concluir).
- Ao terminar uma etapa: rodar testes e build, e explicar em português o que testar na tela.

## Etapas

1. Base do projeto, login compartilhado e lista de diagnósticos. **Pronta.**
2. Radar: perguntas nas 9 áreas, respostas, notas, gráfico e testes. **Pronta.**
3. Observações com foto. **Pronta.**
4. Problemas e plano de ação. **Pronta.**
5. Ligação com o escopo e lista de necessidades. **Suspensa: não construir sem pedido.**
6. Visão geral, página da empresa com evolução, conclusão, exportação e exclusão de dados. **Pronta.**
7. Futuro, não construir ainda: sugestão de ações por IA via Edge Function. Chave em segredo do Supabase, dados sem nomes de pessoas ou empresas, textos tratados como dados e nunca como instruções, no máximo 7 sugestões, cada uma ligada a um problema. Nada entra no plano sem aprovação.

A versão 1 está pronta quando for possível, pelo celular, escolher um cliente, responder ao Radar, registrar uma observação, criar um problema e uma ação, e ver o resumo na Visão geral. A lista de necessidades está suspensa.
