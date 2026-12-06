# Ideias em avaliação

Telas de demonstração feitas no Claude Design para decidir antes de programar. Os arquivos `.dc.html` são cópias das pranchetas (abrem de verdade só no Claude Design; aqui servem de referência e para recriar a prancheta). Não fazem parte do app: o service worker não os baixa.

O brainstorm completo (40 ideias, com o peso de cada uma) foi feito em 06/12/2026; o usuário escolhe uma por vez.

## 02 · Barra de progresso em listas-projeto — feita (v42)

- Prancheta: https://claude.ai/artifact/ByHcKibUzYCKkcwubYpgVi
- Tela: `02-barra-de-projeto/celular.dc.html`
- Virou a v42 (ver "Estado do projeto" no README da raiz).

## 16 · Quadro (Kanban por situação) dentro do projeto — só telas, aguardando decisão

- Prancheta: https://claude.ai/artifact/V7MCEjjxYLV6xwGDh2G7TE
- Telas: `16-quadro-do-projeto/celular.dc.html` e `16-quadro-do-projeto/notebook.dc.html`

O que foi combinado com o usuário (06/12/2026):

- **Só em listas marcadas como Projeto** (campo `project` da v42). Listas comuns não mudam; o Kanban de Próximos (por lista) continua como está.
- **Onde fica:** botão **Lista · Quadro** no cabeçalho da lista-projeto.
- **Colunas:** A fazer · Fazendo · Esperando · Feito, renomeáveis em cada projeto (nomes guardados na lista). **Feito = concluir**: levar para Feito conclui a tarefa; reabrir devolve para A fazer. Assim nunca existe tarefa "feita" e aberta ao mesmo tempo.
- **Celular:** uma coluna por vez, deslizando de lado com encaixe; botões com o nome e a contagem de cada coluna no topo. Mover: segurar o cartão ~0,3 s e arrastar (para não confundir com rolar), ou ⋯ › Mover para….
- **Notebook:** 4 colunas lado a lado, arrastar com o mouse, "+ Anotar aqui" no fim de A fazer, ⋯ em cada coluna para renomear.
- **Dados:** um campo novo de poucos bytes na tarefa (situação) e os nomes das colunas na lista. Mover = uma edição comum, sincronizada como hoje. Conferir no `server/worker.js` se o servidor guarda campos novos sem mudança (a v42 confirmou isso para listas).
- **Impacto no celular:** pequeno. Estimativa de 15 a 25 KB de código, de preferência num arquivo separado carregado só ao abrir o Quadro; só os cartões daquele projeto na tela; arrastar com os eventos do navegador, sem biblioteca; nada roda com o Quadro fechado.
- **Cuidado de uso:** o arrastar num celular pequeno, por isso a espera antes do arraste e a alternativa pelo menu.
