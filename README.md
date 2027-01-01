# Minha lista de afazeres

Gerenciador pessoal de tarefas com quatro campos independentes: Quando, Até, Repetir e Lembrar.
O escopo e as regras (R1 a R12) estão no [documento de escopo](https://claude.ai/artifact/2c4hW8AsWTP1yRBnESSNKY).

Não há etapa de build nem dependências: são arquivos estáticos em HTML, CSS e JavaScript.

## Rodar no PC

Na pasta do projeto:

```bash
python -m http.server 8765 --bind 127.0.0.1
```

- App: http://localhost:8765/
- Testes das regras: http://localhost:8765/tests/index.html
- Testes do servidor (worker com SQLite em memória no lugar do D1): http://localhost:8765/tests/worker-harness.html

## Instalar no Android

O Chrome no Android só instala o app e permite o uso offline se ele estiver em HTTPS.

1. Publique esta pasta em uma hospedagem estática, como GitHub Pages ou Cloudflare Pages.
2. Abra o endereço no Chrome do celular.
3. No menu do Chrome, toque em "Adicionar à tela inicial" ou "Instalar app".
4. Em Config., no app, toque em "Ativar notificações".

A hospedagem guarda só o código. As tarefas ficam no aparelho.

### App Android (APK, desde 9/11)

> **Afazeres Teste (sprint 2 de `SPRINTS-SEM-CHROME.md`):** segundo app (`br.afazeres.teste`), instalado ao lado do atual, com o site em uma WebView própria (`TelaActivity`). Precisa do site na v49 ou mais nova. Conversa com o site por mensagens no objeto `AfazeresAndroid`, que só o endereço do site recebe; links de fora abrem no navegador. A partir do APK de teste 2 (v50), o Firebase serve de reserva dos alarmes; sem ele, o que muda em outro aparelho chega em cerca de 15 minutos ou ao abrir o app. Um lembrete criado sem internet só vira alarme depois de sincronizar (com o app aberto, ele avisa assim mesmo). O resto desta seção é sobre o app atual.

A pasta `android/` gera um APK do tipo TWA (Trusted Web Activity): ele abre o endereço publicado dentro do Chrome, em tela cheia, com ícone, nome e notificações próprios. O conteúdo continua vindo do GitHub Pages, então **cada publicação chega ao celular sozinha, sem reinstalar**. Só é preciso instalar um APK novo quando mudar algo em `android/` (ícone, atalhos, versão).

- **Instalar:** copie `C:\Python - local\apk-afazeres\afazeres-1.6.apk` (o mais novo) para o celular e abra-o (o Android pede para permitir "instalar apps desconhecidos" para o app de Arquivos), ou, com o cabo e a depuração USB ligada, rode `adb install -r` com esse arquivo.
- **Dados:** o TWA usa o armazenamento do Chrome do próprio celular. Se você já usava o app pelo Chrome nesse celular, o login, as tarefas e "Receber neste aparelho" continuam valendo.
- **Tela cheia:** depende de `https://brunoignr-code.github.io/.well-known/assetlinks.json` (repositório `brunoignr-code.github.io`), que traz o SHA-256 da chave. Se a barra de endereço aparecer no topo, a verificação falhou.
- **Chave de assinatura:** `C:\Python - local\chaves-android\` (fora do repositório). Faça backup dessa pasta. Sem ela não dá para atualizar o app sem desinstalar e refazer o `assetlinks.json`.
- **Compilar:** na pasta `android/`, com `JAVA_HOME` apontando para o Java do Android Studio (`C:\Program Files\Android\Android Studio\jbr`), rode `gradlew.bat assembleAtualRelease` (app atual) ou `gradlew.bat assembleProprioRelease` ("Afazeres Teste"). O APK sai em `android/app/build/outputs/apk/<versão>/release/`. Suba `versionCode` em `android/app/build.gradle.kts` a cada APK novo.
- **Ícones:** `python tools/gerar_icones.py`, na pasta `android/`, a partir de `icons/icon-folha-512.png`.
- **Alarmes nativos (APK 1.4, v30):** além da TWA, o APK tem código Java próprio em `android/app/src/main/java/br/afazeres/app/`: `PairActivity` (recebe `afazeres://parear?c=…`), `Alarms` (agenda alarmes exatos e mostra a notificação com Concluir, Amanhã e Adiar 10 min), `AlarmReceiver` (na hora, confere em `/alarms/check` se ainda vale), `ActionReceiver` (botões, por `/alarms/act`), `BootReceiver` (reagenda ao ligar o celular, ao atualizar o app ou ao mudar a hora) e `RefreshJob` (busca a agenda a cada ~15 min). O build **debug** fala com um servidor falso em `http://10.0.2.2:8790` (o PC visto do emulador); o **release** usa o servidor real. O APK abre o site com `?apk=15` (o 1.4 usava `?apk=14`), para o app web saber que pode oferecer os alarmes. Desde o 1.5 (v34), a `DelegationService` também recebe a notificação-sinal "Atualizando os lembretes" do site, não a mostra e refaz a agenda e tira as notificações resolvidas.

## Temas

Em Config., escolha entre Folha (claro, padrão), Diamante (escuro) e Marca-texto (claro). Barquinho e Sistema saíram em 10/11; quem usava um deles passa para a Folha. O ícone e a capa são a folha em todos os temas.
No Marca-texto, dá para trocar a cor do destaque por uma das oito sugestões ou por qualquer outra.

As fontes ficam em `fonts/` para funcionar offline: Manrope, Nunito, Figtree e Bricolage Grotesque, do Google Fonts (licença SIL Open Font License).

Os botões de funções que não serão feitas (Google Agenda, Importar do To Do, Hábitos, Pomodoro, listas compartilhadas) saíram na v12.

## Sincronização

Em Config. > Sincronização, crie a conta no aparelho que tem os dados e entre com ela nos outros. Entrar substitui as tarefas locais do aparelho pelas da sincronização.

O servidor (`server/worker.js`) roda em Cloudflare Workers com banco D1. A senha não sai do aparelho: ele envia ao servidor uma prova derivada com PBKDF2 (600 mil iterações). O servidor guarda só o hash dessa prova e das sessões, e bloqueia novas tentativas por 15 minutos após 5 erros. As tarefas ficam no banco sem criptografia de ponta a ponta. Na edição do mesmo campo em dois aparelhos, a mais recente vence.

## Lembretes com o app fechado

Em Config. > Lembretes com o app fechado, marque "Receber neste aparelho" em cada aparelho. É preciso estar conectado na sincronização.

- A cada minuto, um Cron Trigger do Worker procura os avisos vencidos e manda um push **sem conteúdo** para cada aparelho inscrito. Ao receber, o service worker busca em `/push/due` o título e o texto. Sem criptografia por mensagem e com a assinatura VAPID guardada por 12 horas, o envio gasta pouca CPU.
- A agenda é calculada no aparelho (`js/push-core.js`) e enviada ao servidor depois de cada sincronização, só quando muda. Ela cobre 14 dias, com no máximo 250 avisos.
- Se o app estiver aberto na tela, ele mesmo avisa, e o push não repete o aviso.
- Vários lembretes por tarefa, "Insistir até eu reagir" (a cada 5, 10, 15 ou 30 min, até 12 vezes) e resumo diário com as tarefas de Hoje. O resumo e o intervalo valem para a conta toda.
- O par de chaves VAPID é criado pelo próprio Worker e guardado no D1. As tabelas `push_subs` e `push_queue` também são criadas sozinhas.
- O Worker precisa do Cron Trigger `* * * * *`, configurado na implantação.

## Limitações desta versão

- Sem sincronização, cada aparelho tem dados próprios, e limpar os dados do navegador apaga as tarefas. Faça backups.
- Concluir, Adiar e Amanhã na notificação não abrem o app (desde a v15): o service worker registra no aparelho e avisa o servidor. Sem internet, a mudança sobe quando o app abrir.
- Sem widget Android, Google Agenda, listas compartilhadas ou importação direta do To Do.

## Estado do projeto (26 de dezembro de 2026, v50)

### Servidor v50.1 (implantado em 1º de janeiro de 2027, versão db01e7e6; anterior b8442fe7)

Concluir na notificação dizia "Sem conexão agora" com internet: o servidor respondia "Erro no servidor." em 1 ms (29 bytes nas métricas da Cloudflare), mais de 20 vezes em 1º/01, a partir de 11:59 UTC. O APK mostra "Sem conexão" para qualquer falha.

- **Causa provável (não comprovada, os registros de erro estavam desligados):** `ensureTables` e `ensureSessionColumns` guardavam a promessa do preparo do banco, e pedidos diferentes esperavam a mesma. Há um defeito relatado na Cloudflare (workerd #8228) em que isso falha com "Cannot perform I/O on behalf of a different request".
- **Correção:** guardam só um sinal de pronto; cada pedido faz o próprio preparo. Não dividir promessas entre pedidos no servidor.
- **Falta confirmar:** que os erros pararam com o uso real. Se voltarem, ligar os registros (Workers Logs) para ler a mensagem. A falha de 31/12 não apareceu nas métricas com esse padrão.

### v50 (app, servidor e "Afazeres Teste" 2): reserva dos alarmes pelo Firebase

Servidor implantado em 26/12 (versão b8442fe7; anterior e92a194a), antes do app; código, banco D1, segredos e cron conferidos. App publicado em seguida. Testado no PC com celular e Firebase simulados e, em 1º/01/2027, no celular com o `afazeres-teste-2.apk`: alarme em modo avião, lembrete criado no notebook, notificação resolvida em outro celular e dados do Chrome apagados.

- O alarme do Android continua sendo o principal. O servidor manda ao celular um sinal vazio, sem título nem texto, e o app busca a agenda em `/alarms/list`. O texto do lembrete vem só do servidor.
- Dois motivos para o sinal: a agenda dos próximos 3 dias mudou em outro aparelho (na hora; edições seguidas saem no minuto seguinte), ou venceu um lembrete que o celular não confirmou como agendado.
- Sem dobro: o app confirma em `/alarms/covered` o que virou alarme, e cada aviso tem uma chave que só aparece uma vez no celular (`showOnce`), venha do alarme, da reserva ou do site.
- Urgente só para o que toca em até 1 hora ou ficou sem alarme. O resto pode esperar o celular acordar, porque o Android rebaixa quem usa urgência sem mostrar nada.
- O código do celular (Firebase Installation ID) fica na tabela nova `alarm_push`, preso à sessão: sair, desativar ou ativar de novo apaga.
- O servidor usa a conta de serviço do segredo `FIREBASE_SERVICE_ACCOUNT`. Sem o segredo, com ele errado ou com o Firebase fora do ar, tudo funciona como na v49.
- O `google-services.json` fica em `C:\Python - local\chaves-android`, fora do repositório. Sem ele, o APK compila sem a reserva. Só o app "proprio" leva o Firebase.
- Em Hoje, o app avisa quando os alarmes estão desligados ou falta a permissão "Alarmes e lembretes".
- O site e o APK 1.6 continuam recebendo os avisos como antes.

### v49 (só app) e "Afazeres Teste": o site fora do Chrome

Sprint 2 do `SPRINTS-SEM-CHROME.md`. Sem mudança no servidor nem no APK 1.6. A v49 só muda algo dentro do app novo; no navegador e no 1.6, tudo continua igual. O APK de teste precisa dela (`C:\Python - local\apk-afazeres\afazeres-teste-1.apk`).

- **Refeito no Android:** voltar, compartilhar, atalhos, exportar, importar, copiar, perguntas de confirmação, cores das barras e permissão de notificação.
- **Alarmes:** o site entrega o código direto ao app e avisa cada mudança na hora. O perfil da conta usa o nome "Galaxy A55 · Afazeres Teste", separado do Chrome do mesmo celular. Sair da conta desliga os alarmes.
- **Escondido no app:** entrar com Google, ligar a conta, conectar o Drive e "Receber neste aparelho". Backup e restauração de um Drive já conectado continuam.
- **Testado no PC**, com dados fictícios, servidor em memória e um Android simulado: tudo acima do lado do site, abrir e criar tarefa sem internet, v48 instalada atualizando para a v49, navegador comum igual, 78 testes das regras e os do servidor. Os APKs compilam, com a mesma chave; o manifesto do app atual é idêntico ao do 1.6.
- **Não testado:** todo o código Android do app de teste, que só roda no celular.

### v48 (app e servidor): configurações de cada aparelho na conta

Sprint 1 do `SPRINTS-SEM-CHROME.md`. Depois de limpar os dados do Chrome, entrar na conta traz as configurações de volta. Servidor implantado em 26/12 (versão e92a194a; anterior 13e571f4), antes do app; código, banco D1, segredo e cron conferidos.

- **Perfil por aparelho:** as preferências de `PROFILE_FIELDS` (`js/profile.js`) vão para a conta depois de cada sincronização, só quando mudam (e uma vez por dia, para a data mostrar que o aparelho está em uso). Celular e notebook têm perfis separados. Não entram: `lastExport`, login, inscrição de avisos e chave dos alarmes. **Preferência nova em Config.: acrescentar em `PROFILE_FIELDS`.**
- **Ao entrar na conta:** "Recuperar as configurações de qual aparelho?", com o nome (Galaxy A55 · Chrome), modo, cor, letra e data de cada perfil, e *Começar do zero*. Fechar sem escolher mantém o que está na tela; se o app fechar no meio, a pergunta volta. Dá para desfazer.
- **Config. › Conta › Configurações deste aparelho:** quando foram salvas e *Recuperar de outro aparelho*.
- **Mesmo aparelho ou cópia:** escolher um perfil com o nome deste aparelho continua nele, sem duplicar; o de outro aparelho é só copiado. O perfil pertence à sessão que gravou por último: se outro aparelho o tomar, este cria um novo.
- **Servidor:** rotas `/profiles/save` e `/profiles/list`; uma linha por perfil na tabela `meta` (`profile:<id>`), no máximo 20. Sair da conta não apaga o perfil. Sem tabela nova.
- **Backup do Drive:** campo `profiles`. Ao restaurar ou importar, o app oferece os perfis que não existem mais na conta. Apps antigos ignoram o campo.
- **Servidor antigo:** o app segue funcionando e tenta de novo a cada hora ou ao reabrir. **Sem internet:** a mudança vale no aparelho e sobe quando a conexão voltar.
- **Testado** numa origem local, com dados fictícios e três aparelhos simulados: 78 testes das regras e 156 do servidor; limpar tudo e entrar de novo, sair e entrar, sem internet, falha no meio da entrada, disputa de perfil, restaurar backup com e sem conta, demonstração, atualização da v46 para a v48 com o servidor antigo e depois o novo, e v46 com o servidor novo. **Não testado:** celular real, nome do modelo no celular, entrar com Google e o Drive de verdade.

## Estado anterior (23 de dezembro de 2026, v46)

### Servidor v47 (implantado em 23 de dezembro, versão 13e571f4)

O alarme do celular passa a acompanhar a inscrição de avisos da mesma sessão (`/push/subscribe` atualiza `alarm_devices.sub_id`). Antes, desligar e religar "Receber neste aparelho", ou ativar os alarmes antes dos avisos, trazia o mesmo lembrete em dobro. Só `server/worker.js` mudou: o app continua na v46, e a ligação se corrige sozinha quando o app abre.

- **Testado:** 145 testes do servidor (5 novos); com o servidor anterior, 4 dos 5 novos falham, como esperado.

### v46, 23 de dezembro: aviso para reativar os alarmes do celular

Relato do usuário: depois de limpar os dados do Chrome e entrar de novo, o mesmo lembrete chegava duas vezes (pelo alarme do APK e pelo site). O APK continua com a chave ligada à sessão antiga, e o servidor não sabe que é o mesmo celular da inscrição nova.

- Com o APK 1.4 ou mais novo, conta conectada e alarmes fora da sessão atual, Hoje e Config. mostram **Ative os alarmes deste celular**, com Ativar e Agora não (volta em 7 dias, sem esconder os outros avisos). Vem depois dos avisos de permissão e de "só avisa com o app aberto".
- Quem tocar em **Desativar** nos alarmes não recebe o aviso.
- Ao entrar ou sair da conta, o estado dos alarmes da sessão anterior é esquecido.
- Só o app mudou: sem Worker nem APK novos.
- **Testado** com servidor simulado numa origem local (375 px): ordem dos avisos, Ativar, some ao ativar, Desativar, Agora não; sem erros no console. Não testado no celular real.

### v45, 16 de dezembro: faixa da semana que desliza

Pedido do usuário: poder ver as próximas semanas na faixa de dias de Hoje.

- **Config. › Geral › Faixa da semana em Hoje:** *Estática* (padrão, como antes) ou *Dinâmica*. É do aparelho (não sincroniza), porque o deslize pode disputar com o gesto de voltar do Android.
- **Dinâmica:** deslizar a faixa para a esquerda mostra a próxima semana; para a direita, volta (nunca antes da semana atual). Legenda "Esta semana", "Próxima semana · 20–26 dez" ou "27 dez – 2 jan", setas ‹ › (servem no notebook) e botão **Hoje** para voltar. O título, as folhinhas e o "X de Y feitas" continuam sendo de hoje. A faixa volta para a semana atual ao sair de Hoje ou na virada do dia. Tocar num dia continua abrindo Próximos.
- **Próximos:** ao chegar pela faixa, o dia fica com 24 px de folga no topo (antes encostava na borda).
- **Testado** no modo demonstração (375 px): deslize simulado nos dois sentidos, toque logo após o deslize não abre Próximos, setas, Hoje, virada de mês, volta ao sair de Hoje, folga em Próximos; sem erros no console. Não testado no celular real (o deslize de verdade e o gesto de voltar do Android).

### v44, 7 de dezembro: sem o cartão grande de lembrete em Hoje

Pedido do usuário: o cartão "Lembrete · …" com Concluir e Adiar no alto de Hoje saiu, inclusive para lembretes do dia. A tarefa atrasada continua na lista de Hoje como antes, e o horário do próximo lembrete de hoje segue destacado na lista.

- **Adiar o lembrete…** (10 minutos, 1 hora, hoje à noite, amanhã ou dia e horário) e **Dispensar o lembrete**, que só existiam no cartão, foram para o menu ⋯ da tarefa e aparecem quando há lembrete tocado e pendente.
- **Testado** no modo demonstração (375 px): sem cartão, tarefa de sexta com lembrete pendente na lista, menu com Adiar e Dispensar, Dispensar zera o número do título; sem erros no console. Não testado no celular real.

### v43, 7 de dezembro: sem a linha de lembrete fora de Hoje

Pedido do usuário: a linha "Lembrete: … · Ver em Hoje" que aparecia no topo de Próximos, Listas, Config. e das outras telas (desde a v20) incomodava e saiu. O lembrete continua no cartão de Hoje, nas notificações e no número do título da aba. A linha mostrava qualquer lembrete já passado e não dispensado, mesmo de tarefa cujo Quando é outro dia.

## Estado anterior (6 de dezembro de 2026, v42)

### v42, 6 de dezembro: listas que são projetos, com barra de progresso, e mais emojis

Pedido (ideia 2 do brainstorm, aprovada pela tela de demonstração no Claude Design: https://claude.ai/artifact/ByHcKibUzYCKkcwubYpgVi).

- **Marcar como projeto:** botão "É um projeto" em Nova lista e Editar lista; ligado, aparece "Prazo do projeto (opcional)". Campos novos na lista: `project` (true/false) e `due` (AAAA-MM-DD ou vazio). O servidor guarda a lista como veio, então não precisou mudar o Worker.
- **Em Listas:** a linha do projeto mostra "12 de 30", uma barra e uma linha embaixo com o percentual, o prazo ("até 15/01", "prazo hoje") e, se vencido com tarefas abertas, "prazo era ontem, 2 abertas" em vermelho. Tudo feito: "Concluído". Dentro da lista, o subtítulo ganha "projeto: 12 de 30".
- **Conta:** tarefas da lista que não estão na Lixeira; feitas = qualquer situação que não seja aberta. Tarefas que se repetem ficam fora (nunca acabam), com o aviso "1 que se repete não conta". Etapas não entram na conta.
- **Emojis da lista:** de 12 para 40 sugestões (rotina, compromisso, remédio, saúde, casa, estudo, viagem etc.), mais o "Outro" para digitar qualquer um. Emoji é texto da fonte do aparelho: não pesa nada.
- **Testado:** no modo demonstração numa origem local, no celular (375 px, claro e escuro): ligar o projeto mostra o prazo, salvar, barra em 20% com o prazo vencido e a repetição fora da conta; grade com 42 botões; sem erros no console. Não testado no celular real.

## Estado anterior (27 de novembro de 2026, v41)

### v41, 27 de novembro: Notas (rascunhos de ideias)

Pedido: uma seção para escrever rascunhos maiores, de ideias e afins. Versão enxuta combinada: texto simples, busca junto com as tarefas, "virar tarefa" e notas fixadas no topo. Nada de formatação, pastas ou anexos.

- **Onde fica:** primeira linha de Listas ("Notas", com a contagem); no notebook, também na barra lateral. Rotas `#notes` (lista) e `#note/<id>` (editor).
- **Lista:** cartões-folha com título (sem título, a primeira linha faz o papel dele), até 3 linhas do texto com as quebras e quando foi editada. Fixadas em cima, depois as outras, da editada mais recentemente para a mais antiga.
- **Editor:** tela cheia sem a barra de baixo, título e texto que cresce com o conteúdo (`field-sizing: content`, com reserva em JS), grava sozinho 0,7 s depois da última tecla, ao sair da tela e ao bloquear o celular. Até 50.000 caracteres (o servidor aceita até 64 KB por registro). Nota nova vazia não fica guardada. Enter no título vai para o texto.
- **Menu ⋯:** fixar/soltar, "Criar tarefa com esta nota" (título vira a tarefa, o resto vai para as anotações dela, na lista padrão; a nota continua), copiar o texto, mandar para a Lixeira (com Desfazer). A Lixeira mostra as notas junto das tarefas; Restaurar tudo e Esvaziar valem para as duas.
- **Busca:** acha também as notas (título e texto), numa seção "Notas encontradas".
- **Dados:** tipo novo `notes` na sincronização (`{ id, title, text, pinned, createdAt, updatedAt, deletedAt }`), no Exportar/Importar, no Restaurar com conta e no backup do Drive. Backup de antes da v41 (sem notas) não apaga as notas do aparelho. Demonstração com 3 notas de exemplo (`DEMO_SEED_VERSION` 2).
- **Banco do aparelho:** IndexedDB versão 2, que cria a tabela `notes`. O service worker passou a abrir o banco sem número de versão (nunca segura nem briga com a atualização). Uma aba antiga aberta segura a atualização: o app avisa "Feche as outras abas" e segue quando ela fecha; abas novas soltam o banco sozinhas (`onversionchange`).
- **Servidor antigo:** se o Worker ainda não aceita `notes`, ele recusa o lote; o app tenta de novo sem as notas, as tarefas seguem sincronizando e Config. › Conta avisa que as notas estão só no aparelho. App antigo que recebe uma nota de outro aparelho dá erro de sincronização até atualizar; a partir da v41, tipos desconhecidos são ignorados.
- **Edição em dois aparelhos:** cada campo vence pela hora (igual às tarefas). Se o texto editado aqui, ainda não enviado, perder para outro aparelho, as duas versões ficam em Notas (uma com "(versão deste aparelho)" ou "(versão de outro aparelho)" no título). Não cobre a edição que já tinha subido e foi sobrescrita depois por uma feita offline.
- **Testado:** 73 testes das regras (4 novos: servidor antigo, tipo desconhecido, conflito com e sem edição nova) e 140 do servidor (6 novos: nota longa, campo mais novo vence, tipo desconhecido recusado, nota grande demais, exclusão, backup do Drive com notas). No modo demonstração numa origem local, no celular (375 px, claro e escuro) e no notebook: criar, gravar sozinho, descartar vazia, fixar, virar tarefa, Lixeira e restaurar, busca. Atualização do banco v1 → v2 com dados e com uma aba antiga aberta. Não testado no celular real nem com dois aparelhos sincronizando.

## Estado anterior (25 de novembro de 2026, v40)

### v40, 25 de novembro: o texto anotado fica como está

A pedido, saiu a leitura de datas no texto: "psicólogo hoje" virava uma tarefa para hoje, quando "hoje" era parte do título. Agora o campo Anotar grava o texto inteiro, sem tirar dia, hora, lembrete, repetição nem Até. A data vem da tela (Hoje põe hoje; Próximos, o dia escolhido; as listas, nenhuma) e dos botões de um toque (Hoje, Amanhã, Repetir, lista); hora e lembrete, da janela da tarefa. Saíram `js/parse.js`, os 9 testes dele, o interruptor "Entender datas ao digitar" de Config. › Geral (a preferência antiga `parseDates` fica guardada e é ignorada), o botão "Usar o texto como está" e a dica "Escreva como fala". A prévia da folha passou a se chamar "Vai ficar assim". Formato dos dados igual.

- **Testado:** 69 testes das regras; no modo demonstração numa origem local (banco apagado depois): "Psicólogo hoje 10h" gravado com esse título, sem lembrete e com o Quando da tela; "Dentista sexta 9h" com Amanhã ficou para amanhã; Config. › Geral sem o interruptor; nenhum erro no console. Não testado no celular real.

## Estado anterior (23 de novembro de 2026, v39)

### v39, 23 de novembro: fora das buscas

O app, a página de testes das regras e a do servidor ganharam `<meta name="robots" content="noindex, nofollow, noarchive">`: o Google e os outros buscadores não mostram mais essas páginas nos resultados (se já estiverem lá, saem na próxima visita do robô, em dias ou semanas). Não se usa `robots.txt` de propósito: ele impediria o robô de ler a página e ver o `noindex`. Não tira o endereço da internet: quem tiver o link continua abrindo (e vendo um app vazio). O repositório no github.com continua público e pode aparecer em buscas; deixá-lo privado exigiria um plano pago do GitHub para manter o GitHub Pages.

## Estado anterior (21 de novembro de 2026, v38)

### v38, 21 de novembro: o lembrete vai para o novo dia da tarefa

Uso real da v37: "Lavar garrafa Stanley" estava hoje às 9h, foi para o dia 27 e o lembrete ficou hoje às 9h (preso no dia 21). Mudando depois para o 26, a v37 levou o lembrete para 20 às 9h, porque mantinha a distância entre o lembrete e o Quando, e a distância já estava errada. Regra pedida: **o lembrete vai sempre para o novo dia da tarefa, no mesmo horário.**

- `reminderShift` (em `js/actions-core.js`): o lembrete principal vai para o dia escolhido, no mesmo horário; os extras andam junto, à mesma distância do principal. Uma tarefa com o lembrete preso num dia antigo se acerta na próxima mudança de data. Tirar a data não mexe nos lembretes.
- Janela da tarefa: um lembrete que estava num outro dia vai para o Quando novo e volta a seguir Quando e Hora (fica com a hora escolhida no seletor ou, sem ela, com a que já tinha). Lembrete desligado continua desligado.
- **Testado:** 78 testes das regras (o caso real: lembrete no 21 e tarefa no 27, mudando para 26, 28 e 30), 134 do servidor, e na janela com dados descartáveis numa origem local: com o lembrete preso no 21 e a tarefa no 27, mudar para 26 deu 26 às 9h; pelo seletor "Dia e hora", 28 e 30 às 9h. Banco local apagado depois.
- **Não encontrado:** por que a primeira mudança (21 → 27) não levou o lembrete. Um lembrete no mesmo dia do Quando já ia junto em todos os caminhos que achei; pode ter sido o aparelho ainda na v36 ou um caminho que não reproduzi. Com a regra nova, qualquer mudança seguinte acerta o lembrete.
- **Não testado:** no celular. Servidor: implantar `server/worker.js` para o "Amanhã" da notificação seguir a mesma regra.

### v37, 21 de novembro: o lembrete acompanha a data da tarefa

Uso real: mudei uma tarefa de hoje para a semana seguinte e o lembrete continuou hoje (e tocou). Antes, mudar a data só levava junto o lembrete que caía **no mesmo dia** do Quando. Ficavam para trás: o lembrete num outro dia (a véspera, por exemplo, ou o de uma tarefa adiada com "Amanhã" pela notificação quando ainda estava sem data, que fica com um adiamento no dia antigo), os **lembretes extras** e, junto, o adiamento.

- **Regra nova** (`reminderShift` em `js/actions-core.js`, usada por `dateChanges`): mudar a data leva todos os lembretes, no mesmo horário e à mesma distância do dia (lembrete na véspera continua na véspera). Sem Quando, o dia de partida é o do lembrete. Tirar a data não mexe nos lembretes. Vale no menu da tarefa, no deslizar, na seleção, em Próximos e no "Amanhã" da notificação; o lembrete mudado apaga o adiamento antigo.
- **Janela da tarefa:** mudar o Quando (botões, seletor ou dias da semana) leva junto o lembrete que não segue Quando e Hora e os extras, à mesma distância.
- O formato das tarefas e o login não mudam. O servidor embute as mesmas regras (botões do alarme e da notificação do site): implantar o `server/worker.js` para o "Amanhã" da notificação também levar os extras. Sem implantar, o resto funciona.
- **Testado:** 78 testes das regras (2 novos), testes do servidor todos OK, e na janela da tarefa numa origem local com dados descartáveis (véspera 20:00 e extra 15:00 foram para a semana seguinte e ficaram gravados assim).
- **Não testado:** no celular de verdade. Tarefas que já estão com o lembrete no dia errado não são corrigidas sozinhas: abra a tarefa e confira o Lembrar.

## Estado anterior (15 de novembro de 2026, v36 e APK 1.6)

### v36 e APK 1.6, 15 de novembro: a notificação do alarme sai sem depender da ponte

Teste da v35 nos celulares: o aviso de limpar chegou ("limpar 1 lembrete (nenhuma do site aberta, sinal ao Android)"), mas a notificação do **alarme do Android** continuou no outro celular. Ou o sinal do site não chega ao APK pela `DelegationService`, ou chega e ele não age; sem registro no celular, não dava para saber. Servidor colado no editor do painel e implantado em 15/11 às 14:06 UTC, antes do app (conferido depois: código igual ao do commit, banco D1, segredo e cron iguais). **Falta instalar o APK 1.6** (`C:\Python - local\apk-afazeres\afazeres-1.6.apk`, mesma chave do 1.5: instala por cima, sem perder nada nem ativar de novo). O formato das tarefas e o login não mudam.

- **Reserva que não depende da ponte:** a agenda dos alarmes (`/alarms/list`) e a resposta dos botões do alarme (`/alarms/act`) trazem agora `resolved`, as tarefas cujo lembrete foi resolvido nas últimas 12 h e a hora da limpeza. O APK 1.6 tira do painel a notificação do alarme dessas tarefas mostrada antes dessa hora, toda vez que atualiza a agenda: ao abrir o app, ao ligar o celular, a cada ~15 min, depois de cada botão e quando o sinal do site chega.
- **Conferência enquanto há notificação no painel** (`Watch`): 2 min e 5 min depois de tocar e, enquanto ela continuar lá, a cada 15 min, por até 12 h. Com o celular parado, o Android junta esses despertares (~10 a 15 min).
- **Registro da ponte:** o APK conta cada notificação que o Chrome entrega a ele, cada sinal reconhecido e quantas resolvidas tirou, e manda ao servidor (coluna nova `alarm_devices.bridge`, criada sozinha). Em Config. › Avisos › Alarmes deste celular aparece "Ponte com o site (APK 1.6): último sinal recebido … · N notificações entregues pelo Chrome · N resolvidas tiradas do painel". Se as notificações entregues ficarem em 0, o Chrome não está passando as notificações ao APK, e a ponte não tem como funcionar.
- **Sinal mais tolerante:** o JSON é procurado também no texto longo da notificação, e cada entrega fica no log do Android.
- Na resposta do `/alarms/act`, o aviso "notificação de antes" da v35 passou a se chamar `stale` (`resolved` agora é a lista); o APK 1.5 só olha o `ok`, então nada muda para ele.
- **Testado:** 134 testes do servidor (5 novos: a agenda e o botão trazendo o que foi resolvido, uma linha por tarefa, o registro da ponte guardado e mostrado, APK antigo sem apagar o registro); 76 das regras; APK 1.6 compilado e conferido (mesma chave do 1.5, versão 1.6, código 7, só o servidor real dentro). No emulador, antes de o teste ser interrompido a pedido (lento): o APK 1.6 debug instalado, o pareamento com um servidor falso no PC e o registro da ponte chegando ao servidor; o app abriu como TWA.
- **Não testado:** a notificação do alarme saindo do painel, a conferência periódica, o sinal chegando ao APK e o registro novo em Config. › Avisos, em celular de verdade ou no emulador.


### v35, 15 de novembro: a notificação resolvida não volta, e o remédio não é concluído duas vezes

Feedback do teste de 15/11 com o APK 1.5 nos dois celulares: (A) concluir num celular não tirava a notificação do outro; (B) o remédio concluído no A55 continuava no A17, voltava depois de deslizar e acabou concluído de novo. Servidor implantado em 15/11 às 09:56 UTC, antes do app, colando o `server/worker.js` no editor do painel da Cloudflare (o envio pelo `/content` foi barrado pelo firewall do painel, com 403, até para o código igual ao que estava no ar); conferidos depois: código igual ao do commit, banco D1, segredo `GOOGLE_CLIENT_SECRET` e cron `* * * * *` iguais. O formato das tarefas, o login e o APK não mudam.

- **Diagnóstico.** No banco (só leitura): os dois celulares com alarmes nativos ativos e as duas inscrições marcadas para receber o aviso de limpar, ou seja, o aviso era mandado. O problema estava no que vinha junto:
  - **O servidor esquecia o que o alarme já tinha mostrado.** A cada atualização da agenda (~15 min, ao abrir o app, no sinal), a anotação "este celular cobre este aviso" era refeita só com os avisos futuros. O próximo push para aquele celular (justamente o de limpar) buscava em `/push/due` os avisos da última hora, e o lembrete que o alarme do Android já tinha mostrado vinha de novo, agora como notificação do site. Assim o remédio "não sumia" e, ao deslizar uma das duas, a outra aparecia ("voltou").
  - **O botão da notificação do site agia sobre a cópia do celular.** Com o app fechado, o Concluir usava a tarefa guardada no aparelho; numa tarefa que se repete e já concluída em outro, ele concluía de novo (registro duplicado no histórico, ou a ocorrência de amanhã concluída sem querer). O botão do alarme do Android tinha o mesmo risco: concluía a ocorrência seguinte.
- **Correções (servidor):** o que já tocou continua anotado como do celular (a limpeza de hora em hora apaga as anotações de avisos que saíram da fila); `/push/due` não devolve lembrete que tem um "limpar" depois dele; rota nova `/push/act`, em que o botão da notificação do site é aplicado pelo servidor na versão mais nova da tarefa (a mesma função do botão do alarme, `/alarms/act`), que devolve a tarefa e o histórico para o aparelho guardar e anota o "limpar" para os outros.
- **Notificação velha não age (regras, app, service worker e servidor):** numa tarefa que se repete, sem nenhum lembrete (nem adiamento) que já passou, a notificação é de antes: Concluir, Amanhã e Adiar não fazem nada e ela sai do painel (o APK 1.5 recebe `ok` e a tira). Amanhã e Adiar seguem essa regra também sem repetição; Concluir uma tarefa sem repetição continua valendo. Abrindo pelo botão com o app aberto, ele sincroniza antes (até 3 s) e avisa "Este lembrete já foi resolvido."
- **Sem internet ou com o servidor antigo,** o botão do site segue como antes (cópia do celular), já com a regra acima.
- **Config. › Avisos › Últimos avisos** mostra agora o aviso de limpar: "limpar 1 lembrete (fechou 1 do site, sinal ao Android)" ou "(nenhuma do site aberta…)". Se a linha aparecer com "sinal ao Android" e a notificação do alarme continuar no painel, o problema é a ponte com o APK (DelegationService).
- **Testado:** 129 testes do servidor (13 novos: anotação do alarme mantida e apagada quando o aviso sai da fila, lembrete limpo que não volta e o novo que continua vindo, `/push/act` com e sem sessão, concluindo, anotando o limpar e recusando a segunda vez, botão do alarme numa repetição já resolvida sem concluir nem empurrar a próxima); 76 testes das regras (1 novo); o service worker numa caixa de areia temporária (já apagada) com push e notificações simulados (botão indo ao servidor com o fuso do celular e guardando a tarefa e o histórico devolvidos, sem /sync nem /push/task; sinal ao Android; já resolvida sem mexer na cópia; servidor antigo pelo caminho de antes; sem internet sem concluir a próxima ocorrência; registro do limpar); o app numa origem local com dados descartáveis, apagados depois (notificação velha recusada, a que vale concluída com histórico); a v34 instalada atualizando para a v35.
- **Não testado num celular de verdade:** tudo da v35, e ainda não está provado que o sinal chega ao APK pela DelegationService (o registro novo ajuda a ver).


### v34 e APK 1.5, 14 de novembro: notificação resolvida sai dos outros aparelhos; tocar abre a tarefa

Feedback de uso: (1) tocar na notificação abria Hoje, e não a tarefa; (2) concluir ou adiar num aparelho deixava a mesma notificação nos outros ("tenho que ver tudo 2x"); (3) em 14/11 o remédio tocou às 5h depois de concluído no app. Servidor implantado em 14/11 às 12:17 UTC, antes do app (pelo `/content`; banco D1, segredo e cron conferidos iguais antes e depois). Falta **instalar o APK 1.5** nos celulares (`C:\Python - local\apk-afazeres\afazeres-1.5.apk`, mesma chave: instala por cima). O formato das tarefas e o login não mudam.

- **Tocar no alarme do Android abre a tarefa** (`#notif/open/<id>`), como o aviso do site já fazia. Precisa do APK 1.5.
- **Resolveu num aparelho, some dos outros:** quando um lembrete que já tocou é concluído, adiado, dispensado ou mudado (no app, pelo botão da notificação do site ou pelo alarme do Android), o servidor anota "limpar" e, em até 1 minuto, manda um aviso silencioso aos **outros** aparelhos, que fecham aquela notificação (só a que apareceu antes da limpeza).
  - Como o servidor sabe: a agenda que o app envia agora traz a lista de tarefas com lembrete pendente (`due`) e a hora em que olhou; o botão do site manda `due: false` por `/push/task`; o `/alarms/act` confere depois de aplicar. Vale para o que tocou nas últimas 12 horas, uma vez por toque.
  - Só recebe esse aviso o aparelho com o app novo (o service worker pede `clear: true`); os de versão antiga não recebem, para não aparecer aviso em branco.
  - O Chrome exige que todo push mostre alguma notificação. Se, depois de limpar, não sobrar nenhuma do app no painel, aparece por 4 s um aviso discreto "Lembrete resolvido em outro aparelho", que some sozinho. No celular com o APK 1.5 o sinal ao Android cumpre esse papel e não aparece nada.
- **No próprio aparelho:** ao abrir o app e depois de cada sincronização, ele fecha as notificações de tarefas que não estão mais pendentes. A devolvida pelo "mostrar de novo" fica enquanto o lembrete de hoje existir.
- **Ponte do site para o Android (APK 1.5):** quando os lembretes mudam, o app web (e o service worker, num aviso de limpar ou num botão da notificação) mostra uma notificação-sinal "Atualizando os lembretes" com um JSON no texto, só em aparelho com APK 1.5 e alarmes ativos. Ela vai pelo Chrome até a `DelegationService` do APK, que não a mostra, tira as notificações de alarme resolvidas e refaz a agenda dos alarmes na hora (sem internet, assim que voltar). Antes, o Android só sabia da mudança na atualização de ~15 min, adiada por horas com o celular parado.
- **Conferência na hora de tocar, mais paciente:** 6 s e mais uma tentativa de 3 s (antes 3 s). Sem resposta, ainda toca.
- **Servidor:** linhas `kind = 'clear'` na `push_queue` (não entram na agenda dos alarmes nem são apagadas por uma agenda nova) e coluna nova `push_subs.clear_ok` (criada sozinha).
- **Testado:**
  - 116 testes do servidor (16 novos: limpar o que tocou e saiu da lista de pendentes, sem repetir, versão antiga do app sem limpeza, só até a hora em que o aparelho olhou, aviso só para os outros aparelhos e só para os que entendem, o service worker antigo sem aviso de limpar, agenda nova sem apagar a limpeza pendente, `/push/task`, alarme do Android limpando nos outros e não no próprio celular).
  - O app com o servidor rodando em memória numa página temporária (já apagada): a agenda levando `due`; concluir no app anotando a limpeza só para os outros; notificação da tarefa concluída fechada no próprio aparelho, a de tarefa desconhecida e a devolvida mantidas, a normal fechada ao dispensar; sinal ao Android em silêncio quando a agenda muda (simulando APK 1.5).
  - O service worker carregado numa caixa de areia com push e notificações simulados: fecha a notificação resolvida e mantém a mais nova que a limpeza; com outra notificação no painel não mostra nada; sem nenhuma, o aviso discreto; com APK 1.5, o sinal; aviso normal aparecendo como antes; botão Concluir mandando `due: false` e o sinal.
  - Service worker da v33 atualizando para a v34; 75 testes das regras.
  - APK 1.5 compilado e conferido (mesma chave, versão 1.5, código 6, só o servidor real). No emulador, antes de ele ser fechado a pedido (o PC não tem memória para ele): o alarme nativo tocando e o toque abrindo `?apk=15#notif/open/<tarefa>`.
- **Não testado num celular de verdade:** a notificação sumindo do outro celular; o sinal chegando ao APK pela `DelegationService` (não deu para provar no emulador); o aviso discreto do Chrome; a conferência mais paciente às 5h com o celular parado.

### v33, 13 de novembro: devolver os lembretes ao painel, de Hoje e de Config.

Feedback de uso: a opção da v32 não foi encontrada (ficava no cartão do lembrete e no menu da tarefa), e seria mais prático um botão só para todos. Só app.

- **Hoje, no cabeçalho:** ícone de sino com a seta de voltar, ao lado da Busca. Aparece só quando há lembrete para devolver e as notificações estão liberadas. Um toque põe de novo no painel **todos** os lembretes de tarefas abertas que já tocaram: os de hoje (mesmo dispensados) e os de dias anteriores ainda pendentes, até 20, os mais recentes.
- **Sem duplicar:** antes, o app pergunta ao Chrome quais notificações dele ainda estão no painel e pula essas; tocar de novo não cria cópias. As devolvidas entram em silêncio, da mais antiga para a mais nova (a mais recente fica no topo). Lembrete de dia anterior diz o dia ("Lembrete de ontem, 09:00").
- **Ficam de fora:** tarefa concluída ou na Lixeira, lembrete adiado (Adiar, Amanhã) que ainda não chegou na hora nova, e lembrete de dia anterior dispensado no X.
- **Config. › Avisos › "Tirou uma notificação sem querer?"**: a mesma lista, do mais novo ao mais antigo, com **Mostrar de novo** em cada um.
- **Menu da tarefa (⋯):** "Mostrar a notificação de novo" continua, agora também em silêncio e respeitando o adiamento. O sino saiu do cartão do lembrete (ficou só o X), para não haver dois sinos na tela.
- **Limitação:** no celular com os alarmes do APK ativos, a notificação do alarme é do Android e o app não a enxerga; se ela ainda estiver no painel, a devolvida aparece ao lado. Quando foi tirada sem querer, não há duplicata.
- Testado numa origem local com dados descartáveis (a demo), apagados depois: a v32 instalada atualizando para a v33; ícone escondido com notificação bloqueada e visível quando liberada; um toque devolvendo o de ontem pendente e o de hoje dispensado, pulando o que já estava no painel, o adiado e o de ontem dispensado; segundo toque sem cópias; com o painel vazio, os três em ordem; menu e lista de Config.; celular 375 px e notebook, claro e escuro; 75 testes das regras. As notificações foram simuladas (o navegador do teste bloqueia notificações).
- **Não testado:** num celular de verdade (notificações aparecendo em silêncio, o Chrome dizendo quais ainda estão no painel, os botões delas).

### v32, 13 de novembro: mostrar a notificação de novo

Feedback de uso: ao deslizar sem querer, a notificação some do painel e não havia como trazê-la de volta. Só app: o servidor e os dados não mudam.

- **No cartão do lembrete em Hoje** ("Lembrete agora"), um sino ao lado do X: põe o lembrete de novo no painel de notificações, com Concluir e o segundo botão de sempre.
- **No menu da tarefa** (⋯ ou segurar): "Mostrar a notificação de novo".
- Vale para tarefa aberta com lembrete pendente ou com um lembrete de hoje que já passou, mesmo depois de Dispensar.
- Aparece também no celular com os alarmes do APK ativos (o app normalmente não repete o que o Android já tocou; aqui foi pedido).
- Com as notificações bloqueadas ou desligadas, avisa e indica Config. › Avisos.
- Testado numa origem local com dados descartáveis (a própria demo), apagados depois: a v31 instalada atualizando para a v32; o sino e o item do menu aparecendo só quando há lembrete (também depois de Dispensar); a notificação montada com o título, "Lembrete das HH:MM", os dois botões e o aviso por cima (simulando a permissão liberada e os alarmes do APK ativos, porque o navegador do teste bloqueia notificações); o aviso de bloqueadas; celular 375 px, claro e escuro; 75 testes das regras.
- **Não testado:** a notificação aparecendo de verdade num celular (o navegador do teste bloqueia), e os botões dela.

### v31, 12 de novembro: modo demonstração (?demo=1)

Para mostrar o app a outras pessoas sem os seus dados: **https://brunoignr-code.github.io/tarefas/?demo=1**. Mesmo GitHub Pages, sem servidor novo, repositório novo ou custo. Só app: o servidor não muda.

- **Banco separado:** a demonstração abre o IndexedDB `tarefas-demo` no navegador de quem abre. O banco `tarefas` (as suas tarefas) nunca é aberto, nem se você abrir a demo no seu próprio Chrome.
- **O que é dividido na mesma origem foi separado:** as preferências da demo no localStorage ganham o prefixo `demo:` (tema, aviso de notificação escondido, bateria, alarmes); o service worker manda os botões de um lembrete da demo só para a aba da demo (com `?demo=1`) e nunca mexe no banco `tarefas` por causa deles; os avisos e ações do app de verdade não vão para a aba da demo. A inscrição de avisos não é lida nem desfeita.
- **Dados de exemplo montados na hora** (`js/demo.js`), com datas relativas a hoje: listas Casa, Saúde e Finanças (no grupo Pessoal) e Trabalho; tarefas de hoje e da semana, uma atrasada (prazo ontem) e duas paradas, academia segunda e quarta, e-mails em dias úteis, lembretes, etapas, tags, importantes e concluídas no histórico. Nenhum lembrete começa vencido: o que já passou hoje (academia às 7h, vitamina às 8h) aparece como feito. "Enviar o relatório da semana" avisa 3 minutos depois de abrir, para mostrar o lembrete chegando. Os dados são remontados quando a demo abre num dia diferente.
- **Faixa no topo:** "Demonstração · os dados são de exemplo e ficam só neste navegador", com **Recomeçar** (volta aos dados de exemplo e às preferências da demo) e **Sair** (abre o app normal).
- **Desligado na demo:** conta e sincronização, entrar com Google, backup (arquivo e Drive), avisos com o app fechado, alarmes do APK e a conferência da bateria; Config. explica cada um. `sync.js`, `push.js` e `google.js` também recusam qualquer chamada na demo, por garantia. Lembretes com o app aberto funcionam. Anotar funciona como no app normal.
- **Atenção num aparelho que já tem o app:** a primeira abertura do link depois da publicação ainda pode mostrar o app normal (com os seus dados, sem mexer neles), porque o service worker antigo responde com a versão guardada. Recarregue. Antes de mostrar a alguém no seu celular, abra o link uma vez.
- **Testado** numa origem local (127.0.0.1) com dados descartáveis, apagados depois: atualização com a v30 já instalada (primeira abertura mostra o app normal, a seguinte já é a demo); banco `tarefas` e localStorage do app normal idênticos antes e depois de usar a demo (inclusive mudando o modo e escondendo o aviso dentro dela); nenhuma requisição ao `tarefas-sync` nem ao Google; anotar "pagar luz sexta 9h" (sexta 9h, lembrete junto) e "aula de inglês toda segunda e quarta 19h" (seg e qua, 19h); o lembrete de 3 minutos vencendo com o app aberto e Concluir pelo cartão; Recomeçar; dados remontados num dia novo; Sair voltando ao app normal com tudo igual; botão de notificação do app normal indo só para a aba normal com a demo aberta ao lado; celular 375 px e notebook, claro e escuro; 75 testes das regras (1 novo: dados de exemplo em várias horas do dia, sem lembrete vencido).
- **Não testado:** num celular de verdade; a notificação do sistema na demo e os botões dela (o navegador do teste tem notificação bloqueada), inclusive com o app instalado; a demo aberta pelo APK.

### v30, 12 de novembro: alarmes nativos no APK 1.4 (fase 1 e fase 2)

O lembrete passa a tocar como alarme do Android, no próprio celular: na hora, com o celular parado, bloqueado, em repouso profundo ou sem internet. Concluir, Amanhã e Adiar 10 min funcionam direto na notificação, sem abrir o app. **Precisa implantar o servidor**, publicar o app e **instalar o APK 1.4** em cada celular (`C:\Python - local\apk-afazeres\afazeres-1.4.apk`, mesma chave do 1.3: instala por cima, sem perder nada).

- **Como ativar:** no app instalado, Config. › Avisos › **Alarmes deste celular** › **Ativar alarmes deste celular**. O app web gera um código de uso único; o Android troca por uma **chave de alarme** própria (decisão de 12/11), presa à sessão daquele celular: sair do aparelho, "Sair dos outros aparelhos" ou a sessão vencer apagam a chave e os alarmes param. A chave só lê a agenda de avisos, confere avisos e aplica os três botões; não serve como sessão. No APK 1.3 o painel pede para instalar o 1.4.
- **Alarme exato comum** (decisão de 12/11), sem o ícone de despertador. A agenda dos próximos 3 dias (até 150 avisos) vem do servidor ao abrir o app, ao ligar o celular, a cada ~15 min e depois de cada botão; fica guardada no celular para reagendar sem internet. Aviso que venceu com o celular desligado (até 1 hora) aparece ao ligar.
- **Na hora de tocar,** com internet, o Android confere em até 3 s se o aviso ainda vale (tarefa concluída ou mudada em outro aparelho não toca); sem internet, toca assim mesmo.
- **Sem aviso repetido:** o servidor anota quais avisos cada celular agendou (só quando o Android permite alarme exato e notificação) e não manda push deles para aquele celular; o que é novo (criado em outro aparelho entre uma atualização e outra) continua vindo por push. Com o app aberto, ele não mostra a notificação do sistema por cima do alarme.
- **Botões sem abrir o app:** o servidor aplica as mesmas regras do app (agora embutidas também no `server/worker.js` por `tools/build_sw.py`) com o relógio do celular (fuso informado pelo Android) e devolve a agenda nova. Concluir numa repetição registra no histórico. Sem internet, a notificação vira "Sem conexão agora. Toque para resolver no app" e o app abre já na ação.
- **Servidor:** tabelas novas `alarm_codes`, `alarm_devices` e `alarm_covered` (criadas sozinhas); rotas `/alarms/pair`, `/alarms/status` e `/alarms/revoke` (com a sessão) e `/alarms/claim`, `/alarms/list`, `/alarms/check` e `/alarms/act` (com a chave do celular). O formato das tarefas não mudou.
- **Testado:**
  - 100 testes do servidor (30 novos: código de uso único e vencido, chave errada, chave que não vale como sessão, agenda de 3 dias, "não agendado não conta", push que não repete e o que é novo que vai, botões com o relógio de Brasília inclusive na repetição com histórico, sair do aparelho corta).
  - APK debug no emulador do Android Studio (Android 17), com um servidor falso no PC (nada encostou na sua conta): pareamento pelo mesmo link do app web, alarmes exatos agendados, **alarme tocando no segundo certo com a tela desligada e o Android forçado ao repouso profundo**, notificação com os 3 botões, Concluir sem abrir o app, aviso que deixou de valer não tocando, alarme antigo cancelado, atualização periódica e reagendamento depois de reiniciar o celular. O primeiro teste achou e corrigiu uma permissão que faltava (`ACCESS_NETWORK_STATE`).
  - O app web com o servidor em memória: painel no APK 1.3 e no 1.4, Ativar (o link para o Android, com volta para Avisos), Ativos, Desativar; 74 testes das regras; service worker da v29 atualizando para a v30.
  - APK 1.4 release conferido: mesma chave do 1.3, versão 1.4 (code 5), só o servidor real dentro.
- **Não testado num celular de verdade:** tudo do APK 1.4 nos seus Samsung (permissões, notificação, alarme com a One UI, botões com o fuso de verdade, economia de bateria), o caminho "sem internet" dos botões e a chave caindo depois de sair do aparelho (testada no servidor, não no Android).

### v29, 12 de novembro: fase 0 da confiabilidade dos avisos

Primeiro passo para o alarme ficar mais garantido, só com web e servidor. A solução definitiva é o alarme nativo no APK (fase 1, ainda não começada). **Precisa implantar o servidor** (`server/worker.js`).

- **Conferência da bateria** em Config. › Avisos, só no Android: os passos para o Afazeres e o Chrome ficarem em "Sem restrições" e, nos Samsung, em "Apps que nunca entram em suspensão" (e fora de "em suspensão profunda"), seguidos de "Testar com o app fechado". "Já conferi neste aparelho" fecha o painel (guardado só no aparelho). O app não consegue abrir essas telas do sistema pelo navegador, por isso mostra o caminho.
- **Aviso atrasado não se perde:** o push agora vale por 1 hora no Firebase (antes 15 min), e o aparelho busca no servidor os avisos da última hora (antes 15 min). Um celular sem rede por um tempo (metrô, modo avião) recebe o lembrete quando a rede volta, em vez de nunca. Sem internet, o service worker também olha a última hora nas tarefas guardadas.
- **Pontualidade:** medido antes, o cron roda por volta do segundo 18 de cada minuto; como os lembretes são em hora cheia de minuto, o atraso típico é de ~20 s. Trocar por um disparo exato da Cloudflare (Durable Objects) exigiria reenviar o servidor mexendo nas ligações do banco e do segredo, um risco que não compensa 20 segundos. Ficou de fora.
- Testado: 70 testes do servidor (o push com validade de 1 hora incluso); painel da bateria num Android simulado (375 px), abrir e fechar, "Já conferi"; dados descartáveis apagados depois.
- **Não testado no celular de verdade:** os caminhos exatos das telas em cada modelo (os nomes mudam entre versões do Android e da One UI) e o aviso chegando depois de um tempo sem rede.

### v28, 12 de novembro: Salvar na cor de destaque

Feedback de uso: no modo claro, o Salvar da janela da tarefa era branco e se confundia com a página atrás da barra escura (contraste 1,07 com o fundo). Agora usa a cor de destaque nos dois modos: verde com texto branco no claro, como era no escuro (verde-claro com texto escuro). Só tela.

- Contraste do texto sobre o botão nas 8 cores de destaque: de 5,8 a 7,6 no claro e de 8,5 a 9,4 no escuro (o mínimo recomendado é 4,5).
- O + da barra de navegação continua branco no claro.
- Testado no navegador (369 px), claro e escuro, com dados descartáveis apagados depois.

### v27, 12 de novembro: aviso quando as notificações estão desligadas

Feedback de uso: o A17 instalou o app com as notificações bloqueadas e nada avisava; depois de liberar, funcionou. Só tela: sem mudança no servidor, no login ou nos dados.

- **Cartão em Hoje e no topo de Config.**, só quando há tarefas abertas com lembrete, com o motivo e o botão certo:
  - **Bloqueadas** ("Notificações bloqueadas neste aparelho · Os lembretes não vão tocar"): **Como liberar** abre os passos. No app instalado: segurar o ícone › Informações do app › Notificações. No navegador: ícone ao lado do endereço › Permissões. Inclui a dica da economia de bateria ("Sem restrições"). Nesse estado o app não pode pedir de novo.
  - **Ainda não liberadas:** **Liberar** pede a permissão e, com a conta conectada, já liga "Receber neste aparelho".
  - **Liberadas, mas só com o app aberto** (conta conectada e "Receber neste aparelho" desligado): **Ativar** liga os avisos com o app fechado.
  - **Agora não** esconde por 7 dias, só neste aparelho.
- O cartão se atualiza quando a permissão muda (pelo Android, pelo navegador ou ao voltar para o app).
- Testado no navegador (369 px), numa origem local sem conta, com dados descartáveis apagados depois: bloqueadas (o navegador do teste estava bloqueado de verdade), ainda não liberadas (simulado), em Hoje e em Config., Como liberar e Agora não; 74 testes das regras.
- **Não testado:** o caso "só com o app aberto" (precisa de conta conectada) e os passos do app instalado num celular de verdade.

### v26, 12 de novembro: avisos entre celulares que não se perdem

Feedback de uso: tarefa criada no A17 para avisar no minuto seguinte; o A55 avisou uma vez e falhou em outras três (com e sem economia de bateria, até com a tela ligada). Ao abrir o app, as tarefas estavam lá, sem notificação. **Precisa implantar o servidor** (`server/worker.js`) **antes de publicar o app**.

- **Agenda que não chegava ao servidor:** o aparelho que cria a tarefa esperava 1,5 s para sincronizar e só então mandava a agenda de avisos. Bloquear o celular ou trocar de app nesse intervalo congelava a página, e o servidor nunca soube do aviso. Agora, ao sair da tela, o app sincroniza e manda a agenda na hora (medido: 70 ms em vez de 1,5 s).
- **Agenda descartada:** uma mudança feita enquanto outra agenda estava sendo enviada (criar e logo ajustar o lembrete) era descartada até a sincronização seguinte, 60 s depois, que não roda em segundo plano. Agora ela vai logo depois do envio em andamento.
- **Requisição presa:** sincronização e agenda têm tempo limite de 20 s; antes uma conexão presa podia travar os envios até reabrir o app.
- **Agenda de aparelho atrasado apagava a dos outros (servidor):** cada envio substituía a fila inteira de avisos ainda não enviados, montada com as tarefas de quem enviou. Um aparelho desatualizado (em especial o botão Concluir, Amanhã ou Adiar de uma notificação, que roda com o app fechado e as tarefas guardadas naquele celular) apagava os avisos que outro tinha acabado de pôr. Agora:
  - a agenda vem com `since` (até onde o aparelho sincronizou); o servidor guarda o maior (`meta.pushScheduleSince`) e ignora agendas mais antigas, respondendo `stale`; o app então sincroniza e reenvia;
  - o botão da notificação troca só os avisos daquela tarefa, pelo endereço novo `/push/task` (um servidor antigo responderia 404 em vez de apagar a fila);
  - versões antigas do app (sem `since`) continuam valendo como antes.
- **Inscrição trocada pelo Chrome:** quando o Chrome renova a inscrição de push, o service worker agora se inscreve de novo e avisa o servidor sozinho. Antes, o servidor recebia "410" no endereço velho e apagava o aparelho, que só voltava a receber ao abrir o app.
- **Config. › Avisos › Últimos avisos que chegaram a este aparelho:** as 5 últimas chegadas, com o resultado ("1 aviso mostrado", "app aberto: ele mesmo avisou", "o servidor não reconheceu este aparelho", "o Chrome trocou a inscrição; renovada sozinha"). Se depois de um teste nada aparecer ali, o push não chegou ao aparelho.
- Testado no navegador: 70 testes do servidor (11 novos: agenda com `since`, aparelho atrasado ignorado, troca por tarefa, versão antiga); 74 das regras; o app com o `server/worker.js` rodando em memória numa página temporária (já apagada): criar tarefa, sair da tela logo depois, duas mudanças durante um envio lento, corrida entre dois aparelhos (a agenda atrasada foi ignorada e o app reenviou a completa), botão da notificação pelo `/push/task`, push chegando e mostrando o aviso, inscrição renovada; service worker da v25 já instalado atualizando para a v26.
- **Não testado no celular de verdade:** push real entre o A17 e o A55 (depende do Firebase/Chrome e da bateria do Android) e a renovação automática da inscrição.

### v25, 12 de novembro: grupos de botões que fecham certinho

Só tela (feedback de uso: os botões do Repetir quebravam em 4 + 2). Sem mudança nos dados, no servidor ou no login.

- **Como funciona:** os grupos de botões viraram grades de colunas iguais. Quantas colunas cabem é decidido pela largura real da área (container query), medida em `rem`; por isso acompanha o tamanho da letra de Config. › Aparência. Nunca sobra um botão sozinho nem uma linha pela metade.
- **Repetir:** Não repete, Diária, Semanal, Quinzenal, Mensal e Anual em 2 ou 3 colunas, e **Dias da semana** numa linha inteira embaixo (com 4 colunas, em tela larga e letra pequena, ele ocupa as duas casas que sobram da segunda linha).
- **Quando** e o atalho do **seletor de data** (Hoje, Amanhã, Próx. semana, Sem data): 2×2 no celular, 4 numa linha quando cabem. No lembrete, sem "Sem data": 3 numa linha, ou 2 e o terceiro na linha inteira.
- **Dias úteis · Fim de semana:** lado a lado, um em cima do outro só se não couberem. "Todos" saiu (é o mesmo que Diária).
- **Bolinhas D S T Q Q S S:** crescem com a letra (até 2,75 rem) e encolhem juntas em tela estreita; a primeira e a última ficam alinhadas às bordas dos botões.
- **Folha Anotar (celular):** Hoje · Amanhã · Repetir · lista em 2×2, e **Anotar e abrir · Anotar outra** nas mesmas duas colunas (antes 3 + 1 e larguras diferentes). Nome de lista comprido termina em "…".
- Medido no navegador em 320, 360/369, 412 px e no painel do notebook, com letra 11, 14, 16,25 e 18 px: nenhum texto cortado, nenhuma linha pela metade, nada passando da largura. Service worker da v24 já instalado atualizando para a v25.
- **Não testado no celular de verdade:** a aparência no seu aparelho, com a letra que você usa.

### v24, 12 de novembro: repetir em dias específicos da semana

Sem mudança no servidor, no login ou no formato dos dados: usa o `repeat.weekdays` (0 = domingo a 6 = sábado) que as regras já aceitavam.

- **Por que parecia não funcionar:** na janela da tarefa, os dias só apareciam depois de tocar em Semanal e vinham todos desmarcados. Marcar segunda e quarta numa quinta deixava o Quando na quinta, então a tarefa continuava em Hoje, como se nada tivesse mudado.
- **Janela da tarefa:** botão novo **Dias da semana** no Repetir (entre Semanal e Quinzenal), sem o "A cada". Ao escolher Semanal, Dias da semana ou Quinzenal, o dia do Quando (ou de hoje) já vem marcado. Atalhos **Dias úteis**, **Fim de semana** e **Todos** embaixo das bolinhas. Ao mudar os dias, o **Quando vai para o primeiro dia marcado** (o lembrete do mesmo dia vai junto) e aparece "Quando foi para seg, 16/11, o primeiro dia marcado". A conta parte do Quando escolhido (ou do que a tarefa tinha ao abrir), e não empurra a data para a frente a cada toque. Mudar só o Quando para um dia não marcado não mexe nos dias: numa tarefa que já repete, continua perguntando "Só desta vez?" (v19).
- **Folha Anotar:** o Repetir ganhou **Dias da semana…**, que abre "Repetir nos dias" com as bolinhas, os mesmos atalhos e **Pronto**. O Quando também vai para o primeiro dia marcado.
- **Texto digitado:** entende "toda segunda e quarta", "todas as terças e quintas", "segundas, quartas e sextas", "às terças", "todo dia útil", "dias úteis", "de segunda a sexta" (qualquer intervalo, como "de sexta a domingo"), "todo fim de semana", "nos fins de semana" e "quinzenal às terças e quintas". A primeira vez é o próximo desses dias (hoje, se hoje for um deles e a hora ainda não passou). "Entregar em 5 dias úteis" e "reunião segunda" continuam como antes (sem repetição).
- **Resumo da repetição:** "dias úteis" e "fins de semana" no lugar de "semanal (seg, ter, qua, qui, sex)".
- Testado no navegador, numa origem local sem conta, com dados descartáveis apagados depois: 74 testes das regras (5 novos); janela da tarefa no celular (375 px) e no notebook (1280 px, painel à direita); Dias da semana, atalhos, Quando e lembrete indo para segunda, salvar e reabrir com o botão certo, "Sair sem salvar?" ao marcar um dia, "Só desta vez?" ao mudar só a hora; folha Anotar com Dias da semana… e com o texto digitado; service worker da v23 já instalado atualizando para a v24.
- **Não testado no celular de verdade:** tocar nas bolinhas dos dias com o dedo e a folha "Repetir nos dias" com o teclado aberto atrás.

### v23, 12 de novembro: letras em harmonia e o redesenho "linha livre" em todas as telas (lotes 3 a 7)

Só tela: sem mudança no servidor, no login ou no formato dos dados das tarefas.

- **Letras (feedback de uso):** uma escala só para o app inteiro (seis tamanhos: .78, .88, 1, 1.12, 1.32 e 1.5 rem) e três pesos (500 no texto, 600 em títulos de tarefa, rótulos e botões, 700 só em títulos de tela e de cartão). Antes havia mais de 15 tamanhos e pesos até 900, o que fazia as telas parecerem de fontes diferentes. Tudo menor que na v22.
- **10 tamanhos de letra** em Config. › Aparência (antes 5), com botões A− e A+, um indicador de dez passos e uma prévia. Do menor (11 px) ao maior (18 px); o padrão é o 5 (14 px). A escolha antiga é convertida sozinha (Muito pequena → 3, Pequena → 4, Normal → 5, Grande → 7, Muito grande → 9). Fica guardada no aparelho (`textSize`), como antes.
- **Lote 3, Próximos:** cabeçalho com Lista · Calendário · Kanban; a Lista virou um ramo com um ponto por dia e a hora (ou "dia") de cada tarefa; o Calendário ficou num cartão com dias em forma de folha e um ponto nos dias com tarefas; o Kanban tem o quadradinho da lista e cada tarefa num cartão. Seletor de data e horário com a data em letra grande, dias em folha e horas e minutos em folhas.
- **Lote 4, janela da tarefa:** cabeçalho na cor de destaque com o título (que agora quebra em várias linhas; Enter continua salvando), cartões para Quando, Repetir (botões Não repete, Diária, Semanal, Quinzenal, Mensal, Anual no lugar da lista de escolha), Etapas, Notas e Mais opções, e a barra escura embaixo (Lixeira, Duplicar, Pular, Concluir e Salvar; com letra grande, Concluir fica só com o ícone). Repetir e Mais opções abrem na própria janela, e não numa folha separada como nas pranchetas, para não mexer nas regras da v18 e da v19. "Só desta vez?" mostra o de → para num ramo. Menus, Mover, Adiar e as perguntas viraram folhas de baixo.
- **Correção:** trocar de Quinzenal para Mensal (ou Anual, ou Diária) deixava "a cada 2". Agora volta para "a cada 1".
- **Lote 5, Listas:** cabeçalho com atalhos para Importantes, Tags, Concluídas e Lixeira; listas em cartões por grupo; quadradinho com o emoji ou, sem emoji, a inicial na cor da lista; "+ Nova lista" tracejado. A lista aberta tem Ordenar, Selecionar e o menu no cabeçalho. Organizar tem o botão Pronto. Tags mostra as tags como atalhos no cabeçalho. Concluídas virou um ramo por dia. Lixeira tem Restaurar tudo e Esvaziar no cabeçalho. Seleção de várias com cabeçalho e barra escuros (a barra de navegação some enquanto seleciona). As tarefas de cada tela ficam num cartão-folha só.
- **Lote 6, Busca e Config.:** a Busca tem o campo e "Incluir concluídas" no cabeçalho, e um botão de voltar para a tela anterior. Config. tem o cartão da sincronização e as cinco partes num cartão; as subtelas têm cabeçalho com "Config." para voltar; os painéis viraram cartões-folha (aparelhos conectados inclusos).
- **Lote 7, notebook:** lateral na cor de destaque; na área central, o cabeçalho fica sobre o fundo e o campo de anotar fica no alto, logo abaixo do título; a partir de 1100 px de largura, a tarefa abre num painel à direita (com a lista ainda à vista atrás de um véu leve; continua sendo uma janela, para manter o "Sair sem salvar?").
- Testado no navegador, numa origem local sem conta, com dados descartáveis apagados depois: 69 testes das regras e 59 do servidor; celular (375 px) e notebook (1280 px), claro e escuro, letra 1 e 10 sem nada passando da largura da tela; Repetir pelos botões, seletor, "Só esta vez", "Sair sem salvar?", Enter no título, menu, seleção, painel à direita; service worker da v22 já instalado atualizando para a v23, com a letra antiga convertida.
- **Não testado no celular de verdade:** a janela da tarefa com o teclado aberto (título de várias linhas e barra de baixo), a barra escura da seleção sobre a área de gestos, o Kanban rolando de lado com o dedo e o tamanho de letra 10 num celular pequeno.


### v22, 11 de novembro: redesenho "linha livre", lotes 1 e 2 (fundação, Hoje e anotar)

Segue o `ROTEIRO-REDESENHO.md`. Só tela: sem mudança no servidor, no login ou no formato dos dados.

- **Cores:** cartões em papel (`--surface` #FFFEFA) e variáveis novas `--stem` (ramo), `--bar` (barra flutuante), `--head` (cabeçalho: a cor de destaque no claro, `--banner` no escuro). As 8 cores de destaque e o modo escuro continuam valendo. O aviso de rodapé virou pílula escura nos dois modos.
- **As cinco peças** como classes: `.hero` (cabeçalho), `.leaf-card` (cartão-folha), `.ramo` (linha com folhas), barra flutuante (`.nav` no celular) e folha de baixo (`dialog`, cantos 10/34 px, alça).
- **Barra flutuante escura no celular:** Hoje · Próximos · **+** · Listas · Config. O número de tarefas continua na aba Hoje. **Busca** saiu da barra: ícone no cabeçalho de Hoje, Próximos e Listas; a tecla `/` continua. No note, a lateral é a mesma de antes (com Busca).
- **Telas de edição sem barra:** Config. por dentro e Organizar escondem a barra (têm o voltar).
- **Hoje:** cabeçalho na cor de destaque com dia da semana, data, Buscar e Selecionar; uma folha por tarefa ("2 de 6 feitas"); faixa da semana (ponto nos dias com tarefas; tocar num dia abre Próximos › Lista rolado até ele). Tarefas num **ramo tudo por horário**: atrasadas primeiro; depois feitas (hora em que foram concluídas) e abertas (hora do lembrete) misturadas; as abertas sem hora ficam na hora atual (as que vieram de dias anteriores, antes de todas). As feitas hoje aparecem no ramo (não há mais o "Feitas hoje" dobrável). O botão ⋯ continua em todas as linhas.
- **Cartão "A seguir"** no lugar da pilha de cartões de lembrete: o lembrete vencido mais antigo, com Concluir, Adiar e o X de dispensar; "e mais N" passa para o seguinte. Sem vencido, o próximo lembrete de hoje (sem X); sem nenhum, o cartão some.
- **Hoje vazia:** cartão "Nada para hoje" com "Anotar uma tarefa" e as três dicas num ramo.
- **Anotar no celular:** o campo fixo virou o **+**, que abre a folha "Anotar em <lista>" com o teclado, o "Entendi assim" em ramo, os botões de um toque e **Anotar e abrir** / **Anotar outra**. O Enter segue Config. › Geral › Depois de anotar. Fecha tocando fora, com Esc ou com o voltar do Android. Telas sem campo (Listas, Busca, Config.) anotam sem data na lista padrão. A tecla N e o atalho `?novo=1` abrem a mesma folha; no note, focam o campo fixo, que continua no rodapé até o lote 7.
- **Compartilhar do Android** agora abre a folha já com o texto (antes criava a tarefa direto); o resto do texto e o link vão para a nota, sem data e na lista padrão, como antes. Só fica criada ao tocar em Anotar.
- **Adiar:** folha nova com o horário de cada opção e, nas tarefas que se repetem, o aviso de que adiar muda só o lembrete.
- **Lembrete seguindo o Quando (correção):** ao anotar só com a hora ("pagar luz 10h"), o lembrete ia para o dia da hora (amanhã, se já tinha passado) e o Quando ficava no dia da tela (hoje em Hoje, amanhã em Próximos). Com os dois em dias diferentes, a janela da tarefa tratava o lembrete como escolhido à parte e não o mudava junto com o Quando. Agora os dois nascem no mesmo dia: em Hoje, o dia da hora; num dia futuro da tela, esse dia. Nas listas (sem data) continua só o lembrete. Tarefas já criadas assim continuam com os dias separados: ajuste o Lembrar uma vez para o mesmo dia do Quando e ele volta a acompanhar. Testado: mudar dia, hora, os dois, tarefa sem hora, repetição com "Só esta vez" e "Esta e as próximas".
- **Capa** na cor de destaque, com a folha de papel sem o quadrado do ícone (`icons/capa-folha.svg`).
- O `index.html` pede ao Chrome para encolher a página quando o teclado abre (`interactive-widget=resizes-content`), para as folhas de baixo ficarem acima do teclado.
- Testado no navegador (celular 375 px e note 1280 px, claro e escuro, Roxo com letra Muito grande, sem nada cortado nem rolagem lateral), numa origem local sem conta, com dados descartáveis apagados depois: 69 testes das regras e 59 do servidor; service worker da v21.1 já instalado atualizando para a v22; folha de anotar (abrir, Anotar outra, Anotar e abrir, Esc, voltar, tocar fora, a partir de Listas), "e mais N", Adiar, faixa da semana, `/` e `N`.
- **Não testado no celular de verdade:** o teclado com a folha de anotar (posição acima do teclado), o voltar do Android fechando a folha, o Compartilhar abrindo a folha, a barra com a área de gestos do Android e a cor da barra de status em Hoje.
- Ainda com o visual antigo (lotes 3 a 7): Próximos, seletor de data, janela da tarefa, menus, Listas, Busca, Config. e o note.


### v21, 11 de novembro: sessões que vencem, aparelhos conectados e Drive que tenta de novo

- **Sessões que vencem:** cada aparelho sai sozinho depois de **90 dias sem abrir o app**; cada uso renova (o servidor grava o último uso no máximo uma vez por hora). As sessões que já existiam passaram a contar a partir da troca: nenhuma caiu.
- **Aparelhos conectados** em Config. › Conta: nome tirado do navegador ("Android (modelo) · Chrome", "Windows · Chrome"), último uso e desde quando está conectado; **Sair** em cada aparelho e **Sair dos outros aparelhos**. Num celular perdido, use isso em vez de trocar a senha (trocar a senha continua encerrando os outros também). Sessões antigas aparecem como "Aparelho" até serem usadas de novo.
- **Avisos ligados à sessão:** a inscrição de notificações de cada aparelho fica ligada à sessão dele; sair (ou a sessão vencer) apaga a inscrição, e o `/push/due` não entrega mais títulos de tarefas a um aparelho sem sessão. O app reenvia a inscrição ao abrir, para ligar as de antes da v21; "Sair dos outros aparelhos" apaga também as antigas ainda sem dono.
- **Backup do Drive tenta de novo** 3 horas depois de um erro (antes, só no dia seguinte). O cron também apaga, uma vez por hora, as sessões vencidas e os avisos delas.
- **Servidor:** novas rotas `/sessions/list`, `/sessions/revoke`, `/sessions/revoke-others`. Colunas novas criadas sozinhas no D1 (`sessions.last_used`, `sessions.name`, `push_subs.session_hash`). Implantado em 11/11 pelo endpoint `/content` (o banco D1, o segredo `GOOGLE_CLIENT_SECRET` e o cron `* * * * *` foram conferidos antes e depois e continuaram iguais). Versões antigas do app continuam funcionando com o servidor novo (um aparelho na v18 sincronizou normalmente depois da troca).
- **Login:** a forma de entrar não mudou (senha ou Google); mudou só a validade da sessão.
- Testado: 59 testes do servidor (`tests/worker-harness.html`, 18 novos: migração das colunas, lista, nome do aparelho, encerrar um, encerrar os outros, vencimento, renovação, avisos cortados, nova tentativa do Drive com relógio falso); lista de aparelhos no app com servidor falso; no ar, a lista real aparece no Chrome do note (3 aparelhos).
- **v21.1:** a lista explica as sessões ainda sem nome ("ainda não abriu o app desde a atualização").

### v20, 11 de novembro: Restaurar seguro, avisos mais discretos, segurança e sem Matriz

- **Restaurar e Importar com conta conectada** (arquivo ou Google Drive) agora **juntam sem desfazer nada**: o app sincroniza antes; o que ainda existe fica como está (uma tarefa concluída depois do backup continua concluída; as criadas depois continuam aparecendo); só volta o que não existe mais (tarefas, listas e registros excluídos de vez), com id novo, porque o servidor recusa ids apagados. A pergunta mostra quantas voltam e quantas ficam. Antes, o aparelho apagava o que era mais novo que o backup, tarefas excluídas de vez não chegavam ao servidor e tudo era marcado como "editado agora" (concluídas voltavam abertas em todos os aparelhos). Sem conta, Importar continua substituindo os dados do aparelho.
- **Aviso de backup do Drive atrasado:** com o Drive conectado, se o último backup tiver mais de 3 dias (ou nunca tiver dado certo), aparece um aviso em Hoje e no topo de Config., com o erro, levando a Config. › Dados. O app consulta o servidor ao abrir, no máximo uma vez por hora.
- **Lembretes pendentes fora de Hoje:** uma linha só ("3 lembretes pendentes · Ver em Hoje", ou o título quando é um). Em Hoje, os cartões continuam.
- **Janela da tarefa abre sempre no topo,** com o título à vista.
- **Matriz retirada** de Próximos dias (quem a usava volta para a Lista). Kanban e os modos B e C do Até continuam.
- **Política de segurança (CSP)** no `index.html`: só scripts do próprio app e da biblioteca de login do Google; o app só conversa com o servidor (`tarefas-sync`) e com o Google; sem plugins nem formulários para fora. Os scripts que estavam dentro do `index.html` foram para `js/boot.js` (tema antes da primeira pintura) e `js/splash.js` (capa). Não publique outros projetos em `brunoignr-code.github.io`: todos os repositórios desse endereço dividem o mesmo armazenamento do navegador.
- **`tools/conferir.py`:** confere CACHE, APP_VERSION, regras embutidas no `sw.js` (sem `import`) e a lista FILES, comparando com o que está publicado, e recusa se faltar algo. Para virar trava do `git push`: `python tools/conferir.py --instalar` (cria `.git/hooks/pre-push`).
- Sem mudança no servidor, no login ou no formato dos dados.
- Testado no navegador: 69 testes das regras; Restaurar com uma conta simulada (servidor falso na página, nada foi à sua conta) com tarefa concluída depois do backup, tarefa criada depois, tarefa e lista excluídas de vez; aviso do Drive com backup de 5 dias e erro; linha de lembretes; janela no topo; botão "Entrar com Google" carregando sob a CSP, sem violações; service worker da v19 atualizando para a v20. O login com Google de verdade sob a CSP não foi testado.

### v19, 11 de novembro: "Só esta vez" nas repetições e Quinzenal

- **Só esta vez:** numa tarefa que se repete, mudar o dia ou a hora na janela da tarefa e tocar em Salvar pergunta "Só desta vez?", mostrando de quando para quando ("de sáb, 14/11 às 07:00 para sex, 13/11 às 08:00"):
  - **Só esta vez:** a ocorrência fica no dia e na hora novos; ao concluir ou pular, a série volta ao calendário e ao horário de antes (no exemplo, sáb, 21/11 às 07:00), sem repetir no dia seguinte. A janela mostra "Mudada só desta vez: o normal seria sáb, 14/11 às 07:00". Voltar para o dia e a hora oficiais desfaz a marca.
  - **Esta e as próximas:** a repetição passa a seguir a data nova. Numa semanal de um dia só, o dia da semana muda junto (sábado → sexta).
  - Adiar pelo menu (Amanhã, Fazer hoje, Escolher outra data), pelo deslizar, pela seleção e pelo botão Amanhã da notificação vale **só para a ocorrência**, sem perguntar. Concluir ou Pular logo depois de mudar o dia na janela também.
- **Quinzenal** no Repetir (a cada 2 semanas, no mesmo dia da semana), no atalho Repetir do campo Anotar ("A cada 2 semanas (quinzenal)") e no texto digitado ("quinzenal", "quinzenalmente", "a cada duas semanas"). A tarefa mostra "quinzenal (sex)".
- **Correção:** nas tarefas que se repetem, o rodapé da janela passava da largura do celular e empurrava a janela para a direita (Repetir e a chave do Lembrar ficavam cortados). "Pular esta" virou um ícone (seta) e o Salvar encolhe para caber.
- **Formato dos dados (avisado e autorizado):** as tarefas que se repetem ganham o campo opcional `occurrence` ({ when, remindAt, extraReminders } oficiais da ocorrência mudada), que volta a `null` ao concluir ou pular. Nada foi removido nem renomeado; Quinzenal é `weekly` com `interval: 2`. Aparelhos numa versão antiga ignoram o campo: lá, concluir uma ocorrência mudada se comporta como antes (segue a data mudada).
- Testado: 69 testes das regras (6 novos: só esta vez, mudada para depois, mudar de novo e voltar, esta e as próximas, adiar pela notificação, quinzenal); no navegador em tamanho de celular, com dados descartáveis apagados depois; service worker da v18 atualizando para a v19. As regras novas foram embutidas no `sw.js` (`tools/build_sw.py`).

### v18, 11 de novembro: anotar abre a tarefa, trava contra perder edições e relógio de ponteiro

- **Anotar abre a tarefa:** depois do Enter no "Anotar…", a tarefa é criada (com o que foi entendido do texto) e a janela dela abre na hora, como "Nova tarefa", para completar dia, hora, repetição e o resto, sem abrir o teclado. Em Config. › Geral › "Depois de anotar" dá para voltar a "Continuar anotando".
- **Tarefa nova no topo:** entra no começo da lista (como no To Do). Ao fechar a janela (Salvar, Fechar ou Descartar), a tela rola até ela, no meio da tela, e ela pisca. Se ela não aparece na tela atual (ex.: criada para amanhã em Hoje), um aviso diz onde está.
- **Trava contra perder o que foi digitado:** com alterações não salvas, Fechar, Esc e o voltar do Android mostram "Sair sem salvar?" com Salvar e fechar, Continuar editando e Descartar. Voltar de novo com a pergunta aberta continua editando. Se o Chrome do Android fechar a janela sem deixar o app impedir, ela reabre com o que foi digitado e pergunta. Concluir, Reabrir, Duplicar e Pular dentro da janela agora salvam antes o que foi mudado (antes, perdiam).
- **Seletor de data e horário no modelo do To Do no Android:** abas Data e Horário com sublinhado, faixa grande com a data ("Qua., 11 de nov.") ou o horário ("16:00"), calendário do mês e **relógio de ponteiro de 24 h** (anel de fora 1 a 12, de dentro 13 a 00): tocar ou arrastar escolhe a hora e passa sozinho para os minutos. Tocar na hora ou nos minutos do topo volta para eles; o botão de teclado permite digitar. Hoje, Amanhã, Próx. semana e Sem data continuam embaixo do calendário. A grade de botões de hora e minuto saiu.
- Sem mudança no formato dos dados, no login ou no servidor. A opção "Depois de anotar" fica no aparelho, como as outras de Config.
- Testado no navegador em tamanho de celular (claro e escuro), numa origem local sem conta e com dados descartáveis apagados depois; 63 testes das regras passando; service worker da v17 já instalado atualizando para a v18.

### v17, 11 de novembro: correção da atualização presa na v14.5

- **Defeito da v15 e v16:** o `sw.js` passou a usar `import` (service worker como módulo). Aparelhos com o service worker registrado no formato clássico (até a v14.5) não conseguiam carregar o arquivo novo ("ServiceWorker script evaluation failed") e ficavam presos na v14.5, com "Buscar atualização" dizendo que já era a mais nova.
- **Correção:** o `sw.js` voltou a não ter `import`. As regras que ele usa (Concluir, Adiar, Amanhã, junção da sincronização e agenda dos avisos) são embutidas nele por `python tools/build_sw.py`, a partir de `js/rules.js`, `js/sync-core.js`, `js/push-core.js` e `js/actions-core.js`. Assim o mesmo arquivo funciona registrado como clássico ou como módulo, e o app voltou a registrar no formato clássico.
- **Regra nova:** depois de mudar qualquer um desses quatro arquivos, rode `python tools/build_sw.py` antes de publicar.
- Testado no navegador: service worker da v14.5 (clássico) atualizando para a v17; o da v16 (módulo) atualizando para a v17 e voltando ao formato clássico; e o Concluir pela notificação com as regras embutidas. 63 testes das regras passando.

### v16, 11 de novembro: entrar com Google e backup no Google Drive

- **Entrar com Google:** em Config. › Conta, "Ligar conta Google" (com o aparelho já conectado). Nos outros aparelhos, "Entrar com Google" na tela de entrar. O servidor confere a assinatura do token do Google (chaves públicas do Google, `aud` igual ao ID do cliente, validade) e só abre sessão para a conta Google ligada. O login com senha continua valendo.
- **Backup no Google Drive:** em Config. › Dados, "Conectar Google Drive". O servidor guarda a autorização (o *refresh token*, no D1) e, pelo cron, faz um backup por dia depois das 3h de Brasília na pasta "Minha lista de afazeres" do Drive, no mesmo formato do Exportar, mantendo os 30 mais recentes. Também há "Fazer backup agora", "Restaurar" (junta as tarefas do backup às atuais) e "Desconectar" (revoga o acesso). O app pede só `drive.file`: enxerga apenas os arquivos que ele cria.
- **Google Cloud:** projeto `minha-lista-de-afazeres`, cliente OAuth Web "Afazeres web" (origens `https://brunoignr-code.github.io` e `http://localhost:8768`), API do Drive ativada, app "Em produção" (sem a validade de 7 dias do modo Teste; sem logotipo para não exigir verificação). Política de privacidade em https://brunoignr-code.github.io/privacidade.html.
- **Segredo:** o "client secret" do Google fica só no Worker, como variável secreta `GOOGLE_CLIENT_SECRET` (Cloudflare › Workers › tarefas-sync › Settings › Variables and secrets), cadastrada à mão pelo dono. Sem ele, o login com Google funciona e o backup no Drive fica desativado. O ID do cliente é público e está em `js/google.js` e `server/worker.js`.
- **Servidor:** implantado em 11/11 pelo endpoint `/content` da API da Cloudflare, que troca só o código e mantém o banco D1 e o cron. Novas rotas: `/google/login`, `/google/link`, `/google/unlink`, `/google/status`, `/drive/connect`, `/drive/backup`, `/drive/list`, `/drive/file`, `/drive/disconnect`.
- Testado: 41 testes do servidor (`tests/worker-harness.html`), 20 deles novos, com um Google simulado (chave RSA gerada na página e Drive em memória); 63 testes das regras. O login e o Drive de verdade só podem ser testados com a sua conta.

### v15, 11 de novembro

- **Notificação sem abrir o app:** Concluir, Adiar e Amanhã são registrados pelo service worker direto no banco do aparelho, enviados ao servidor (`/sync`) e a agenda dos avisos é refeita (`/push/schedule`), para os outros aparelhos não avisarem de algo já resolvido. Se o app estiver aberto na tela, ele mesmo registra, como antes; se estiver em segundo plano, recarrega os dados. As regras ficam em `js/actions-core.js`, usado pelo app e pelo service worker, que agora é um módulo (`register('sw.js', { type: 'module' })`).
- **Tarefa nova à vista:** depois de anotar, a tela rola até a tarefa nova (acima do campo Anotar) e ela pisca em verde; o teclado continua no campo.
- **Salvar no lugar do Concluir:** na janela da tarefa, Salvar virou o botão grande do rodapé; Concluir ficou pequeno ao lado (e no círculo junto ao título). O topo tem só Fechar.
- **Seletor único de dia e hora** (trocado na v18 pelo de calendário e relógio de ponteiro): Quando abre uma folha com as abas Dia (calendário do mês, Hoje, Amanhã, Próx. semana, Sem data) e Hora (grade de horas, minutos de 5 em 5, atalhos 08:00 a 20:00 e Sem hora). Escolher o dia passa para a aba Hora; arrastar para o lado troca de aba; um só Definir confirma os dois. O "Lembrar em" usa o mesmo seletor.
- Sem mudança no formato dos dados, no login ou no servidor. Testado no navegador em tamanho de celular, com dados descartáveis apagados depois; 63 testes automáticos passando. A ida ao servidor a partir da notificação não foi testada com a conta real.

### v14.5, 10 de novembro: janela da tarefa, seleção e telas de lista

- **Janela da tarefa nova** (prancheta "Tarefa"):
  - o título fica grande, com a marca de concluir ao lado;
  - Quando tem botões de um toque (Hoje, Amanhã, Próx. semana, Sem data), que acendem conforme a data escolhida;
  - Lembrar virou uma linha com chave ("Lembrar amanhã às 09:00 · segue Quando e Hora"). O campo de data e hora do lembrete só aparece quando ele não segue Quando e Hora, ou em "Outro dia ou horário para lembrar";
  - Repetir ficou compacto, com "Lembrar em cada repetição" junto;
  - Lista e Importante ficam lado a lado;
  - as etapas têm marca em folha e contagem ("1 de 3");
  - "Mais opções" virou uma linha que abre;
  - no rodapé: Lixeira e Duplicar como ícones, "Pular esta" e o botão Concluir com "próxima: qui, 10/12" nas repetições.
- **Seleção de várias tarefas:** o topo mostra "2 selecionadas" com Todas e Pronto. Embaixo há uma barra com 5 botões com ícones: Concluir, Amanhã, Estrela, Mover, Excluir. O botão "Hoje" da barra antiga virou "Amanhã", como no design.
- **Telas de lista:**
  - Nova lista e Editar lista têm prévia da lista, emojis em grade (com "Outro"), cores em folha e grupo por botões (Nenhum, grupos existentes, Novo grupo);
  - Excluir lista mostra três cartões (Entrada, outra lista, Lixeira);
  - o menu da lista tem ícones e mostra a ordem atual e quantas concluídas;
  - Organizar ganhou setas e "Grupo" no título de cada grupo;
  - Mover mostra as listas com emoji, separadas por grupo, e "uma está aqui".
- **Adiar com prazo vencido:** o app não deixa Quando passar do prazo (Até), regra que já existia. Agora ele explica ("Não dá para mudar: o prazo era ontem. Mude o prazo nos detalhes.") e, na seleção, conta só as que mudaram, em vez de dizer que todas foram adiadas.
- Sem mudança no formato dos dados nem no login. 63 testes passando; testado no navegador em tamanho de celular, com dados descartáveis apagados depois.

### v14.4, 10 de novembro

- **Próximos dias inclui Hoje:** na visão Lista, a primeira seção é "Hoje", com as tarefas de hoje e as que ficaram de dias anteriores (as atrasadas primeiro), seguida de Amanhã e dos outros dias. Calendário, Kanban e Matriz não mudaram.

### v14.3, 10 de novembro

- Favicon da aba conforme a prancheta "Ícone" do design: o ícone inteiro com cantos arredondados, em SVG e em PNG de 32 e 16 px (`icons/favicon*`). O ícone do APK 1.3 já seguia a mesma prancheta (fundo em degradê, frente no círculo de 66%, silhueta branca nas notificações e no ícone temático); as cores do ícone temático (claro e escuro) quem escolhe é o Android, a partir da silhueta.

### v14.2 e APK 1.3, lote 3, 10 de novembro

- **APK 1.3** (`versionCode` 4), mesma chave do 1.2 (certificado SHA-256 `453fd2e0…`): `C:\Python - local\apk-afazeres\afazeres-1.3-twa.apk`. Precisa instalar por cima do 1.2 para trocar o ícone: ícone adaptável da logo 3 (fundo verde em degradê, folha de papel na frente), silhueta branca no ícone temático do Android 13+ e nas notificações, tela de abertura com a logo nova e barras do Android na Folha escura quando o celular está no modo escuro. `android/tools/gerar_icones.py` agora desenha tudo a partir dos SVGs de `icons/` (usa o Chrome e o Pillow).
- **Botão "Amanhã" na notificação:** a tarefa vai para amanhã e o lembrete de hoje volta amanhã, no mesmo horário. O Chrome mostra no máximo **dois** botões por notificação, então o padrão passou a ser Concluir + Amanhã; em Config. › Avisos › "Segundo botão do aviso" dá para voltar a Concluir + Adiar 10 min. Vale para os avisos com o app aberto e com ele fechado (o service worker lê a escolha no aparelho). O Worker não mudou.
- Correção: a navegação e a tela Listas não quebram mais se forem desenhadas antes de os dados carregarem.

### v14.1, lote 2, 10 de novembro

- **Deslizar para a esquerda adia para amanhã** (com uma faixa amarela "Amanhã" por baixo e Desfazer). Em Config. › Geral dá para voltar a "Mandar para a Lixeira". Deslizar para a direita continua concluindo. O lembrete marcado para o mesmo dia vai junto para amanhã.
- **Menu ⋯ da tarefa** com quatro botões grandes no topo (Concluir, Amanhã (ou Hoje, se já for amanhã), Estrela, Mover) e embaixo: abrir detalhes, escolher outra data, tirar a data, duplicar, selecionar várias e mandar para a Lixeira.
- **Config. virou um índice** com cinco telas: Geral, Aparência, Avisos, Conta e sincronização, Dados. Cada linha mostra um resumo (ex.: "Abre em Hoje · lembrar às 09:00"); com conta, o topo mostra a hora da última sincronização. Opções de ligar e desligar viraram chaves.
- **Concluídas** agrupadas por dia (Hoje, Ontem, Esta semana, Semana passada, mês), com "Reabrir" em cada tarefa e as repetições no meio, na ordem em que foram feitas.
- **Lixeira** em cartões, com Restaurar e Excluir de vez em cada um, e Restaurar tudo e Esvaziar no topo.
- **Busca** destaca o termo no título e mostra o trecho das notas (ou da etapa) onde ele aparece; botão para limpar e chave "Incluir concluídas".
- Não feito: "Limpar concluídas sozinho depois de 30 dias", que aparece no design de Dados, porque seria uma função nova.
- Sem mudança no formato dos dados nem no login; a opção nova (deslizar) fica no aparelho. 63 testes passando.

### v14, lote 1 (design novo), 10 de novembro

- **Logo nova (logo 3, "Folha de papel"):** folha de planta feita de papel pautado, com a ponta dobrada mostrando o verde e o "concluído" em pincel, sobre verde-escuro. Vale para o app instalado pelo Chrome, a aba e a capa de abertura (`icons/icon-folha.svg`, PNGs 192, 512 e maskable). Notificações usam uma silhueta branca própria (`icons/badge-folha-96.png`). O ícone do APK só muda com o APK 1.3 (lote 3).
- **Um tema só, a Folha:** Diamante e Marca-texto saíram. Em Config. › Aparência: Modo (Claro, Escuro, Automático, que segue o celular) e 8 cores de destaque (Folha, Azul, Roxo, Rosa, Terracota, Âmbar, Petróleo, Grafite), cada uma com versão clara no escuro. Quem usava Diamante passa para a Folha escura; quem usava Marca-texto, para a Folha clara. As fontes Manrope, Figtree e Bricolage foram apagadas.
- **Abas com ícones** (Hoje com o número de tarefas, Próximos, Listas, Busca, Config.).
- **Campo "Anotar…" fixo embaixo,** acima das abas, em Hoje, Próximos e dentro de cada lista. Ao digitar, mostra "Entendi assim" (título, data, lembrete, repetição) e botões de um toque: Hoje, Amanhã, Repetir e a lista.
- **Linha da tarefa enxuta:** título e uma linha com estrela (só quando marcada), data, lembrete, repetição, etapas e lista com a bolinha de cor. O botão de estrela saiu da linha (fica no ⋯ e nos detalhes).
- **Hoje com seções:** Atrasada (prazo vencido), Para hoje e "Feitas hoje (n)", recolhida. O lembrete em destaque tem Concluir, Adiar (10 minutos, 1 hora, Hoje à noite 19:00, Amanhã no horário sugerido, Escolher…) e × para dispensar.
- **Listas** com emoji em quadradinho colorido e atalhos para Importantes, Tags (tela nova), Concluídas e Lixeira.
- Sem mudança no formato dos dados nem no login. As opções novas (modo e cor) ficam no aparelho, como as outras de Config.
- Testado no navegador em tamanho de celular e de note, numa origem local com dados descartáveis; 63 testes automáticos passando.

### v13 e APK 1.2, 10 de novembro

- **Temas:** Folha virou o tema padrão. Barquinho e Sistema foram apagados (quem usava passa para a Folha); ficam Folha, Diamante e Marca-texto. A fonte Bitter, só do Barquinho, saiu.
- **Ícone:** uma folha verde com o "concluído" como nervura (`icons/icon-folha.svg`), no app instalado, na aba, nas notificações e no APK. A capa de abertura é a mesma folha em todos os temas ("cada dia, uma folha nova"), com fundo escuro só no Diamante. Ícones e capas do Barquinho e do Diamante foram apagados.
- **Janela da tarefa redesenhada:** Salvar fixo no topo e Concluir fixo no rodapé; título em destaque; bloco Quando + Hora + Lembrar; Repetir compacto ("A cada 1 semanas" numa linha), com "Mais opções da repetição" recolhível; Lista e Importante lado a lado; Etapas e Notas; prazo, outros lembretes, insistir e tags em "Mais opções". Excluir, Duplicar e Pular no rodapé, menores.
- **Quando sugere o lembrete:** ao escolher a data em Quando, a Hora (ao lado) e o Lembrar já vêm preenchidos com o horário sugerido (09:00, ajustável em Config. > Geral). Mudar a data ou a hora muda o lembrete junto. Mudar o lembrete à mão ou desligar "Lembrar" o solta de Quando. Sem mudança no formato dos dados: a hora é a do próprio lembrete.
- **APK 1.2** (`versionCode` 3), mesma chave: `C:\Python - local\apk-afazeres\afazeres-1.2-twa.apk`. Ícone da folha, folha branca nas notificações e barras do Android na cor clara da Folha.
- Testado no navegador em tamanho de celular, com dados descartáveis apagados depois; 62 testes automáticos passando (os dois testes de tema foram atualizados para a regra nova).

### v12.2 e APK 1.1, 9 de novembro

- O ícone voltou a ser o barquinho: app instalado pelo Chrome, aba do navegador, notificações e APK. O tema padrão continua Diamante.
- APK 1.1 (`versionCode` 2), com a mesma chave: `C:\Python - local\apk-afazeres\afazeres-1.1-twa.apk`. Ícone adaptável do barquinho e silhueta de barco nas notificações e no ícone temático do Android.

### v12.1, 9 de novembro

- Toque longo no celular abre o menu do app (tarefa ou lista) com uma vibração curta, no lugar do menu do Chrome. Sem seleção de texto ao segurar tarefas, listas e botões; os campos de texto continuam normais.

### v12, 9 de novembro: listas, ações e Config.

- **Listas:** menu ⋯ em cada lista (na tela Listas e no topo da lista) com editar, ordenar, mostrar e limpar concluídas, selecionar, duplicar, organizar e excluir. A lista ganhou emoji e cor. Ao excluir, você escolhe se as tarefas vão para a Entrada, para outra lista ou para a Lixeira. Aviso de nome repetido.
- **Organizar listas:** mudar a ordem com ↑ e ↓, criar grupo marcando as listas, renomear grupo, desfazer grupo (as listas ficam) e nova lista já dentro do grupo.
- **Dentro da lista:** ordenar por minha ordem, data, prazo, importância, título ou criação; seção "Concluídas (n)" recolhível, com reabrir.
- **Tarefas:** botão ⋯ em cada tarefa (também botão direito no note e toque longo no celular) com concluir, abrir, estrela, fazer hoje, fazer amanhã, tirar a data, mover para outra lista (ou para uma lista nova), duplicar, selecionar várias e excluir. No celular, deslizar para a direita conclui e para a esquerda manda para a Lixeira, sempre com Desfazer.
- **Seleção de várias tarefas:** botão "Selecionar" em Hoje, nas listas, Importantes, tags e Concluídas; concluir, mandar para hoje, estrela, mover e excluir de uma vez.
- **Detalhes da tarefa:** mostra quando foi criada e concluída, tem Duplicar e Reabrir, e avisa antes de fechar com alterações não salvas.
- **Concluídas:** abrir a tarefa, reabrir, apagar registros do histórico das repetições e "Limpar" tudo. **Lixeira:** mostra a data e a lista, "Restaurar tudo" e "Esvaziar"; tarefa de lista excluída volta para a Entrada.
- **Busca:** também procura no nome da lista e pode incluir as concluídas.
- **Config.:** dividida em Geral, Aparência, Avisos, Conta e Dados, com atalhos no topo. Novas opções: tela inicial, lista das tarefas novas, semana começando no domingo ou na segunda (calendário), perguntar antes de excluir, limpeza de concluídas e lixeira, e "Buscar atualização agora".
- Saíram os botões cinza sem função e o "Sincronizar agora" de Hoje (a sincronização é automática; o botão continua em Config.).
- **Formato dos dados:** as listas ganharam os campos opcionais `order`, `color`, `emoji` e `sort`. Nada foi removido nem renomeado; o login e o servidor não mudaram. As opções novas de Config. ficam só no aparelho, como as que já existiam.
- Testado no navegador, em tamanho de celular e de note, numa origem local vazia e sem login (nada chegou à sua conta), com os dados apagados depois. Os 62 testes automáticos passaram.

### APK Android (TWA) 1.0, 9 de novembro

- Item 7 do plano, pelo caminho 1 (TWA), por decisão de 9/11: fica assim até o app amadurecer o bastante para valer instalar atualizações por cabo (aí entra a casca Kotlin com alarmes nativos, caminho 2). Widget: retirado do escopo em 12/11, a pedido.
- Pacote `br.afazeres.app`, nome "Afazeres" no ícone, ícone adaptável (barquinho desde a 1.1, com versão monocromática), tela de abertura escura, ícone de notificação próprio, atalhos Nova tarefa e Próximos dias, e "Compartilhar" de outros apps.
- Criado o repositório `brunoignr-code.github.io` só com `assetlinks.json`, `.nojekyll` e um `index.html` que leva para `/tarefas/`. O verificador do Google (Digital Asset Links) respondeu `linked: true`.
- O app web e o servidor não mudaram: nada no formato dos dados nem no login.
- Feedbacks de uso real ainda não recebidos (o modelo do PROXIMO-CHAT veio sem preencher).

### v11, 9 de novembro

- Diamante virou o tema padrão, com capa própria ("lapide o dia, uma tarefa por vez") e ícone de diamante no app instalado. Os temas claros continuam com a capa do barquinho, e o ícone da aba acompanha o tema.
- O botão de concluir virou um check, que acende com a cor do tema ao concluir.
- Concluir uma tarefa que repete vai direto para a próxima, e o botão diz para quando: "a cada 3 dias às 17h", feita em 9/11, vai para 12/11 às 17h; "todo sábado 6h30" vai para o próximo sábado. Também há "Concluir e ir para a próxima" nos detalhes da tarefa. Pular ocorrência segue o calendário da série.
- Letra menor por padrão e 5 tamanhos em Config. > Aparência.
- Correção: "todo sábado 6h30" digitado criava o lembrete para o dia seguinte; agora começa no próximo sábado.
- Recomeço do zero: em 9/11 todas as tarefas (135, incluindo a Lixeira) foram apagadas no servidor, a pedido, para o teste real. As 16 listas ficaram, vazias. As tarefas abertas continuam no Microsoft To Do.

### Nome do app, 9 de novembro

- O app passou a se chamar "Minha lista de afazeres" (capa, aba e notificações). No ícone do Android aparece "Afazeres", porque o nome inteiro seria cortado. O Android pode demorar para trocar o nome de um app já instalado; reinstalar resolve.

### Lote B, publicado em 6 de novembro (app) e 9 de novembro (servidor)

- Lembretes com o app fechado (push enviado pelo servidor), ativados por aparelho em Config.
- Vários lembretes por tarefa, lembrete insistente e resumo diário.
- Formato dos dados: as tarefas ganharam os campos opcionais `extraReminders`, `insist` e `snoozedFor`. Nada foi removido nem renomeado. O login não mudou.
- Servidor implantado em 9/11 com o Cron Trigger `* * * * *`. O cron roda por volta do segundo 18 de cada minuto, o que dá cerca de 20 segundos de atraso.
- Medido na Cloudflare, numa cópia descartável do Worker: 6 ms de CPU no minuto com envio (incluindo a assinatura VAPID) e 2 ms nos minutos sem aviso. Chamadas normais ficam em torno de 4 ms.

### Lote A, publicado em 6 de novembro

- Importante (estrela e visão própria), tags com filtro e busca.
- Repetição a partir da conclusão e "terminar após N vezes".
- Modos do campo Até em Config.: A (campo único), B (dois campos) e C (fim dentro de Repetir).
- Arrastar para ordenar em Hoje e nas listas, também pelas setas do teclado.
- Próximos dias em Lista, Calendário, Kanban (por lista) e Matriz (importante × urgente; retirada na v20).
- "Compartilhar para Tarefas" no Android, atalhos no ícone (Nova tarefa, Próximos dias) e teclas N e / no note.
- Correção do modo offline, que podia guardar arquivos antigos e exigir várias recargas para mostrar uma versão nova.

- **Publicado:** https://brunoignr-code.github.io/tarefas/, com a Folha como tema único (modo claro, escuro ou automático e 8 cores de destaque).
- **Servidor:** Cloudflare Worker `tarefas-sync`, com banco D1 `tarefas` e Cron Trigger a cada minuto, no plano gratuito (sem custo; passar do limite faz o pedido falhar, não gera cobrança). Este PC não tem Node, então o deploy de `server/worker.js` é feito pela API do painel da Cloudflare, no Chrome do usuário. O Worker precisa ser reimplantado à parte: publicar no GitHub não o atualiza.
- **Migração:** as tarefas abertas do To Do foram para um JSON, fora do repositório, sem as tarefas de senha. Com o lembrete como referência, a data dele virou Quando.
- **Aparelhos:** 1 notebook e 2 celulares Android, um deles A55. O note é a base da sincronização.

### Testado

- Regras, cores, datas digitadas e agenda dos avisos em 62 testes automáticos.
- Ciclo completo do push numa cópia descartável do Worker e do D1, apagadas depois: agenda, cron, envio ao FCM e remoção da inscrição recusada.
- Servidor do lote B em 21 testes, no navegador, com SQLite em memória no lugar do D1: chaves VAPID, assinatura do JWT, inscrições, agenda, envio pelo cron sem repetição e remoção de aparelhos que saíram.
- Vários lembretes, insistência, adiamento e o painel de Config. no navegador, com dados de teste.
- Lote A no navegador, em tamanho de celular e de note, com dados de teste.
- Sincronização e login em dois aparelhos simulados, com credenciais descartáveis.
- Tema, capa e fonte em tamanho de celular, no navegador.

### Ainda não confirmado nos aparelhos reais

- v21 nos celulares: o nome de cada um na lista de aparelhos, o Sair de um celular de verdade (ele deve parar de sincronizar e de receber avisos) e a reinscrição dos avisos ao abrir.
- v20: entrar com Google e conectar o Drive com a CSP ativa (o botão carrega sem erros no navegador, mas o login completo não foi feito); Restaurar com a conta real.
- v19 no celular: a pergunta "Só desta vez?", o Amanhã da notificação numa tarefa que se repete (deve manter a série) e o rodapé da janela cabendo na tela.
- v18 no celular: anotar abrindo a tarefa, a pergunta "Sair sem salvar?" no gesto de voltar do Android (no navegador foi testada com Esc e com o fechamento forçado), a rolagem até a tarefa nova e o relógio de ponteiro com o dedo (testado com mouse e toque simulado).
- A atualização da v14.5 para a v17 no celular (a correção do service worker foi testada só no navegador).
- Login com Google e backup no Drive com a conta real (v16).
- Concluir, Adiar e Amanhã na notificação sem abrir o app, tarefa nova destacada e seletor de dia e hora (v15).
- Sincronização entre o note e os dois celulares.
- Instalação no Android e novo ícone. O Android pode demorar para trocar o ícone de um app já instalado.
- Notificações e os botões Concluir e Adiar.
- Uso sem internet no endereço publicado.
- Compartilhar de outro app, atalhos no ícone e arrastar com o dedo.
- Todo o lote B com o app fechado num celular real: chegada do push, atraso, Android em economia de bateria, Concluir e Adiar.
- A v12 no celular de verdade: deslizar com o dedo, toque longo abrindo o menu e a barra de seleção acima das abas (testados só com toque simulado).
- O APK (TWA) inteiro: não foi instalado em nenhum celular (nenhum estava no cabo). Falta ver tela cheia sem barra de endereço, ícone, tela de abertura, notificações com o ícone e o nome do app, atalhos, Compartilhar e o pedido de permissão de notificação no Android 13 ou mais novo.

### Próximos passos conhecidos

- Instalar o APK no A55 e no outro celular e conferir a lista acima. Depois, desinstalar a versão instalada pelo Chrome para não ficar com dois ícones.
- Coletar os feedbacks de uso real e ajustar.
- Item 8 do plano (usabilidade do zero).
- Ativar "Receber neste aparelho" nos celulares e fazer o "Testar com o app fechado".
- Congelar funções novas e, depois de 1 ou 2 semanas de uso, retirar o que não foi usado (candidatos: Kanban, Matriz e os modos B e C do Até). Hábitos, Pomodoro, Google Agenda, listas compartilhadas e importação do To Do foram desaconselhados por fugirem do objetivo.
- Escopo e decisões: [documento de escopo](https://claude.ai/artifact/2c4hW8AsWTP1yRBnESSNKY). O catálogo ainda traz a ordem antiga de algumas fases.

## Estrutura

- `android/`: projeto dos dois apps Android. `src/main` tem os alarmes, comuns aos dois; `src/atual`, o app atual (TWA, dentro do Chrome); `src/proprio`, o "Afazeres Teste" (WebView própria).
- `js/native.js`: conversa com o app Android de tela própria. No navegador e no APK 1.6 fica desligado.
- `server/worker.js`: servidor de sincronização e login.
- `js/sync-core.js` e `js/sync.js`: regras de junção e conversa com o servidor.
- `js/push-core.js` e `js/push.js`: agenda dos avisos com o app fechado e inscrição do aparelho.

- `js/rules.js`: regras de datas, sem dependência de tela ou banco.
- `js/theme.js`: temas e cálculos de cor do marca-texto.
- `js/db.js`: armazenamento local em IndexedDB.
- `js/demo.js`: modo demonstração (`?demo=1`): sinal da demo, chaves do localStorage com prefixo e dados de exemplo.
- `js/app.js`: telas e interações.
- `sw.js`: cache offline (sem `import`; as regras são embutidas por `tools/build_sw.py`), avisos recebidos por push e botões das notificações. Ao mudar a lista de arquivos, atualize `FILES` e `CACHE`. A cada publicação, suba `CACHE` e `APP_VERSION` (em `js/app.js`), que aparece no rodapé de Config. Antes de publicar, rode `python tools/conferir.py`.
- `tests/`: testes das regras, executados no navegador.
- `icons/`: capa (`folha.svg`) e ícone (`icon-folha.svg`). Os PNG são gerados do SVG com o Chrome sem janela (`--headless --screenshot`); o maskable é o ícone reduzido sobre o mesmo fundo. `tools/make_icons.py` é o gerador antigo, do primeiro ícone.
