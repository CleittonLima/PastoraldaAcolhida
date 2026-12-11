-- =====================================================================
--  ETAPA 4B — Cada coordenador com seu próprio e-mail e senha
--  Cole no SQL Editor do Supabase e clique em Run (pode rodar de novo).
-- =====================================================================
alter table public.coordenadores add column if not exists nome  text;
alter table public.coordenadores add column if not exists email text;

-- Coordenadores veem a lista; cada um só muda o PRÓPRIO nome
drop policy if exists coord_ver on public.coordenadores;
drop policy if exists coord_meu_nome on public.coordenadores;
create policy coord_ver on public.coordenadores for select to authenticated using (public.is_coord());
create policy coord_meu_nome on public.coordenadores for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke insert, update, delete on public.coordenadores from authenticated;
grant select on public.coordenadores to authenticated;
grant update (nome) on public.coordenadores to authenticated;

-- Preenche o e-mail de quem já é coordenador
update public.coordenadores c set email = u.email from auth.users u where u.id = c.user_id and c.email is null;

-- A lista antiga de nomes não é mais usada
drop table if exists public.coordenadores_nomes;

-- =====================================================================
--  COMO ADICIONAR UM COORDENADOR (repita para cada um)
--  1) Authentication > Users > Add user > Create new user
--     - e-mail real da pessoa e uma senha provisória
--     - marque "Auto Confirm User"
--  2) Rode o bloco abaixo trocando o e-mail e o nome:
--
--  insert into public.coordenadores (user_id, nome, email)
--  select id, 'Nome da Pessoa', email from auth.users where email = 'email@gmail.com'
--  on conflict (user_id) do update set nome = excluded.nome, email = excluded.email;
--
--  COMO TIRAR UM COORDENADOR:
--  delete from public.coordenadores where email = 'email@gmail.com';
--  (e, se quiser, apague o usuário em Authentication > Users)
-- =====================================================================
