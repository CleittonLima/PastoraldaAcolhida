# Pastoral da Acolhida — App de escalas (versão final)

App instalável (PWA) para a Pastoral da Acolhida da Paróquia Nossa Senhora do Rosário:
cadastro de membros, escala mensal automática com rodízio, trocas, presenças,
festividades, aniversários e área do coordenador. Feito com HTML/CSS/JS puro + Supabase,
hospedado no GitHub Pages.

> Os guias de uso ficam **dentro do app**: membro em **Perfil → ❓ Como usar o app**,
> coordenador no menu **❓ Guia do coordenador**. Para mudar algum texto, edite `js/guia.js`.

## ✅ Para você agora (quem já tem o app rodando)
1. No Supabase → SQL Editor, rode **`banco/etapa9_revisao_final.sql`** (se ainda não rodou) e **`banco/etapa10_aprovacao.sql`**.
2. Envie os arquivos para o GitHub (a versão já está em `acolhida-v24`).
3. Feche e abra o app no celular.

## 🆕 Instalar do zero (outra paróquia ou novo projeto Supabase)
1. Crie o projeto no Supabase. Em **Authentication → Sign In / Providers → Email**, desligue **Confirm email**.
2. No SQL Editor rode, nesta ordem:
   1. `banco/etapa1_supabase.sql`
   2. `banco/etapa1_ajuste_permissoes.sql`
   3. `banco/ATUALIZAR_etapas_4_e_5.sql` (inclui todas as etapas seguintes, até a 10)
3. Crie o login do coordenador em **Authentication → Users → Add user** (e-mail e senha) e depois rode `banco/COORDENADORES_adicionar_ou_remover.sql` com o nome e o e-mail dele.
4. Em `js/config.js`, coloque a URL do projeto e a chave **publishable** (nunca a `service_role`).
5. Publique no GitHub Pages (abaixo), entre na área do coordenador e siga o **Guia do coordenador → Primeiros passos**.

## Pastas
- `index.html` — app do membro · `coordenador/` — área do coordenador
- `css/app.css` — todo o visual (cores no começo do arquivo) · `coordenador/coord.css` — visual da coordenação
- `js/config.js` — endereço e chave do Supabase, DDD, lista de pastorais
- `js/ui.js` — avisos, janelas, máscaras, recorte de foto, datas, cores das igrejas
- `js/api.js` — conversa com o banco · `js/app.js` — telas do membro
- `js/gerador.js` — o gerador de escala (rodízio) · `js/pdf.js` — PDF, imagem da escala e cartão de aniversário
- `js/guia.js` — textos dos guias de uso · `js/brasao64.js` — logo embutida no PDF
- `coordenador/coord.js`, `coordenador/escala.js` e `coordenador/pedidos.js` — telas da coordenação
- `vendor/` — bibliotecas guardadas no próprio app (funciona offline)
- `sw.js` e `manifest.json` — o que transforma o site em app instalável
- `banco/` — todos os scripts SQL

## Publicar no GitHub Pages
1. Crie um repositório (ex.: `acolhida`) e envie o **conteúdo** desta pasta.
2. **Settings → Pages**: Source **Deploy from a branch**, branch `main`, pasta `/ (root)`.
3. Em 1 ou 2 minutos o app fica em `https://SEU-USUARIO.github.io/acolhida/`.

## Sempre que mudar algum arquivo
Aumente a `VERSAO` no `sw.js` (ex.: `acolhida-v24`). Assim os celulares baixam a versão nova.
No GitHub, os nomes dos arquivos diferenciam maiúsculas e minúsculas (`brasao.png` ≠ `Brasao.png`).

## Segurança (resumo)
- Todas as tabelas têm regras de acesso (RLS): membro vê a escala e a lista pública (sem telefone completo), e só edita os próprios dados.
- Só coordenadores (tabela `coordenadores`) geram escala, editam membros, igrejas e configurações.
- Quem não está logado só lê o nome e a logo da tela de entrada.
- As fotos ficam no Storage: cada membro só envia na própria pasta; fotos das igrejas só a coordenação.
- A chave publishable em `js/config.js` é pública por natureza. A `service_role` **nunca** vai em nenhum arquivo.

## Etapa 8 — Revisão final e guias
- Guias de uso dentro do app (membro e coordenador), com instalação no Android e iPhone.
- Novo botão **🔓 Liberar presença agora** no card de hoje (escala publicada), para quando a missa termina mais cedo.
- Reforço de segurança: as funções do banco só podem ser chamadas por quem está logado (`etapa9_revisao_final.sql`).
- O script `ATUALIZAR_etapas_4_e_5.sql` corrigido para poder ser rodado várias vezes.
- Revisão de todas as telas no celular (360px) e no computador.

## Etapa 10 — Aprovação de entrada
- Quem cria a conta pelo app vê a tela **O que é ser Acolhida?** e fica aguardando. Não vê escala, igrejas nem membros (a trava está no banco).
- Coordenação → **🆕 Pedidos de entrada**: **Aceitar**, **Recusar** (apaga a conta; a pessoa pode tentar de novo) ou **Bloquear** (vê só "Seu acesso ao app não está liberado" e não cria outra conta com o número). Bloqueados podem ser desbloqueados.
- Bolinha no ☰ e aviso no Painel quando há pedidos.
- Textos da tela de espera e de bloqueio editáveis em **Configurações** (com prévia).
- Quem já estava cadastrado continua aprovado; quem a coordenação cadastrou antes (mesmo telefone) entra direto.

---
# Histórico das etapas

## Etapa 4 — Área do coordenador
O acesso é pelo link discreto **"Sou coordenador"** no fim da tela de login do app (ou direto em `.../coordenador/`).

### 1. Banco (uma vez)
No SQL Editor do Supabase, rode nesta ordem:
1. `banco/etapa4_coordenador.sql`
2. `banco/etapa4b_coordenadores.sql`

### 2. Criar cada coordenador
1. Abra **Authentication**, depois **Users**, depois **Add user** e escolha **Create new user**.
2. Preencha o e-mail **real** da pessoa e uma senha provisória, e marque **Auto Confirm User**.
3. No SQL Editor, rode trocando o nome e o e-mail:
```sql
insert into public.coordenadores (user_id, nome, email)
select id, 'Cleiton', email from auth.users where email = 'seuemail@gmail.com'
on conflict (user_id) do update set nome = excluded.nome, email = excluded.email;
```
4. Avise a pessoa para entrar e trocar a senha em **Configurações** e depois **Trocar minha senha** (pede a senha atual).

Para tirar um coordenador: `delete from public.coordenadores where email = 'email@gmail.com';`
O usuário antigo `coordenador@acolhida.app` pode ser apagado em Authentication, depois Users.

### 3. "Esqueci minha senha" por e-mail
1. Abra **Authentication**, depois **URL Configuration**.
   - **Site URL**: `https://SEU-USUARIO.github.io/acolhida/`
   - Em **Redirect URLs**, adicione `https://SEU-USUARIO.github.io/acolhida/coordenador/`
2. ⚠️ O e-mail gratuito padrão do Supabase **só envia para quem é da equipe do projeto** e tem limite de poucos e-mails por hora. Para chegar no e-mail de qualquer coordenador, configure um SMTP próprio em **Authentication**, depois **Emails** e **SMTP Settings**. Dá para usar um Gmail com "senha de app" (de graça).
3. Enquanto o SMTP não estiver configurado, quem esquecer a senha pode pedir para você. No Supabase, abra Authentication, depois Users, clique na pessoa e escolha **Send password recovery** (ou crie uma senha nova para ela).

O app do membro e o do coordenador guardam sessões separadas, então dá para usar os dois no mesmo celular.

### Paróquia na tela de boas-vindas
Rode `banco/etapa4c_paroquia.sql` no SQL Editor. Depois, em **Configurações** no coordenador, dá para trocar o nome e o logo da paróquia. Sem logo, aparece o ⛪.

### Testando no computador (sem GitHub)
Abrindo o `index.html` direto do computador, tudo funciona, mas o app não fica instalável (isso só acontece no GitHub Pages, com https).

### Missas que não são toda semana
Rode `banco/etapa4d_repeticao_mensal.sql` no SQL Editor. Depois, ao criar ou editar um horário, escolha **Repete → Algumas no mês** e marque as semanas (1ª, 2ª... ou Última). Exemplos:
- Rosário, 1ª sexta do mês: dia **Sexta**, marque **1ª**
- Rosário, todo domingo de manhã: dia **Domingo**, **Toda semana**
- Cruz da Moça, uma vez no mês: o dia da semana dela, marque a semana (ex.: **3ª**)
Para uma data solta, que não segue padrão, use **Eventos**.

## Etapa 5 — Escala, festividades, eventos e assiduidade
**Antes de tudo:** rode `banco/ATUALIZAR_etapas_4_e_5.sql` no SQL Editor do Supabase (já inclui as etapas 4, 4b, 4c, 4d e 5; pode rodar mais de uma vez).

### Gerar a escala (Coordenação → Escala)
1. Escolha o mês (normalmente o próximo) e toque em **Gerar escala**. Ela sai como **rascunho**: só os coordenadores veem.
2. Confira os avisos: vagas sem gente, e quem passou do limite por falta de gente disponível.
3. Toque no nome de alguém para **trocar** ou **tirar**. Toque em "+ Escolher" para preencher uma vaga vazia.
4. 🔒 **Travar**: a pessoa fica fixa quando você toca em **Gerar de novo**. Quem você escolhe à mão já entra travado.
5. **Publicar**: todos os membros veem. Depois de publicada ainda dá para mudar, e a mudança aparece na hora.

Regras do rodízio: quem está há mais tempo sem servir vem primeiro; "Prefiro" e "Posso" contam pontos; ninguém serve duas vezes no mesmo dia; o limite por mês é respeitado (ele só é ultrapassado se faltar gente, e aí aparece um aviso); quem vem faltando perde um pouco de prioridade; inativos ficam de fora.

### Festividades (Eventos e festas → Festividades)
- Cadastre a capela, o primeiro e o último dia, o horário, as vagas por dia e as missas que continuam durante a festa.
- Toque num dia para mudar o horário ou colocar 2 celebrações (ex.: procissão).
- A escala da festa sai **inteira** junto com a do mês em que ela começa, mesmo se terminar no mês seguinte. No mês seguinte esses dias não são gerados de novo.
- Durante a festa, as missas fixas das outras igrejas não entram (só as marcadas como "continuam").
- O membro pode marcar **"Não posso"** na festa em Perfil → Onde e quando posso servir.

### Eventos (Eventos e festas → Eventos)
O coordenador escolhe as pessoas em **"Escolher pessoas"**. A escolha aparece para todos na hora e conta no rodízio.

### Assiduidade
- **Todos**: em ordem alfabética, ou de quem mais serviu para quem menos serviu (e o contrário).
- **⚠️ Atenção**: 3 ou 4 escalas seguidas sem ir. **🚨 Urgente**: 5 ou mais.
- ✅ = foi · ❌ = não foi · ❔ = ninguém marcou em 2 dias (conta como falta até alguém corrigir).
- Toque na pessoa para ver as escalas dela e corrigir a presença. O coordenador pode mudar qualquer marcação. Tem também um botão para conversar com ela no WhatsApp.
- O membro marca "Você foi?" no app depois que a celebração termina.

## Etapa 6 — PDF e imagem da escala
- **Coordenador:** Escala, depois o mês, depois **📄 Baixar PDF ou imagem**. Inclui os eventos e os dias de festa que caem no mês. Se ainda for rascunho, sai escrito "RASCUNHO" no fundo.
- **Membro:** aba Escala, botão **📄 Baixar** ao lado de cada mês. Sai a escala completa, com o nome dele marcado com ★.
- **PDF:** folha A4, com quantas páginas precisar. **Imagem:** uma imagem só, boa para mandar no grupo do WhatsApp.
- No celular, com **Compartilhar direto** ligado, abre a lista de apps (WhatsApp etc.) em vez de só baixar.
- O logo usado é o das Configurações. Sem logo, entra o brasão.

### Ajuste: apagar escala
Rode `banco/etapa6_apagar_escala.sql` uma vez. Depois disso, apagar uma escala no botão **Apagar** apaga também as presenças e faltas dela. Só a limpeza automática dos meses antigos guarda o histórico (para o rodízio e a assiduidade).

## Etapa 7 — Trocas e "não posso ir"
**Antes:** rode `banco/etapa7_trocas.sql` no SQL Editor do Supabase. O `ATUALIZAR_etapas_4_e_5.sql` também já inclui esse arquivo, para instalações novas.

**Como funciona (membro):**
1. Na aba Escala, no seu dia, toque em **🙋 Não posso ir nesse dia**. A coordenação vê isso na escala e no histórico.
2. Aparece a **mensagem pronta** para mandar no grupo (WhatsApp ou Copiar).
3. Quando alguém disser que pode, toque em **🔁 Pedir troca**, escolha a pessoa nas abas **Jovem | Casal | Família** e envie.
4. A pessoa vê o pedido no **Início** (com bolinha no menu), escolhe **qual data dela passa para você** e toca em **Aceitar**. A escala muda na hora. Se ela não tiver outra data, ela só substitui.
5. Dá para **cancelar** o pedido, ou tocar em **Consigo ir sim** para desmarcar.

**Regras:** troca só entre o mesmo tipo (jovem com jovem, casal/família com casal/família); só com quem tem o app (sem o app, o coordenador troca na escala); ninguém fica escalado duas vezes no mesmo dia; dias que já passaram não podem ser trocados.

### Contatos da coordenação
Rode `banco/etapa7b_contatos.sql` uma vez. Depois, em **Configurações → Contatos**, cadastre quantos contatos quiser (nome + WhatsApp). Quando o membro pede ajuda (corrigir dados, esqueceu a senha), ele escolhe com quem falar. Se houver um contato só, abre direto. O número que já estava cadastrado vira o primeiro contato da lista.

## Etapa 7.5 — Igrejas, aniversários e melhorias

**Rode no Supabase (SQL Editor):** `banco/etapa8_igrejas_aniversarios.sql`
(ou o `ATUALIZAR_etapas_4_e_5.sql`, que já inclui tudo e pode ser rodado de novo sem problema).

O que mudou:
- **Botão ✕** em todas as janelas que sobem de baixo.
- **Recorte de foto** com moldura transparente: círculo (perfil), capa (igreja) e quadrado arredondado (logo). Arraste, use dois dedos ou a barra para aproximar.
- **Igrejas com foto e cor** (qualquer cor, no "disco"). A cor aparece só na aba Igrejas, nos cards da escala e no PDF/imagem. Na aba Igrejas do membro, cada igreja abre uma página com foto, endereço, botão do Maps, horários, próximas datas e quem está escalado.
- **Troca mais clara:** a lista mostra só as 3 próximas datas (+N). Quem recebe o pedido escolhe qual dia seu vai dar. Se não tiver nenhum dia, vira substituição e quem pediu ganha prioridade na escala do mês seguinte.
- **Escala em texto** (coordenador → Escala → 📋 Copiar como texto) pronta para colar no WhatsApp.
- **Painel:** aviso "Não podem ir e ainda sem troca".
- **Aniversários** (só dia e mês, opcional): o membro coloca em Perfil → 🎂 Meu aniversário, e o dos filhos em Servem juntos (botão 🎂). No dia, todos veem um cardzinho no Início, e o aniversariante vê a frase com uma borda dourada pulsando de leve. O coordenador tem a seção **🎂 Aniversariantes**: gera a imagem com foto e frase (editável, pode virar padrão) e envia no grupo.
