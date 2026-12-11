-- =====================================================================
--  COORDENADORES — ADICIONAR (ou remover)
--  Pastoral da Acolhida · deixe salvo no SQL Editor do Supabase
-- =====================================================================
--
--  ANTES DE RODAR (só na primeira vez de cada pessoa):
--    1) Vá em Authentication > Users > Add user > Create new user
--    2) Coloque o e-mail da pessoa e uma senha provisória
--    3) Marque "Auto Confirm User" e clique em Create user
--
--  DEPOIS:
--    4) Troque o NOME e o E-MAIL logo abaixo (entre as aspas simples)
--    5) Clique em Run
--    6) Avise a pessoa para entrar pelo "Sou coordenador" e trocar a
--       senha em Configurações > Trocar minha senha
--
--  Pode rodar de novo para a mesma pessoa: só atualiza o nome.
-- =====================================================================

do $$
declare
  -- ✏️ TROQUE AQUI ------------------------------------------------------
  v_nome  text := 'Nome da Pessoa';             -- como vai aparecer no histórico
  v_email text := 'email.da.pessoa@gmail.com';  -- o mesmo do Authentication
  -- --------------------------------------------------------------------
  v_id uuid;
begin
  -- procura a conta criada no Authentication (ignora maiúsculas e espaços)
  select id into v_id from auth.users where lower(email) = lower(trim(v_email));

  if v_id is null then
    raise exception 'Não achei a conta %. Crie primeiro em Authentication > Users (passos 1 a 3).', v_email;
  end if;

  -- coloca na lista de coordenadores (ou só atualiza o nome, se já estiver)
  insert into public.coordenadores (user_id, nome, email)
  values (v_id, trim(v_nome), lower(trim(v_email)))
  on conflict (user_id) do update set nome = excluded.nome, email = excluded.email;

  raise notice '✅ % (%) agora é coordenador(a).', v_nome, v_email;
end $$;

-- Mostra quem é coordenador agora (confira se a pessoa apareceu)
select nome as "Coordenador", email as "E-mail" from public.coordenadores order by nome;


-- =====================================================================
--  REMOVER UM COORDENADOR
--  Para usar: apague os dois tracinhos (--) do início da linha "delete",
--  troque o e-mail, e rode SÓ essa linha (selecione ela e clique em Run).
--  Isso tira a pessoa da coordenação, mas a conta continua existindo.
--  Para apagar a conta de vez: Authentication > Users > ... > Delete user.
-- =====================================================================

-- delete from public.coordenadores where lower(email) = lower('email.da.pessoa@gmail.com');
