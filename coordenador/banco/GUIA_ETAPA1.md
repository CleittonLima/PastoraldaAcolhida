# Etapa 1 — Configurar o Supabase

## 1. Criar o projeto
1. Entre em supabase.com com a conta nova e clique em **New project**.
2. Nome: `acolhida`. Região: **South America (São Paulo)**.
3. Crie uma senha forte para o banco e guarde. Ela não vai no app.

## 2. Rodar o script
1. No menu lateral, abra **SQL Editor** e clique em **New query**.
2. Abra o arquivo `etapa1_supabase.sql`, copie **tudo**, cole e clique em **Run**.
3. Tem que aparecer **Success**. Se der erro, me mande o print.

## 3. Desligar a confirmação por e-mail
O login usa o telefone (o app transforma em `5587999999999@acolhida.app`), então não existe e-mail para confirmar.

1. Abra **Authentication** e depois **Sign In / Providers**.
2. Em **Email**, desligue **Confirm email** e salve.

## 4. Criar o login do coordenador
1. Em **Authentication**, abra **Users**, clique em **Add user** e depois em **Create new user**.
2. Preencha:
   - E-mail: `coordenador@acolhida.app`
   - Senha: a senha padrão que vocês quiserem (mínimo 6 caracteres)
3. Marque **Auto Confirm User** e crie.
4. Volte ao **SQL Editor** e rode o bloco abaixo, trocando os nomes pelos dos coordenadores:

```sql
insert into coordenadores
  select id from auth.users where email = 'coordenador@acolhida.app';

insert into coordenadores_nomes (nome) values ('Cleiton'), ('Nome 2'), ('Nome 3');
```

## 5. Me mandar as chaves
1. Abra **Project Settings** e depois **API** (ou **Data API**).
2. Copie a **Project URL** e a **anon public key** e me mande.
3. ⚠️ **Nunca** mande a **service_role**. Essa chave é secreta.

---

### O que o script já deixa pronto
- **Tabelas:** membros, "servem juntos" (casal ou família), filhos sem conta, pastorais com ano, igrejas com link do Maps e opção ativa/inativa, horários fixos com vagas de casal e de jovem, exceções, eventos, disponibilidade, escalas, trocas, presença e histórico.
- **Segurança (RLS):** sem login não se vê nada. Membro só mexe no que é dele, e só o coordenador vê rascunhos e o mês anterior.
- **Proteção:** membro não consegue mudar o nome completo nem o telefone.
- **Membro sem app** (ex.: alguém sem celular): o coordenador cadastra a pessoa. Se ela criar a conta depois com o mesmo telefone, a conta é ligada ao cadastro que já existia.
- **Troca de verdade:** a escala só muda quando o outro aceita.
- **Presença:** só libera depois do término (ou 90 min após o início, se a missa não tiver término), ou quando o coordenador liberar.
- **Automático:** o histórico apaga o que passou de 7 dias, e ao gerar a escala de fevereiro a de dezembro é apagada.
- **Fotos:** espaço próprio para as fotos (.webp) e para o logo.
