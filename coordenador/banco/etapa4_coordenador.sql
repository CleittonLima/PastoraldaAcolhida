-- =====================================================================
--  ETAPA 4 — Funções extras da área do coordenador
--  Cole no SQL Editor do Supabase e clique em Run (pode rodar de novo).
-- =====================================================================

-- O coordenador redefine a senha de um membro que esqueceu
create or replace function public.coord_redefinir_senha(p_membro uuid, p_senha text)
returns void
language plpgsql security definer set search_path = public, auth, extensions as $$
declare v_user uuid;
begin
  if not is_coord() then raise exception 'Só o coordenador pode fazer isso.'; end if;
  if p_senha !~ '^[0-9]{6}$' then raise exception 'A senha precisa ter 6 números.'; end if;
  select user_id into v_user from membros where id = p_membro;
  if v_user is null then raise exception 'Esse membro ainda não tem conta no app.'; end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_senha, extensions.gen_salt('bf')),
         updated_at = now()
   where id = v_user;
end $$;

-- O coordenador vincula duas pessoas (casal ou família) de uma vez
create or replace function public.coord_vincular(p_a uuid, p_b uuid, p_tipo text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare ga uuid; gb uuid; g uuid;
begin
  if not is_coord() then raise exception 'Só o coordenador pode fazer isso.'; end if;
  if p_a = p_b then raise exception 'Escolha duas pessoas diferentes.'; end if;
  if p_tipo not in ('casal','familia') then raise exception 'Tipo inválido.'; end if;
  select grupo_id into ga from membros where id = p_a;
  select grupo_id into gb from membros where id = p_b;
  if gb is not null then raise exception 'A segunda pessoa já está vinculada a alguém.'; end if;
  if p_tipo = 'casal' and ga is not null then raise exception 'A primeira pessoa já está vinculada. Desfaça antes.'; end if;
  g := ga;
  if g is null then insert into grupos (tipo) values (p_tipo) returning id into g; end if;
  update grupos set tipo = p_tipo where id = g;
  update membros set grupo_id = g, vinculo = p_tipo where id in (p_a, p_b);
  return g;
end $$;

-- O coordenador tira uma pessoa do grupo (se sobrar 1, o grupo acaba)
create or replace function public.coord_desvincular(p_membro uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if not is_coord() then raise exception 'Só o coordenador pode fazer isso.'; end if;
  select grupo_id into g from membros where id = p_membro;
  if g is null then return; end if;
  update membros set grupo_id = null where id = p_membro;
  if (select count(*) from membros where grupo_id = g) < 2 then
    delete from grupos where id = g;
  end if;
end $$;

grant execute on function public.coord_redefinir_senha(uuid, text) to authenticated;
grant execute on function public.coord_vincular(uuid, uuid, text) to authenticated;
grant execute on function public.coord_desvincular(uuid) to authenticated;
