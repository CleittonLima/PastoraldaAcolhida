# App do Membro — Etapas 2 e 3

## Pastas
- `index.html`: a página do app
- `css/app.css`: todo o visual (cores no começo do arquivo)
- `js/config.js`: endereço e chave do Supabase
- `js/ui.js`: avisos, janelas, máscara do telefone, senha, foto, datas
- `js/api.js`: toda a conversa com o banco
- `js/app.js`: as telas (entrar, cadastro, início, escala, igrejas, perfil)
- `vendor/supabase.js`: biblioteca do Supabase, guardada aqui para funcionar offline
- `sw.js` e `manifest.json`: o que transforma o site em app instalável

## Publicar no GitHub Pages
1. Crie um repositório (ex.: `acolhida`) e envie o **conteúdo** desta pasta.
2. Abra **Settings**, depois **Pages**. Em Source escolha **Deploy from a branch**, a branch `main` e a pasta `/ (root)`.
3. Em 1 ou 2 minutos o app fica em `https://SEU-USUARIO.github.io/acolhida/`.
4. No celular, abra o link no Chrome e toque em ⋮ e depois em **Instalar app** (no iPhone, pelo Safari: Compartilhar e depois **Adicionar à Tela de Início**).

## Ao atualizar arquivos
Aumente a `VERSAO` no `sw.js` (ex.: `acolhida-v2`). Assim os celulares baixam a versão nova.

## Antes de testar
- O script `etapa1_supabase.sql` precisa ter rodado. Se você rodou a versão anterior, rode também o `etapa1_ajuste_fotos.sql`.
- A opção **Confirm email** precisa estar desligada no Supabase.
- Para aparecerem igrejas, cadastre pelo **Table Editor** (`igrejas` e `horarios`) até a Etapa 4 ficar pronta.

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
