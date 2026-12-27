# Decisões aprovadas

Aprovadas em 27/12/2026. Onde houver diferença, valem sobre `src/diagnostico/CLAUDE.md`.

- **Integração:** o Diagnóstico deixou de ser um app separado e virou uma página do gestão, em `/diagnostico`. O repositório `diagnostico-consultoria` fica só como histórico.

- **Perguntas:** só as 60 da planilha, distribuídas nas 9 áreas em `checklist.csv`. Nenhuma pergunta nova.
- **Nível:** definido pela nota já arredondada para uma casa decimal.
- **Motivo da necessidade:** mostra a pergunta e a resposta. Exemplo: "Radar: Possui planejamento estratégico atualizado? Parcial".
- **Peso do consultor:** cada medição guarda uma cópia do peso ao ser concluída.
- **Conclusão:** a medição e a lista de necessidades são concluídas separadamente. Cada versão da lista aponta para uma medição.
- **Revisão de contrato:** o Diagnóstico só gera as necessidades. A comparação com o contrato fica no Orçamento.
- **Login:** a mesma sessão do gestão. O banco não distingue as duas páginas, então a leitura de clientes e catálogo é garantida só pelo código do Diagnóstico.
- **Base visual:** Tailwind, com as cores e fontes do Orçamento, que usa CSS próprio com a biblioteca Arc.
- **Radar:** medição pode ser concluída com perguntas em branco, após confirmação, e não reabre. Só uma fica aberta por vez, e cada nova começa sem respostas.
- **"Criar achado":** entra na etapa 4. O menu do diagnóstico mostra só telas prontas.
- **Observações:** texto e área obrigatórios, com uma foto opcional. Pertencem ao diagnóstico, não a uma medição, e continuam editáveis depois de concluí-la.
- **Fotos:** reduzidas no aparelho para até 1600 px, sem a localização da original. Abrem por link de 10 minutos.
- **Status do achado:** Aberto, Em tratamento e Resolvido, mudado só pelo consultor. Resolvidos vão para o fim da lista.
- **Causa:** pode ficar em branco ao criar o achado, mas é exigida antes da primeira ação.
- **Ação:** "o que fazer" e "por quê" são obrigatórios. Responsável (texto livre) e prazo podem ficar para depois.
- **Evidências:** todo achado tem pelo menos uma. A observação que for a única evidência de um achado não pode ser excluída.
- **Resposta alterada:** se uma resposta usada como evidência mudar para "Sim", o achado continua, com aviso para revisar.
- **Achados e ações:** pertencem ao diagnóstico e continuam editáveis depois de concluir a medição.
- **Etapa 5 suspensa:** nada de catálogo, ligação com o escopo ou lista de necessidades por enquanto. As decisões acima sobre necessidades só valem se ela for retomada.
- **Visão geral:** primeira tela do diagnóstico. Mostra os 3 achados abertos de maior prioridade e as 5 próximas ações, com as atrasadas primeiro.
- **Concluir diagnóstico:** só muda o status, e pode ser desfeito. Achados e ações continuam editáveis.
- **Exportar:** um arquivo HTML por cliente, com as fotos dentro. Se alguma foto não baixar, o arquivo e a tela avisam.
- **Excluir:** apaga todos os diagnósticos do cliente, com as fotos primeiro, para poder repetir se parar no meio. Exige digitar o nome. Não toca no cliente nem nos orçamentos.
