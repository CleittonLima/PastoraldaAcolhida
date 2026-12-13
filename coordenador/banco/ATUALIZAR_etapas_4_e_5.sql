-- =====================================================================
--  ATUALIZAÇÃO COMPLETA: Etapas 4, 4b, 4c, 4d e 5 num arquivo só
--  Cole TUDO no SQL Editor do Supabase e clique em Run.
--  Pode rodar mais de uma vez sem problema.
-- =====================================================================


-- >>>>>>>>>> etapa4_coordenador.sql <<<<<<<<<<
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


-- >>>>>>>>>> etapa4b_coordenadores.sql <<<<<<<<<<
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


-- >>>>>>>>>> etapa4c_paroquia.sql <<<<<<<<<<
-- =====================================================================
--  ETAPA 4C — Nome e logo da paróquia (tela de boas-vindas)
--  Cole no SQL Editor do Supabase e clique em Run (pode rodar de novo).
-- =====================================================================
alter table public.config add column if not exists paroquia_nome text default 'Paróquia Nossa Senhora do Rosário';
alter table public.config add column if not exists paroquia_logo_url text;
update public.config set paroquia_nome = 'Paróquia Nossa Senhora do Rosário' where paroquia_nome is null;


-- >>>>>>>>>> etapa4d_repeticao_mensal.sql <<<<<<<<<<
-- =====================================================================
--  ETAPA 4D — Missas que não são toda semana
--  Ex.: "1ª sexta do mês", "2ª e 4ª quinta", "último domingo".
--  Cole no SQL Editor do Supabase e clique em Run (pode rodar de novo).
-- =====================================================================
-- semanas = em quais semanas do mês acontece (1 a 5; -1 = última)
-- vazio/nulo = toda semana
alter table public.horarios add column if not exists semanas smallint[];
alter table public.horarios drop constraint if exists horarios_semanas_validas;
alter table public.horarios add constraint horarios_semanas_validas
  check (semanas is null or semanas <@ array[1,2,3,4,5,-1]::smallint[]);


-- >>>>>>>>>> etapa5_escala.sql <<<<<<<<<<
-- =====================================================================
--  ETAPA 5 — Escala, festividades, eventos com escolha manual
--           e histórico permanente de quem serviu
--  Cole no SQL Editor do Supabase e clique em Run (pode rodar de novo).
--  Precisa ter rodado antes: etapa1, ajustes, etapa4, 4b, 4c e 4d.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. FESTIVIDADES (ex.: Festa de São Cristóvão, 10/12 a 19/12)
-- ---------------------------------------------------------------------
create table if not exists public.festividades (
  id               uuid primary key default gen_random_uuid(),
  titulo           text not null,
  igreja_id        uuid references public.igrejas on delete set null,
  data_inicio      date not null,
  data_fim         date not null,
  hora_inicio      time not null,              -- horário padrão de todos os dias
  hora_fim         time,
  vagas_casal      smallint not null default 1 check (vagas_casal >= 0),
  vagas_jovem      smallint not null default 2 check (vagas_jovem >= 0),
  igrejas_mantidas uuid[] not null default '{}', -- missas fixas que CONTINUAM durante a festa
  observacao       text,
  criado_em        timestamptz default now(),
  check (data_fim >= data_inicio)
);

-- Ajuste de um dia da festa (outro horário, ou 2 celebrações no mesmo dia).
-- Se um dia tiver ajustes, eles substituem o horário padrão daquele dia.
create table if not exists public.festividade_ajustes (
  id             uuid primary key default gen_random_uuid(),
  festividade_id uuid not null references public.festividades on delete cascade,
  data           date not null,
  hora_inicio    time not null,
  hora_fim       time,
  nota           text
);
create index if not exists festividade_ajustes_festa on public.festividade_ajustes (festividade_id, data);

-- Membros que marcaram "NÃO posso servir nessa festa"
create table if not exists public.festividade_indisponivel (
  membro_id      uuid not null references public.membros on delete cascade,
  festividade_id uuid not null references public.festividades on delete cascade,
  primary key (membro_id, festividade_id)
);

-- ---------------------------------------------------------------------
-- 2. CELEBRAÇÕES: de festa, e de evento (escolha manual, sem escala do mês)
-- ---------------------------------------------------------------------
alter table public.celebracoes add column if not exists festividade_id uuid references public.festividades on delete cascade;
alter table public.celebracoes alter column escala_id drop not null;
-- celebração do evento some junto com o evento
alter table public.celebracoes drop constraint if exists celebracoes_evento_id_fkey;
alter table public.celebracoes add constraint celebracoes_evento_id_fkey
  foreign key (evento_id) references public.eventos on delete cascade;
create index if not exists celebracoes_data on public.celebracoes (data);
create index if not exists celebracoes_festa on public.celebracoes (festividade_id);
create index if not exists celebracoes_evento on public.celebracoes (evento_id);

-- ---------------------------------------------------------------------
-- 3. HISTÓRICO PERMANENTE DE SERVIÇO
--    As escalas antigas são apagadas (fica só o mês atual e o anterior),
--    mas antes de apagar, quem serviu/faltou é guardado aqui para a
--    aba "Assiduidade" e para o rodízio.
-- ---------------------------------------------------------------------
create table if not exists public.servicos_arquivo (
  id          bigint generated always as identity primary key,
  membro_id   uuid not null references public.membros on delete cascade,
  data        date not null,
  hora_inicio time,
  titulo      text,
  igreja_id   uuid,
  tipo        text,          -- 'missa' | 'festa' | 'evento'
  presenca    boolean,
  arquivado_em timestamptz default now()
);
create index if not exists servicos_arquivo_membro on public.servicos_arquivo (membro_id, data);

create or replace function public.arquivar_escala() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into servicos_arquivo (membro_id, data, hora_inicio, titulo, igreja_id, tipo, presenca)
  select m.id, c.data, c.hora_inicio, c.titulo, c.igreja_id,
         case when c.festividade_id is not null then 'festa' when c.evento_id is not null then 'evento' else 'missa' end,
         a.presenca
    from celebracoes c
    join alocacoes a on a.celebracao_id = c.id
    join membros m on (m.id = a.membro_id or (a.grupo_id is not null and m.grupo_id = a.grupo_id))
   where c.escala_id = old.id and old.status = 'publicada';
  return old;
end $$;
drop trigger if exists arquivar_escala on public.escalas;
create trigger arquivar_escala before delete on public.escalas
  for each row execute function public.arquivar_escala();

-- Tudo o que cada membro serviu (atual + arquivado). Só conta escala PUBLICADA e eventos.
drop view if exists public.servicos_membros;
create view public.servicos_membros with (security_invoker = true) as
  select m.id as membro_id, c.data, c.hora_inicio, c.hora_fim, c.titulo, c.igreja_id,
         case when c.festividade_id is not null then 'festa' when c.evento_id is not null then 'evento' else 'missa' end as tipo,
         a.presenca, a.id as alocacao_id, c.id as celebracao_id, null::bigint as arquivo_id
    from alocacoes a
    join celebracoes c on c.id = a.celebracao_id
    left join escalas e on e.id = c.escala_id
    join membros m on (m.id = a.membro_id or (a.grupo_id is not null and m.grupo_id = a.grupo_id))
   where c.escala_id is null or e.status = 'publicada'
  union all
  select s.membro_id, s.data, s.hora_inicio, null, s.titulo, s.igreja_id, s.tipo, s.presenca, null, null, s.id
    from servicos_arquivo s;

-- ---------------------------------------------------------------------
-- 4. QUEM VÊ O QUÊ
-- ---------------------------------------------------------------------
alter table public.festividades             enable row level security;
alter table public.festividade_ajustes      enable row level security;
alter table public.festividade_indisponivel enable row level security;
alter table public.servicos_arquivo         enable row level security;

drop policy if exists fest_ler on public.festividades;
drop policy if exists fest_coord on public.festividades;
create policy fest_ler   on public.festividades for select to authenticated using (true);
create policy fest_coord on public.festividades for all to authenticated using (is_coord()) with check (is_coord());

drop policy if exists festaj_ler on public.festividade_ajustes;
drop policy if exists festaj_coord on public.festividade_ajustes;
create policy festaj_ler   on public.festividade_ajustes for select to authenticated using (true);
create policy festaj_coord on public.festividade_ajustes for all to authenticated using (is_coord()) with check (is_coord());

drop policy if exists festind_todos on public.festividade_indisponivel;
create policy festind_todos on public.festividade_indisponivel for all to authenticated
  using (membro_id = meu_id() or is_coord()) with check (membro_id = meu_id() or is_coord());

drop policy if exists arq_ler on public.servicos_arquivo;
drop policy if exists arq_coord on public.servicos_arquivo;
create policy arq_ler   on public.servicos_arquivo for select to authenticated using (membro_id = meu_id() or is_coord());
create policy arq_coord on public.servicos_arquivo for all to authenticated using (is_coord()) with check (is_coord());

-- Escalas: membro vê as publicadas; rascunho só o coordenador
drop policy if exists esc_ler on public.escalas;
create policy esc_ler on public.escalas for select to authenticated
  using (is_coord() or status = 'publicada');

-- Celebrações: membro vê do 1º dia do mês atual em diante
-- (o mês anterior fica só para o coordenador). Eventos aparecem assim que salvos.
drop policy if exists cel_ler on public.celebracoes;
create policy cel_ler on public.celebracoes for select to authenticated
  using (is_coord() or (
    data >= date_trunc('month', agora_local())::date
    and (escala_id is null or escala_id in (select id from escalas where status = 'publicada'))
  ));

grant select, insert, update, delete on public.festividades, public.festividade_ajustes,
  public.festividade_indisponivel, public.servicos_arquivo to authenticated;
grant select on public.servicos_membros to authenticated;
revoke all on public.servicos_membros from anon;

-- ---------------------------------------------------------------------
-- 5. PRESENÇA: o coordenador muda à vontade (já pode, pela regra alo_coord).
--    O membro marca pela função marcar_presenca (só depois do término).
-- ---------------------------------------------------------------------


-- >>>>>>>>>> ajuste: apagar escala no botão apaga as presenças <<<<<<<<<<
-- =====================================================================
--  AJUSTE — Apagar uma escala no botão apaga também as presenças dela.
--  Só a limpeza AUTOMÁTICA (meses antigos) guarda o histórico.
--  Cole no SQL Editor do Supabase e clique em Run (pode rodar de novo).
-- =====================================================================

-- A limpeza automática avisa que é ela quem está apagando
create or replace function public.limpar_escalas_antigas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('acolhida.arquivar', '1', true);
  delete from escalas
   where (ano * 12 + mes) < (new.ano * 12 + new.mes) - 1;
  perform set_config('acolhida.arquivar', '', true);
  return new;
end $$;

-- Só guarda no histórico quando for a limpeza automática
create or replace function public.arquivar_escala() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('acolhida.arquivar', true), '') <> '1' then
    return old;   -- apagada pelo coordenador: some tudo
  end if;
  insert into servicos_arquivo (membro_id, data, hora_inicio, titulo, igreja_id, tipo, presenca)
  select m.id, c.data, c.hora_inicio, c.titulo, c.igreja_id,
         case when c.festividade_id is not null then 'festa' when c.evento_id is not null then 'evento' else 'missa' end,
         a.presenca
    from celebracoes c
    join alocacoes a on a.celebracao_id = c.id
    join membros m on (m.id = a.membro_id or (a.grupo_id is not null and m.grupo_id = a.grupo_id))
   where c.escala_id = old.id and old.status = 'publicada';
  return old;
end $$;



-- >>>>>>>>>> etapa7_trocas.sql <<<<<<<<<<
-- =====================================================================
--  ETAPA 7 — Trocas mais seguras
--  Cole no SQL Editor do Supabase e clique em Run (pode rodar de novo).
-- =====================================================================

-- (a lista pública membros_publico é recriada mais abaixo, na parte da etapa 8, já com tem_app)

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


-- >>>>>>>>>> etapa7b_contatos.sql <<<<<<<<<<
-- =====================================================================
--  AJUSTE — Vários contatos da coordenação (nome + WhatsApp)
--  Cole no SQL Editor do Supabase e clique em Run (pode rodar de novo).
-- =====================================================================
alter table public.config add column if not exists contatos jsonb not null default '[]'::jsonb;

-- O número que já estava cadastrado vira o primeiro contato da lista
update public.config
   set contatos = jsonb_build_array(jsonb_build_object('nome', 'Coordenação', 'telefone', whatsapp_coordenador))
 where whatsapp_coordenador is not null and contatos = '[]'::jsonb;

notify pgrst, 'reload schema';


-- >>>>>>>>>> etapa8_igrejas_aniversarios.sql <<<<<<<<<<
-- =====================================================================
--  ETAPA 8 — Foto e cor das igrejas + aniversários
--  Cole no SQL Editor do Supabase e clique em Run (pode rodar de novo).
-- =====================================================================

-- Igrejas: cor (ex.: #2b4c9b) e foto de capa
alter table public.igrejas add column if not exists cor      text;
alter table public.igrejas add column if not exists foto_url text;

-- Aniversário só com DIA e MÊS, no formato "MM-DD" (ex.: 03 de julho = "07-03")
alter table public.membros     add column if not exists aniversario text;
alter table public.dependentes add column if not exists aniversario text;
alter table public.membros     drop constraint if exists membros_aniversario_formato;
alter table public.dependentes drop constraint if exists dependentes_aniversario_formato;
alter table public.membros     add constraint membros_aniversario_formato     check (aniversario is null or aniversario ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.dependentes add constraint dependentes_aniversario_formato check (aniversario is null or aniversario ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');

-- Frase padrão de aniversário (o coordenador pode editar)
alter table public.config add column if not exists frase_aniversario text
  default 'Feliz aniversário, {nome}! 🎉 Que Deus abençoe sua vida com paz, saúde e muita alegria. Obrigado por fazer parte da Pastoral da Acolhida! 💙';
update public.config set frase_aniversario = 'Feliz aniversário, {nome}! 🎉 Que Deus abençoe sua vida com paz, saúde e muita alegria. Obrigado por fazer parte da Pastoral da Acolhida! 💙'
 where frase_aniversario is null;

-- O membro pode mudar o próprio aniversário (o resto continua protegido)
-- (a regra de proteção só bloqueia nome completo, telefone e vínculo)

-- Lista pública passa a mostrar o aniversário (só dia e mês)
create or replace view public.membros_publico as
  select m.id, m.apelido, m.nome_completo, right(m.telefone, 4) as tel_final,
         m.foto_url, m.vinculo, m.grupo_id, m.ativo,
         case when m.grupo_id is not null then g.tipo
              when exists (select 1 from dependentes d where d.responsavel_id = m.id) then 'familia'
              else 'jovem' end as categoria,
         (m.user_id is not null) as tem_app,
         m.aniversario
    from membros m
    left join grupos g on g.id = m.grupo_id;
revoke all on public.membros_publico from anon, public;
grant select on public.membros_publico to authenticated;

notify pgrst, 'reload schema';

-- Avisa o Supabase para enxergar as funções novas na hora
-- ===== ETAPA 10 — aprovação de entrada =====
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


-- ===== ETAPA 9 — revisão final de segurança =====
-- 1) Ninguém de fora (anon/public) executa funções do esquema public
revoke execute on all functions in schema public from public, anon;

-- 2) Quem está logado (membros e coordenadores) continua podendo usar
grant execute on all functions in schema public to authenticated;

-- 3) Funções criadas no futuro já nascem fechadas para quem não está logado
alter default privileges in schema public revoke execute on functions from public, anon;
alter default privileges in schema public grant execute on functions to authenticated;


notify pgrst, 'reload schema';
