# Afazeres sem o Chrome: plano de sprints

Escrito em 25/12/2026, com o app na v46, o servidor na v47 e o APK 1.6.

**Situação:** sprint 1 publicado em 26/12/2026 (v48), com a recuperação confirmada no celular. Sprint 2 (v49): app de teste publicado e aprovado no celular em 1º/01/2027; falta testar teclado, voltar, compartilhar, exportar e importar. Sprint 3 (v50; servidor corrigido na v50.1): publicado, com o `afazeres-teste-2.apk` aprovado nos testes principais em 1º/01/2027; falta acompanhar alguns dias sem lembrete em dobro. O sprint 4 não começou.

## Objetivo

Limpar os dados do Chrome no celular não pode mais desconectar o Afazeres nem apagar as configurações.

Hoje o APK abre o site dentro do Chrome, e tudo fica guardado nele. As configurações existem só no aparelho: não vão para a conta nem para o backup do Drive.

## Visão geral

| Sprint | Resultado | Trabalho do Claude (estimativa) | Trabalho do Bruno |
|---|---|---|---|
| 1. Configurações na conta | Entrar na conta recupera as configurações | Até 1 hora | Alguns minutos |
| 2. App de teste sem o Chrome | Limpar o Chrome não afeta o app | 1 a 3 horas | Instalar e testar |
| 3. Lembretes confiáveis | Mudanças de outro aparelho chegam rápido | 1 a 2 horas | Criar o Firebase e testar |
| 4. Uso real e troca | O app novo substitui o atual | Conforme os problemas | 1 a 2 semanas de uso |

- Cada sprint termina com algo funcionando, e dá para parar depois de qualquer um.
- Nada é publicado nem implantado sem aprovação.
- Continuam como hoje: as telas, as tarefas, o uso no notebook e a atualização do site pelo GitHub Pages.

---

## Sprint 1: Configurações na conta

**Resultado:** depois de limpar o Chrome, basta entrar na conta para recuperar as configurações. Ainda é preciso reativar os avisos e os alarmes.

### Como vai funcionar

Cada aparelho guarda na conta um perfil com as próprias preferências, e por isso celular e notebook podem continuar diferentes. Ao entrar, o app pergunta: "Recuperar as configurações de qual aparelho?".

### Claude

- [x] Criar no servidor o armazenamento dos perfis.
- [x] Enviar o perfil quando uma configuração mudar: tema, cor, letra, tela inicial, faixa da semana, lista padrão e demais preferências.
- [x] Criar a tela de recuperação ao entrar na conta, com a opção de começar do zero.
- [x] Incluir os perfis no backup do Drive.
- [x] Manter o app funcionando com o servidor antigo e sem internet.
- [x] Testar com dados fictícios, inclusive a atualização a partir da v46.

### Bruno

- [x] Autorizar a implantação do servidor e a publicação do app, nessa ordem.
- [ ] Abrir o app atualizado em cada aparelho uma vez, para salvar o perfil.

### Pronto quando

- [x] Sair da conta e entrar de novo em um celular traz as configurações de volta.
- [ ] Mudar a letra no celular não muda a do notebook.

---

## Sprint 2: App de teste sem o Chrome

**Resultado:** um segundo ícone, "Afazeres Teste", mostra o mesmo site e guarda os dados no próprio app.

### Como vai funcionar

O APK passa a mostrar o site em uma tela própria (WebView) em vez de abrir o Chrome. A WebView usa o mesmo motor do Chrome, mas com armazenamento separado. O app de teste é instalado ao lado do atual, sem substituí-lo.

### Claude

- [x] Criar a tela própria e a versão de teste, com outro nome de pacote.
- [x] Ligar o site direto aos alarmes do Android, sem a ponte pelo Chrome.
- [x] Refazer o que o Chrome fazia: botão voltar, compartilhar, atalhos, exportar e importar.
- [x] Conferir o uso sem internet (no PC; no celular, falta).
- [x] Esconder o login com Google nesse app, porque o Google o bloqueia em WebView.

### Bruno

- [x] Autorizar a publicação da v49, antes de instalar o app de teste.
- [ ] Guardar fora do PC uma cópia protegida de `C:\Python - local\chaves-android`. Sem a chave, não dá para atualizar o app sem desinstalar.
- [x] Instalar o app de teste em um celular e entrar com login e senha.
- [x] Nesse celular, desativar os alarmes e "Receber neste aparelho" no app atual, para não tocar em dobro.

### Pronto quando

- [x] Limpar os dados do Chrome não desconecta o app de teste nem muda as configurações (1º/01/2027).
- [ ] Teclado, gesto de voltar, compartilhar, exportar e importar funcionam no celular.
- [x] Um lembrete criado no próprio celular toca na hora (1º/01/2027).

---

## Sprint 3: Lembretes confiáveis

**Resultado:** o celular recebe rápido as mudanças feitas em outro aparelho, e o alarme volta a ter uma reserva.

### Por que é necessário

A WebView não recebe os avisos do site que hoje chegam pelo Chrome. Sem substituto, o celular só busca a agenda a cada 15 minutos ou mais, e um lembrete criado no notebook para dali a pouco pode atrasar.

### Como vai funcionar

Quando algo muda, o servidor avisa o celular pelo Firebase, e o app refaz os alarmes. Na hora do lembrete, o servidor também avisa os celulares cujos alarmes não estejam cobrindo aquela tarefa.

### Claude

- [x] Conectar o APK e o servidor ao Firebase (1º/01/2027: notificação concluída em outro celular sumiu quase na hora, com o app fechado).
- [x] Refazer os alarmes e tirar notificações já resolvidas ao receber um aviso (comprovado no celular).
- [x] Evitar lembretes em dobro entre alarme e reserva (no PC, simulado; no celular, falta).
- [x] Mostrar um alerta no app quando os alarmes estiverem desligados ou sem permissão.

### Bruno

- [x] Criar o projeto gratuito no Firebase.
- [x] Cadastrar a chave do Firebase como segredo na Cloudflare. O Claude orienta, mas não vê a chave.

### Pronto quando

- [x] O alarme toca com o celular parado e sem internet (1º/01/2027: modo avião, app fechado e tela bloqueada por poucos minutos; falta ver depois de horas parado).
- [x] Um lembrete criado no notebook para dali a 5 minutos toca no celular (1º/01/2027, uma vez só).
- [x] Uma tarefa concluída em um aparelho some das notificações do outro (1º/01/2027).
- [ ] Nenhum lembrete chega em dobro.

---

## Sprint 4: Uso real e troca

**Resultado:** o app novo substitui o atual nos dois celulares.

### Claude

- [ ] Corrigir os problemas encontrados no uso.
- [ ] Confirmar as regras de instalação do Android e orientar o cadastro gratuito de desenvolvedor, se necessário.
- [ ] Gerar o APK definitivo, com a mesma chave e o mesmo pacote do 1.6, para instalar por cima.
- [ ] Atualizar o README.

### Bruno

- [ ] Usar o app de teste por 1 a 2 semanas, com as tarefas reais da conta.
- [ ] Anotar os problemas: aparelho, o que fez e o que aconteceu.
- [ ] Instalar o APK definitivo, primeiro em um celular e depois no outro.
- [ ] Entrar na conta e ativar os alarmes uma vez em cada celular.
- [ ] Desinstalar o app de teste.

### Pronto quando

- [ ] Os dois celulares passam uma semana sem lembrete perdido nem em dobro.
- [ ] Limpar o Chrome não afeta nenhum dos dois.

### Se der errado

Desinstalar o APK novo e reinstalar o 1.6. As tarefas sincronizadas continuam na conta. É preciso entrar e ativar os alarmes de novo.

---

## Sites e custos

O plano cabe nos serviços gratuitos, dentro dos limites de uso de cada um.

| Site | Para quê | Situação | Custo |
|---|---|---|---|
| GitHub | Código e site | Já usa | Zero |
| Cloudflare | Servidor e banco | Já usa | Zero |
| Google Drive | Backup diário | Já usa | Zero |
| Firebase | Avisos ao celular | Novo, no sprint 3 | Zero |
| Android Developer Console | Registro do app | Novo, provável no sprint 4 | Zero na distribuição limitada (até 20 aparelhos) |

No Android Developer Console, escolher **distribuição limitada**. A completa custa US$ 25, e o plano não pode ser trocado depois. Falta confirmar se a modalidade gratuita já está disponível.

## Riscos

| Risco | O que fazer |
|---|---|
| O Android atrasar ou bloquear alarmes | Testar com o celular parado antes da troca; manter a reserva do Firebase |
| Teclado ou gestos piores na WebView | Decidir pela troca só depois do uso real |
| Uma atualização da WebView causar defeito | Usar o site no navegador até corrigir |
| Perder a chave de assinatura | Fazer a cópia no sprint 2 |

## O que não muda com este plano

- Limpar os dados do próprio Afazeres ainda desconecta o celular. As configurações voltam ao entrar.
- No notebook, limpar os dados do navegador também exige entrar de novo.
- O que ainda não sincronizou se perde se os dados forem apagados antes.

## Fora do plano

- Refazer o app em Kotlin. Só reavaliar se a fluidez incomodar depois do sprint 4.
- Widget, login com Google dentro do app e implantação automática do servidor.
