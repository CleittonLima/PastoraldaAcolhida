-- =====================================================================
-- ACOLHIDA · Etapa 10 — APROVAÇÃO DE ENTRADA
-- Rode no Supabase (SQL Editor → New query → colar → Run).
-- Pode rodar quantas vezes quiser.
--
-- O que muda:
--  • Quem cria a conta pelo app fica "aguardando aprovação" e só vê a
--    tela "O que é ser Acolhida?" até a coordenação aceitar.
--  • A coordenação pode ACEITAR, RECUSAR (a conta é apagada) ou BLOQUEAR.
--  • A trava fica no banco: quem não foi aprovado não vê escala, igrejas,
--    eventos nem a lista de membros, nem mexendo no navegador.
--  • Quem já está cadastrado hoje continua aprovado.
--  • Quem a coordenação já tinha cadastrado (mesmo telefone) entra direto.
-- =====================================================================

-- 1) Situação de cada membro
alter table public.membros
  add column if not exists status text not null default 'aprovado',
  add column if not exists pedido_em timestamptz;
do $$ begin
  alter table public.membros add constraint membros_status_ok check (status in ('pendente', 'aprovado', 'bloqueado'));
exception when duplicate_object then null; end $$;

-- 2) Textos da tela de espera (a coordenação edita em Configurações)
alter table public.config
  add column if not exists espera_titulo text,
  add column if not exists espera_texto  text,
  add column if not exists espera_rodape text,
  add column if not exists msg_bloqueado text;

-- 3) Quem está logado pode usar o app? (coordenador ou membro aprovado)
create or replace function public.aprovado() returns boolean
language sql stable security definer set search_path = public as $$
  select is_coord() or exists (select 1 from membros where user_id = auth.uid() and status = 'aprovado');
$$;

-- 4) Conta nova criada pelo app entra como "aguardando".
--    Se a coordenação já tinha cadastrado o telefone, a conta é ligada a ele
--    e continua aprovada.
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_tel text := new.raw_user_meta_data->>'telefone';
begin
  if v_tel is null then return new; end if;          -- conta de coordenador (sem telefone)
  perform set_config('acolhida.interno', '1', true);
  update membros set user_id = new.id where telefone = v_tel and user_id is null;
  if not found then
    insert into membros (user_id, nome_completo, apelido, telefone, status, pedido_em)
    values (new.id,
            new.raw_user_meta_data->>'nome_completo',
            coalesce(nullif(new.raw_user_meta_data->>'apelido', ''), split_part(new.raw_user_meta_data->>'nome_completo', ' ', 1)),
            v_tel, 'pendente', now());
  end if;
  return new;
end $$;

-- 5) Membro não muda nome, telefone, vínculo nem a própria situação
create or replace function public.proteger_membro() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- liberado para: coordenador, funções do sistema e o painel do Supabase (sem login)
  if is_coord() or auth.uid() is null
     or coalesce(current_setting('acolhida.interno', true), '') = '1' then
    return new;
  end if;
  if new.nome_completo is distinct from old.nome_completo
     or new.telefone   is distinct from old.telefone
     or new.user_id    is distinct from old.user_id
     or new.grupo_id   is distinct from old.grupo_id then
    raise exception 'Nome completo e telefone só podem ser alterados pelo coordenador.';
  end if;
  if new.status is distinct from old.status or new.pedido_em is distinct from old.pedido_em then
    raise exception 'Só a coordenação aprova ou bloqueia o acesso.';
  end if;
  return new;
end $$;

-- 6) Lista pública: só aprovados aparecem, e só para quem foi aprovado
create or replace view public.membros_publico as
  select m.id, m.apelido, m.nome_completo, right(m.telefone, 4) as tel_final,
         m.foto_url, m.vinculo, m.grupo_id, m.ativo,
         case when m.grupo_id is not null then g.tipo
              when exists (select 1 from dependentes d where d.responsavel_id = m.id) then 'familia'
              else 'jovem' end as categoria,
         (m.user_id is not null) as tem_app,
         m.aniversario
    from membros m
    left join grupos g on g.id = m.grupo_id
   where m.status = 'aprovado' and public.aprovado();
revoke all on public.membros_publico from anon, public;
grant select on public.membros_publico to authenticated;

-- 7) Igrejas, horários, eventos, festas, escalas e celebrações: só para aprovados
drop policy if exists igr_ler    on public.igrejas;
drop policy if exists hor_ler    on public.horarios;
drop policy if exists exc_ler    on public.horario_excecoes;
drop policy if exists evt_ler    on public.eventos;
drop policy if exists fest_ler   on public.festividades;
drop policy if exists festaj_ler on public.festividade_ajustes;
drop policy if exists esc_ler    on public.escalas;
drop policy if exists cel_ler    on public.celebracoes;
drop policy if exists dep_ler    on public.dependentes;

create policy igr_ler    on public.igrejas             for select to authenticated using (aprovado());
create policy hor_ler    on public.horarios            for select to authenticated using (aprovado());
create policy exc_ler    on public.horario_excecoes    for select to authenticated using (aprovado());
create policy evt_ler    on public.eventos             for select to authenticated using (aprovado());
create policy fest_ler   on public.festividades        for select to authenticated using (aprovado());
create policy festaj_ler on public.festividade_ajustes for select to authenticated using (aprovado());
create policy esc_ler on public.escalas for select to authenticated
  using (is_coord() or (aprovado() and status = 'publicada'));
create policy cel_ler on public.celebracoes for select to authenticated
  using (is_coord() or (
    aprovado()
    and data >= date_trunc('month', agora_local())::date
    and (escala_id is null or escala_id in (select id from escalas where status = 'publicada'))
  ));
-- Filhos: os próprios sempre; os dos outros só para aprovados (e só de membros aprovados)
create policy dep_ler on public.dependentes for select to authenticated
  using (is_coord() or responsavel_id = meu_id()
         or (aprovado() and responsavel_id in (select id from membros where status = 'aprovado')));

grant execute on function public.aprovado() to authenticated;
revoke execute on function public.aprovado() from public, anon;

notify pgrst, 'reload schema';
