-- =====================================================================
--  ETAPA 7 — Trocas mais seguras
--  Cole no SQL Editor do Supabase e clique em Run (pode rodar de novo).
-- =====================================================================

-- A lista pública passa a dizer se a pessoa tem o app (só quem tem pode aceitar troca)
create or replace view public.membros_publico as
  select m.id, m.apelido, m.nome_completo, right(m.telefone, 4) as tel_final,
         m.foto_url, m.vinculo, m.grupo_id, m.ativo,
         case when m.grupo_id is not null then g.tipo
              when exists (select 1 from dependentes d where d.responsavel_id = m.id) then 'familia'
              else 'jovem' end as categoria,
         (m.user_id is not null) as tem_app
    from membros m
    left join grupos g on g.id = m.grupo_id;
revoke all on public.membros_publico from anon, public;
grant select on public.membros_publico to authenticated;

-- Hora local de início de uma celebração
create or replace function public.inicio_celebracao(c celebracoes) returns timestamp
language sql stable as $$ select c.data + c.hora_inicio; $$;

-- Pedir troca: só para dia que ainda não chegou e para quem tem o app
create or replace function public.pedir_troca(p_alocacao uuid, p_destinatario uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare t uuid; c celebracoes; dest membros;
begin
  if not eh_minha_alocacao(p_alocacao) then raise exception 'Você não está nessa escala.'; end if;
  select c2.* into c from celebracoes c2 join alocacoes a on a.celebracao_id = c2.id where a.id = p_alocacao;
  if inicio_celebracao(c) <= agora_local() then raise exception 'Esse dia já passou.'; end if;
  select * into dest from membros where id = p_destinatario;
  if dest.id is null then raise exception 'Pessoa não encontrada.'; end if;
  if dest.id = meu_id() or (dest.grupo_id is not null and dest.grupo_id = meu_grupo()) then raise exception 'Escolha outra pessoa.'; end if;
  if not exists (select 1 from membros where (id = dest.id or (dest.grupo_id is not null and grupo_id = dest.grupo_id)) and user_id is not null) then
    raise exception 'Essa pessoa ainda não tem o app. Peça ao coordenador para fazer a troca.';
  end if;
  if exists (select 1 from trocas where alocacao_origem = p_alocacao and destinatario_id = p_destinatario and status = 'pendente') then
    raise exception 'Você já mandou um pedido para essa pessoa.';
  end if;
  insert into trocas (alocacao_origem, solicitante_id, destinatario_id)
  values (p_alocacao, meu_id(), p_destinatario) returning id into t;
  return t;
end $$;

-- Aceitar troca: confere dias que já passaram e quem ficaria 2x no mesmo dia
create or replace function public.aceitar_troca(p_troca uuid, p_destino uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  t trocas; dest membros; orig alocacoes; d alocacoes; co celebracoes; cd celebracoes;
  nome_a text; nome_b text;
  -- "unidade" de quem pediu e de quem aceita (membro sozinho ou grupo)
  u_sol_m uuid; u_sol_g uuid; u_des_m uuid; u_des_g uuid;
begin
  select * into t from trocas where id = p_troca for update;
  if t.id is null or t.status <> 'pendente' then raise exception 'Essa troca não está mais disponível.'; end if;
  select * into dest from membros where id = t.destinatario_id;
  if not (dest.id = meu_id() or (dest.grupo_id is not null and dest.grupo_id = meu_grupo())) then
    raise exception 'Essa solicitação não é para você.';
  end if;

  select * into orig from alocacoes where id = t.alocacao_origem for update;
  if orig.id is null then raise exception 'Essa escala mudou e a troca não vale mais.'; end if;
  select * into co from celebracoes where id = orig.celebracao_id;
  if inicio_celebracao(co) <= agora_local() then raise exception 'Esse dia já passou.'; end if;
  u_sol_m := orig.membro_id; u_sol_g := orig.grupo_id;
  u_des_m := case when dest.grupo_id is null then dest.id end; u_des_g := dest.grupo_id;

  -- quem aceita não pode já estar escalado no dia que vai assumir
  if exists (select 1 from alocacoes a join celebracoes c on c.id = a.celebracao_id
              where c.data = co.data and a.id <> orig.id and (a.id <> coalesce(p_destino, '00000000-0000-0000-0000-000000000000'::uuid))
                and ((u_des_m is not null and a.membro_id = u_des_m) or (u_des_g is not null and a.grupo_id = u_des_g))) then
    raise exception 'Você já está escalado(a) nesse dia.';
  end if;

  if p_destino is null then
    update alocacoes set membro_id = u_des_m, grupo_id = u_des_g, nao_pode = false where id = orig.id;
  else
    select * into d from alocacoes where id = p_destino for update;
    if not (d.membro_id = dest.id or (d.grupo_id is not null and d.grupo_id = dest.grupo_id)) then
      raise exception 'Essa data não é sua.';
    end if;
    if d.tipo_vaga <> orig.tipo_vaga then
      raise exception 'A troca precisa ser entre o mesmo tipo (jovem com jovem, casal com casal).';
    end if;
    select * into cd from celebracoes where id = d.celebracao_id;
    if inicio_celebracao(cd) <= agora_local() then raise exception 'Essa sua data já passou.'; end if;
    -- quem pediu não pode já estar escalado no dia que vai assumir
    if exists (select 1 from alocacoes a join celebracoes c on c.id = a.celebracao_id
                where c.data = cd.data and a.id <> d.id and a.id <> orig.id
                  and ((u_sol_m is not null and a.membro_id = u_sol_m) or (u_sol_g is not null and a.grupo_id = u_sol_g))) then
      raise exception 'Quem pediu a troca já está escalado(a) nessa data. Escolha outra.';
    end if;
    update alocacoes set membro_id = d.membro_id, grupo_id = d.grupo_id, nao_pode = false where id = orig.id;
    update alocacoes set membro_id = u_sol_m,    grupo_id = u_sol_g,    nao_pode = false where id = d.id;
  end if;

  update trocas set status = 'aceita', alocacao_destino = p_destino, respondida_em = now() where id = t.id;
  update trocas set status = 'cancelada', respondida_em = now()
   where alocacao_origem = orig.id and status = 'pendente' and id <> t.id;

  select apelido into nome_a from membros where id = t.solicitante_id;
  nome_b := dest.apelido;
  insert into historico (coordenador, acao, detalhes)
  values ('Sistema', 'Troca aceita', nome_a || ' ⇄ ' || nome_b || ' · ' || co.titulo || ' ' || to_char(co.data, 'DD/MM')
          || case when p_destino is not null then ' (em troca de ' || cd.titulo || ' ' || to_char(cd.data, 'DD/MM') || ')' else ' (substituição)' end);
end $$;

-- "Não posso ir" também avisa no histórico do coordenador
create or replace function public.marcar_nao_posso(p_alocacao uuid, p_valor boolean) returns void
language plpgsql security definer set search_path = public as $$
declare c celebracoes; nome text;
begin
  if not eh_minha_alocacao(p_alocacao) then raise exception 'Você não está nessa escala.'; end if;
  select c2.* into c from celebracoes c2 join alocacoes a on a.celebracao_id = c2.id where a.id = p_alocacao;
  update alocacoes set nao_pode = p_valor where id = p_alocacao;
  select apelido into nome from membros where id = meu_id();
  insert into historico (coordenador, acao, detalhes)
  values ('Sistema', case when p_valor then 'Não pode ir' else 'Voltou a poder ir' end, nome || ' · ' || c.titulo || ' ' || to_char(c.data, 'DD/MM'));
  -- desmarcou: cancela os pedidos de troca pendentes desse dia
  if not p_valor then
    update trocas set status = 'cancelada', respondida_em = now() where alocacao_origem = p_alocacao and status = 'pendente';
  end if;
end $$;

grant execute on function public.pedir_troca(uuid, uuid) to authenticated;
grant execute on function public.aceitar_troca(uuid, uuid) to authenticated;
grant execute on function public.marcar_nao_posso(uuid, boolean) to authenticated;
notify pgrst, 'reload schema';
