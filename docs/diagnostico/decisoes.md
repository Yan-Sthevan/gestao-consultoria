# Decisões aprovadas

Aprovadas em 27/12/2026. Onde houver diferença, valem sobre `src/diagnostico/CLAUDE.md`.

- **Integração:** o Diagnóstico deixou de ser um app separado e virou uma página do gestão, em `/diagnostico`. O repositório `diagnostico-consultoria` fica só como histórico.

- **Perguntas:** só as 60 da planilha, distribuídas nas 9 áreas em `checklist.csv`. Nenhuma pergunta nova.
- **Nível:** definido pela nota já arredondada para uma casa decimal.
- **Motivo da necessidade:** mostra a pergunta e a resposta. Exemplo: "Radar: Possui planejamento estratégico atualizado? Parcial".
- **Diagnóstico único:** cada avaliação é um diagnóstico novo, com respostas, nota, observações, problemas e plano próprios, e começa em branco. Não há várias medições no mesmo diagnóstico. No banco, a tabela `medicoes` continua, com uma linha por diagnóstico, que guarda o nome e as respostas.
- **Peso do consultor:** o diagnóstico guarda uma cópia do peso ao ser concluído.
- **Conclusão:** o Radar e a lista de necessidades são concluídos separadamente. Cada versão da lista aponta para um diagnóstico.
- **Revisão de contrato:** o Diagnóstico só gera as necessidades. A comparação com o contrato fica no Orçamento.
- **Login:** a mesma sessão do gestão. O banco não distingue as duas páginas, então a leitura de clientes e catálogo é garantida só pelo código do Diagnóstico.
- **Base visual:** Tailwind, com as cores e fontes do Orçamento, que usa CSS próprio com a biblioteca Arc.
- **"Registrar problema":** entra na etapa 4. O menu do diagnóstico mostra só telas prontas.
- **Observações:** texto e área obrigatórios, com uma foto opcional. Continuam editáveis depois de concluir o diagnóstico.
- **Fotos:** reduzidas no aparelho para até 1600 px, sem a localização da original. Abrem por link de 10 minutos.
- **Status do problema:** Aberto, Em tratamento e Resolvido, mudado só pelo consultor. Resolvidos vão para o fim da lista.
- **Causa:** é opcional. Um problema pode ter ações sem nenhuma causa. A causa principal é só um destaque.
- **Origem da ação:** uma resposta "Não" ou "Parcial", uma observação ou um problema. Registrar o problema é opcional: serve para reunir evidências com a mesma causa. O "por quê" já vem preenchido com a resposta ou observação.
- **Ação:** "o que fazer" e "por quê" são obrigatórios. Responsável (texto livre) e prazo podem ficar para depois.
- **Evidências:** todo problema tem pelo menos uma. A observação que for a única evidência de um problema, ou que tiver ações, não pode ser excluída.
- **Resposta alterada:** se uma resposta usada em um problema ou uma ação mudar para "Sim", eles continuam, com aviso para revisar.
- **Problemas e ações:** continuam editáveis depois de concluir o diagnóstico. Ações não terminadas não são copiadas para o seguinte.
- **Etapa 5 suspensa:** nada de catálogo, ligação com o escopo ou lista de necessidades por enquanto. As decisões acima sobre necessidades só valem se ela for retomada.
- **Visão geral:** primeira tela do diagnóstico. Mostra os 3 problemas abertos de maior prioridade e as 5 próximas ações, com as atrasadas primeiro.
- **Concluir diagnóstico:** trava as respostas e a nota, sem volta. Pode ter perguntas em branco, após confirmação.
- **Tela inicial:** uma linha por empresa que já tem diagnóstico. A página da empresa traz o radar do último com nota, a evolução e a lista.
- **Evolução:** um ponto por diagnóstico com nota, até os 8 mais recentes. Área sem nota não tem ponto. Os abertos entram, marcados como em andamento.
- **Nome:** sugerido pelo mês, como "Dezembro de 2026", e editável só ao criar.
- **Exportar:** um arquivo HTML por cliente, com as fotos dentro. Se alguma foto não baixar, o arquivo e a tela avisam.
- **Excluir um diagnóstico:** no menu "⋯" do diagnóstico, também nos concluídos. A confirmação informa o que será apagado. Os outros da empresa não são afetados.
- **Excluir tudo da empresa:** apaga todos os diagnósticos do cliente, com as fotos primeiro, para poder repetir se parar no meio. Exige digitar o nome. Não toca no cliente nem nos orçamentos.
- **Cópias de segurança:** próprias do Diagnóstico, em `/copias`: uma automática por semana e as feitas na hora, 12 no total. Restaurar só traz de volta o que foi excluído, sem as fotos, e nunca altera o que existe. O arquivo baixado é para guardar fora do app; não há importação.
- **Exclusão definitiva:** ao excluir os dados de uma empresa, é possível apagá-la também das cópias. O mesmo pode ser feito depois, na tela de cópias.
- **Nova ação no plano:** pode ser criada direto no Plano de ação, sempre escolhendo a origem na própria tela. Problemas resolvidos não aparecem. Em um problema, dá para indicar também a causa.
- **Plano de ação:** abas A fazer, Em andamento e Concluídas. O círculo conclui ou reabre com um toque (reabrir volta para A fazer) e a linha abre os detalhes. Links de ação vindos de outras telas abrem a ação já aberta.
- **Botões de resposta:** Sim, Parcial, Não e N/A em uma linha, com verde, amarelo e vermelho claros e borda. Não usar cores cheias.
- **Nome:** a página se chama "YB Consultoria", em `/consultoria`. No menu da gestão é "Central da consultoria", para não confundir com "Consultorias", que são os contratos. A pasta do código continua `src/diagnostico`.
- **Análises:** gráficos de um diagnóstico. Matriz e custos usam só problemas não resolvidos. Impacto é alto a partir de 3 e esforço a partir de 4. Problemas sem custo ficam fora do gráfico de custos.
- **PDF das análises:** feito pela impressão do navegador, em A4 deitado, com um gráfico por página. Listas longas continuam na página seguinte. Só entra gráfico que tem dados.
- **Problema:** era "achado" e mudou por ser confuso. Troca só na tela, nos avisos e no arquivo exportado; no banco e nos endereços, continua `achados`.
- **Ishikawa:** cada problema pode ter até 5 causas possíveis, de 120 letras, em cada uma das seis categorias. "Usar como causa principal" copia o texto para o campo da causa, com confirmação se já houver outra. Editar a causa possível depois não muda a principal.
- **Ação de uma causa:** cada causa possível pode gerar várias ações, com o "por quê" já preenchido. A ligação pode ser trocada ao editar a ação. Excluir a causa mantém as ações no problema.
- **Diagrama:** aparece no computador e no PDF. No celular, as causas aparecem em lista, porque o desenho ficaria ilegível.
- **Sugestão de ações por IA:** planejada, mas adiada a pedido. Não construir ainda.
