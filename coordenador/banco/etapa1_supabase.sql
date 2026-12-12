-- =====================================================================
--  PASTORAL DA ACOLHIDA — ETAPA 1: BANCO DE DADOS (Supabase)
--  Como usar: Supabase > SQL Editor > New query > cole TUDO > Run.
--  Rode UMA vez, num projeto novo.
-- =====================================================================

-- Extensão para tarefas automáticas (limpeza do histórico)
create extension if not exists pg_cron;

-- ---------------------------------------------------------------------
-- 1. CONFIGURAÇÕES DO SISTEMA (uma linha só, editada pelo coordenador)
-- ---------------------------------------------------------------------
create table public.config (
  id                   int primary key default 1 check (id = 1),
  nome_sistema         text not null default 'Pastoral da Acolhida',
  subtitulo            text default 'Paróquia Nossa Senhora do Rosário',
  logo_url             text,
  frase_rodape         text default 'Servir com alegria é acolher como Cristo acolhe.',
  link_grupo           text,              -- link do grupo do WhatsApp
  whatsapp_coordenador text,              -- só números, ex: 5587999999999
  limite_mensal        int not null default 2,   -- máx. de vezes por mês por pessoa
  duracao_padrao_min   int not null default 90,  -- usado quando a missa não tem término
  atualizado_em        timestamptz default now()
);
insert into public.config (id) values (1);

-- Contas que são de coordenador (login compartilhado)
create table public.coordenadores (
  user_id uuid primary key references auth.users on delete cascade
);
-- Nomes dos coordenadores (escolhidos ao entrar, aparecem no histórico)
create table public.coordenadores_nomes (
  id   bigint generated always as identity primary key,
  nome text not null unique
);

-- ---------------------------------------------------------------------
-- 2. MEMBROS, "SERVEM JUNTOS" E FILHOS
-- ---------------------------------------------------------------------
-- Grupo = pessoas COM CONTA que servem juntas (casal ou família)
create table public.grupos (
  id        uuid primary key default gen_random_uuid(),
  tipo      text not null check (tipo in ('casal','familia')),
  criado_em timestamptz default now()
);

create table public.membros (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid unique references auth.users on delete set null, -- null = membro sem app (cadastrado pelo coordenador)
  nome_completo text not null,
  apelido       text not null,                    -- nome que aparece no perfil e na escala
  telefone      text not null unique check (telefone ~ '^[0-9]{12,13}$'), -- ex: 5587999999999
  foto_url      text,
  vinculo       text check (vinculo in ('casal','familia')), -- o que a pessoa declarou ("sou casado")
  grupo_id      uuid references public.grupos on delete set null,
  ativo         boolean not null default true,     -- inativo = fica fora das próximas escalas
  criado_em     timestamptz default now()
);

-- Filhos (ou outros) SEM conta que servem junto com o responsável
create table public.dependentes (
  id             uuid primary key default gen_random_uuid(),
  responsavel_id uuid not null references public.membros on delete cascade,
  nome_completo  text not null,
  apelido        text not null,
  criado_em      timestamptz default now()
);

-- Pastorais/movimentos que a pessoa participa (EJC, ECC, JMV, Outra...)
create table public.membro_pastorais (
  id        bigint generated always as identity primary key,
  membro_id uuid not null references public.membros on delete cascade,
  nome      text not null,
  ano       int check (ano between 1950 and 2100),  -- ano que fez (EJC/ECC)
  unique (membro_id, nome)
);

-- ---------------------------------------------------------------------
-- 3. IGREJAS, HORÁRIOS FIXOS, EXCEÇÕES E EVENTOS
-- ---------------------------------------------------------------------
create table public.igrejas (
  id        uuid primary key default gen_random_uuid(),
  nome      text not null,
  endereco  text,
  maps_url  text,                       -- link do Google Maps (botão "Abrir no Maps")
  ativa     boolean not null default true,  -- inativa = em reforma, sai da escala
  ordem     int default 0,
  criado_em timestamptz default now()
);

-- Missas que se repetem toda semana (ex: Matriz, quinta, 18h)
create table public.horarios (
  id          uuid primary key default gen_random_uuid(),
  igreja_id   uuid not null references public.igrejas on delete cascade,
  dia_semana  smallint not null check (dia_semana between 0 and 6), -- 0=domingo ... 6=sábado
  hora_inicio time not null,
  hora_fim    time,                       -- opcional
  vagas_casal smallint not null default 1 check (vagas_casal >= 0), -- casais/famílias
  vagas_jovem smallint not null default 2 check (vagas_jovem >= 0),
  ativo       boolean not null default true
);

-- Dia em que uma missa fixa NÃO vai acontecer
create table public.horario_excecoes (
  id         bigint generated always as identity primary key,
  horario_id uuid not null references public.horarios on delete cascade,
  data       date not null,
  motivo     text,
  unique (horario_id, data)
);

-- Eventos avulsos que precisam da acolhida (missa extra, Natal, etc.)
create table public.eventos (
  id          uuid primary key default gen_random_uuid(),
  titulo      text not null,
  igreja_id   uuid references public.igrejas on delete set null,
  local       text,
  maps_url    text,
  data        date not null,
  hora_inicio time not null,
  hora_fim    time,
  vagas_casal smallint not null default 1 check (vagas_casal >= 0),
  vagas_jovem smallint not null default 2 check (vagas_jovem >= 0),
  observacao  text,
  criado_em   timestamptz default now()
);

-- Onde/quando cada membro PODE ou PREFERE servir
create table public.disponibilidade (
  id         bigint generated always as identity primary key,
  membro_id  uuid not null references public.membros on delete cascade,
  horario_id uuid references public.horarios on delete cascade,
  evento_id  uuid references public.eventos  on delete cascade,
  nivel      text not null check (nivel in ('pode','prefere')),
  check ((horario_id is null) <> (evento_id is null)),
  unique (membro_id, horario_id),
  unique (membro_id, evento_id)
);

-- ---------------------------------------------------------------------
-- 4. ESCALAS
-- ---------------------------------------------------------------------
create table public.escalas (
  id           uuid primary key default gen_random_uuid(),
  ano          int not null,
  mes          int not null check (mes between 1 and 12),
  status       text not null default 'rascunho' check (status in ('rascunho','publicada')),
  criada_em    timestamptz default now(),
  publicada_em timestamptz,
  unique (ano, mes)
);

-- Cada missa/evento daquele mês (cópia "congelada" na hora de gerar)
create table public.celebracoes (
  id                 uuid primary key default gen_random_uuid(),
  escala_id          uuid not null references public.escalas on delete cascade,
  data               date not null,
  hora_inicio        time not null,
  hora_fim           time,
  igreja_id          uuid references public.igrejas  on delete set null,
  horario_id         uuid references public.horarios on delete set null,
  evento_id          uuid references public.eventos  on delete set null,
  titulo             text not null,
  local              text,
  vagas_casal        smallint not null default 1,
  vagas_jovem        smallint not null default 2,
  presenca_liberada  boolean not null default false   -- coordenador libera antes do fim
);

-- Quem foi escalado em cada celebração (um jovem OU um grupo)
create table public.alocacoes (
  id                  uuid primary key default gen_random_uuid(),
  celebracao_id       uuid not null references public.celebracoes on delete cascade,
  tipo_vaga           text not null check (tipo_vaga in ('casal','jovem')),
  membro_id           uuid references public.membros on delete cascade,
  grupo_id            uuid references public.grupos  on delete cascade,
  travado             boolean not null default false,  -- rascunho: manter ao gerar de novo
  nao_pode            boolean not null default false,  -- marcou "não posso"
  presenca            boolean,                         -- null = não marcou
  presenca_marcada_em timestamptz,
  check ((membro_id is null) <> (grupo_id is null))
);

-- Trocas entre membros
create table public.trocas (
  id               uuid primary key default gen_random_uuid(),
  alocacao_origem  uuid not null references public.alocacoes on delete cascade, -- dia que o solicitante não pode
  alocacao_destino uuid references public.alocacoes on delete cascade,          -- dia do outro (null = só substituição)
  solicitante_id   uuid not null references public.membros on delete cascade,
  destinatario_id  uuid not null references public.membros on delete cascade,
  status           text not null default 'pendente'
                   check (status in ('pendente','aceita','recusada','cancelada')),
  criada_em        timestamptz default now(),
  respondida_em    timestamptz
);

-- Histórico de ações (limpo automaticamente a cada 7 dias)
create table public.historico (
  id          bigint generated always as identity primary key,
  coordenador text,          -- nome escolhido ao entrar (ou "Sistema")
  acao        text not null,
  detalhes    text,
  criado_em   timestamptz default now()
);

-- Índices para deixar as consultas rápidas
create index on public.membros (grupo_id);
create index on public.dependentes (responsavel_id);
create index on public.horarios (igreja_id);
create index on public.disponibilidade (membro_id);
create index on public.celebracoes (escala_id, data);
create index on public.alocacoes (celebracao_id);
create index on public.alocacoes (membro_id);
create index on public.alocacoes (grupo_id);
create index on public.trocas (destinatario_id, status);

-- =====================================================================
-- 5. FUNÇÕES AUXILIARES
-- =====================================================================

-- Quem está logado é coordenador?
create or replace function public.is_coord() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from coordenadores where user_id = auth.uid());
$$;

-- id do membro logado
create or replace function public.meu_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from membros where user_id = auth.uid();
$$;

-- grupo do membro logado
create or replace function public.meu_grupo() returns uuid
language sql stable security definer set search_path = public as $$
  select grupo_id from membros where user_id = auth.uid();
$$;

-- Hora local (Serra Talhada / PE)
create or replace function public.agora_local() returns timestamp
language sql stable as $$ select (now() at time zone 'America/Recife'); $$;

-- Índice do mês atual (ano*12+mes) para saber o que é "mês anterior"
create or replace function public.mes_idx_atual() returns int
language sql stable as $$
  select extract(year from agora_local())::int * 12 + extract(month from agora_local())::int;
$$;

-- A alocação é minha (sozinho ou do meu grupo)?
create or replace function public.eh_minha_alocacao(p_alocacao uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from alocacoes a
    where a.id = p_alocacao
      and (a.membro_id = meu_id() or (a.grupo_id is not null and a.grupo_id = meu_grupo()))
  );
$$;

-- =====================================================================
-- 6. GATILHOS (rodam sozinhos)
-- =====================================================================

-- 6.1 Quando alguém cria conta no app, cria (ou liga) o membro.
--     Se o coordenador já tinha cadastrado o telefone, a conta é ligada a ele.
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_tel text := new.raw_user_meta_data->>'telefone';
begin
  if v_tel is null then return new; end if;          -- ex.: conta do coordenador
  perform set_config('acolhida.interno', '1', true);
  update membros set user_id = new.id where telefone = v_tel and user_id is null;
  if not found then
    insert into membros (user_id, nome_completo, apelido, telefone)
    values (new.id,
            new.raw_user_meta_data->>'nome_completo',
            coalesce(new.raw_user_meta_data->>'apelido', split_part(new.raw_user_meta_data->>'nome_completo', ' ', 1)),
            v_tel);
  end if;
  return new;
end $$;

create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.novo_usuario();

-- 6.2 Membro não pode mudar nome completo, telefone nem vínculo direto
--     (só o coordenador, ou as funções do sistema)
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
  return new;
end $$;

create trigger proteger_membro
  before update on public.membros
  for each row execute function public.proteger_membro();

-- 6.3 Se o coordenador mudar o telefone, o login (que usa o telefone) acompanha
create or replace function public.sincronizar_login() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if new.user_id is not null and new.telefone is distinct from old.telefone then
    update auth.users
       set email = new.telefone || '@acolhida.app',
           raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('telefone', new.telefone)
     where id = new.user_id;
  end if;
  return new;
end $$;

create trigger sincronizar_login
  after update of telefone on public.membros
  for each row execute function public.sincronizar_login();

-- 6.4 Ao excluir um membro: apaga a conta dele e desfaz grupo que ficou com 1 pessoa
create or replace function public.ao_excluir_membro() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  perform set_config('acolhida.interno', '1', true);
  if old.user_id is not null then
    delete from auth.users where id = old.user_id;
  end if;
  if old.grupo_id is not null
     and (select count(*) from membros where grupo_id = old.grupo_id) < 2 then
    delete from grupos where id = old.grupo_id;
  end if;
  return old;
end $$;

create trigger ao_excluir_membro
  after delete on public.membros
  for each row execute function public.ao_excluir_membro();

-- 6.5 Guardar só 2 meses: ao criar a escala de FEVEREIRO, a de DEZEMBRO some
create or replace function public.limpar_escalas_antigas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from escalas
   where (ano * 12 + mes) < (new.ano * 12 + new.mes) - 1;
  return new;
end $$;

create trigger limpar_escalas_antigas
  after insert on public.escalas
  for each row execute function public.limpar_escalas_antigas();

-- =====================================================================
-- 7. FUNÇÕES QUE O APP CHAMA (RPC)
-- =====================================================================

-- 7.1 Vincular "servem juntos" (casal ou família) com alguém que já tem conta
create or replace function public.vincular(p_outro uuid, p_tipo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  eu    membros;
  outro membros;
  g     uuid;
begin
  select * into eu from membros where user_id = auth.uid();
  select * into outro from membros where id = p_outro;
  if eu.id is null or outro.id is null then raise exception 'Membro não encontrado.'; end if;
  if eu.id = outro.id then raise exception 'Você não pode se vincular a si mesmo.'; end if;
  if p_tipo not in ('casal','familia') then raise exception 'Tipo inválido.'; end if;
  if outro.grupo_id is not null then raise exception 'Essa pessoa já está vinculada a alguém.'; end if;

  perform set_config('acolhida.interno', '1', true);

  if p_tipo = 'casal' then
    if eu.grupo_id is not null then raise exception 'Você já está vinculado. Desfaça o vínculo antes.'; end if;
    insert into grupos (tipo) values ('casal') returning id into g;
    update membros set grupo_id = g, vinculo = 'casal' where id in (eu.id, outro.id);
  else
    g := eu.grupo_id;
    if g is null then
      insert into grupos (tipo) values ('familia') returning id into g;
      update membros set grupo_id = g, vinculo = 'familia' where id = eu.id;
    end if;
    update membros set grupo_id = g, vinculo = 'familia' where id = outro.id;
  end if;

  insert into historico (coordenador, acao, detalhes)
  values ('Sistema', 'Vínculo criado', eu.apelido || ' + ' || outro.apelido || ' (' || p_tipo || ')');
  return g;
end $$;

-- 7.2 Desfazer o próprio vínculo
create or replace function public.desvincular() returns void
language plpgsql security definer set search_path = public as $$
declare eu membros;
begin
  select * into eu from membros where user_id = auth.uid();
  if eu.grupo_id is null then return; end if;
  perform set_config('acolhida.interno', '1', true);
  update membros set grupo_id = null where id = eu.id;
  if (select count(*) from membros where grupo_id = eu.grupo_id) < 2 then
    delete from grupos where id = eu.grupo_id;   -- quem sobrou fica solto
  end if;
end $$;

-- 7.3 Marcar / desmarcar "não posso" num dia em que estou escalado
create or replace function public.marcar_nao_posso(p_alocacao uuid, p_valor boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not eh_minha_alocacao(p_alocacao) then raise exception 'Você não está nessa escala.'; end if;
  update alocacoes set nao_pode = p_valor where id = p_alocacao;
end $$;

-- 7.4 Pedir troca (o outro precisa aceitar)
create or replace function public.pedir_troca(p_alocacao uuid, p_destinatario uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  if not eh_minha_alocacao(p_alocacao) then raise exception 'Você não está nessa escala.'; end if;
  if p_destinatario = meu_id() then raise exception 'Escolha outra pessoa.'; end if;
  if exists (select 1 from trocas where alocacao_origem = p_alocacao
               and destinatario_id = p_destinatario and status = 'pendente') then
    raise exception 'Você já mandou um pedido para essa pessoa.';
  end if;
  insert into trocas (alocacao_origem, solicitante_id, destinatario_id)
  values (p_alocacao, meu_id(), p_destinatario) returning id into t;
  return t;
end $$;

-- 7.5 Aceitar troca. p_destino = a data MINHA que o outro vai assumir
--     (null = só substituição, se eu não tiver data no mês)
create or replace function public.aceitar_troca(p_troca uuid, p_destino uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  t    trocas;
  dest membros;
  orig alocacoes;
  d    alocacoes;
  nome_a text; nome_b text;
begin
  select * into t from trocas where id = p_troca for update;
  if t.id is null or t.status <> 'pendente' then raise exception 'Essa troca não está mais disponível.'; end if;

  select * into dest from membros where id = t.destinatario_id;
  if not (dest.id = meu_id() or (dest.grupo_id is not null and dest.grupo_id = meu_grupo())) then
    raise exception 'Essa solicitação não é para você.';
  end if;

  select * into orig from alocacoes where id = t.alocacao_origem for update;

  if p_destino is null then
    -- Substituição: eu (ou meu grupo) assumo a vaga
    update alocacoes
       set membro_id = case when dest.grupo_id is null then dest.id end,
           grupo_id  = dest.grupo_id,
           nao_pode  = false
     where id = orig.id;
  else
    select * into d from alocacoes where id = p_destino for update;
    if not (d.membro_id = dest.id or (d.grupo_id is not null and d.grupo_id = dest.grupo_id)) then
      raise exception 'Essa data não é sua.';
    end if;
    if d.tipo_vaga <> orig.tipo_vaga then
      raise exception 'A troca precisa ser entre o mesmo tipo (jovem com jovem, casal com casal).';
    end if;
    -- Troca de verdade: cada um pega a data do outro
    update alocacoes set membro_id = d.membro_id,    grupo_id = d.grupo_id,    nao_pode = false where id = orig.id;
    update alocacoes set membro_id = orig.membro_id, grupo_id = orig.grupo_id, nao_pode = false where id = d.id;
  end if;

  update trocas set status = 'aceita', alocacao_destino = p_destino, respondida_em = now() where id = t.id;
  update trocas set status = 'cancelada', respondida_em = now()
   where alocacao_origem = orig.id and status = 'pendente' and id <> t.id;

  select apelido into nome_a from membros where id = t.solicitante_id;
  nome_b := dest.apelido;
  insert into historico (coordenador, acao, detalhes)
  values ('Sistema', 'Troca aceita', nome_a || ' ⇄ ' || nome_b);
end $$;

-- 7.6 Recusar (destinatário) ou cancelar (solicitante)
create or replace function public.responder_troca(p_troca uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare t trocas;
begin
  select * into t from trocas where id = p_troca for update;
  if t.id is null or t.status <> 'pendente' then raise exception 'Essa troca não está mais disponível.'; end if;
  if p_status = 'recusada' and not exists (
       select 1 from membros m where m.id = t.destinatario_id
         and (m.id = meu_id() or (m.grupo_id is not null and m.grupo_id = meu_grupo()))) then
    raise exception 'Só quem recebeu pode recusar.';
  elsif p_status = 'cancelada' and t.solicitante_id <> meu_id() then
    raise exception 'Só quem pediu pode cancelar.';
  elsif p_status not in ('recusada','cancelada') then
    raise exception 'Status inválido.';
  end if;
  update trocas set status = p_status, respondida_em = now() where id = t.id;
end $$;

-- 7.7 Marcar presença (só libera depois do término, ou se o coordenador liberar)
create or replace function public.marcar_presenca(p_alocacao uuid, p_fui boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  c   celebracoes;
  fim timestamp;
  dur int;
begin
  if not eh_minha_alocacao(p_alocacao) then raise exception 'Você não está nessa escala.'; end if;
  select c2.* into c from celebracoes c2 join alocacoes a on a.celebracao_id = c2.id where a.id = p_alocacao;
  select duracao_padrao_min into dur from config where id = 1;
  fim := c.data + c.hora_inicio + make_interval(mins => dur);
  if c.hora_fim is not null then
    fim := c.data + c.hora_fim;
    if c.hora_fim < c.hora_inicio then fim := fim + interval '1 day'; end if;  -- passou da meia-noite
  end if;
  if not c.presenca_liberada and agora_local() < fim then
    raise exception 'A presença libera depois que a celebração terminar.';
  end if;
  update alocacoes set presenca = p_fui, presenca_marcada_em = now() where id = p_alocacao;
end $$;

-- 7.8 Lista pública de membros (telefone só com os 4 últimos números)
create view public.membros_publico as
  select m.id, m.apelido, m.nome_completo, right(m.telefone, 4) as tel_final,
         m.foto_url, m.vinculo, m.grupo_id, m.ativo,
         case when m.grupo_id is not null then g.tipo
              when exists (select 1 from dependentes d where d.responsavel_id = m.id) then 'familia'
              else 'jovem' end as categoria
    from membros m
    left join grupos g on g.id = m.grupo_id;

-- =====================================================================
-- 8. SEGURANÇA (RLS): ninguém vê nada sem login
-- =====================================================================
alter table public.config              enable row level security;
alter table public.coordenadores       enable row level security;
alter table public.coordenadores_nomes enable row level security;
alter table public.grupos              enable row level security;
alter table public.membros             enable row level security;
alter table public.dependentes         enable row level security;
alter table public.membro_pastorais    enable row level security;
alter table public.igrejas             enable row level security;
alter table public.horarios            enable row level security;
alter table public.horario_excecoes    enable row level security;
alter table public.eventos             enable row level security;
alter table public.disponibilidade     enable row level security;
alter table public.escalas             enable row level security;
alter table public.celebracoes         enable row level security;
alter table public.alocacoes           enable row level security;
alter table public.trocas              enable row level security;
alter table public.historico           enable row level security;

-- Config: nome/logo aparecem na tela de login; só coordenador altera
create policy config_ler    on public.config for select to anon, authenticated using (true);
create policy config_editar on public.config for update to authenticated using (is_coord()) with check (is_coord());

-- Coordenadores: só eles veem a lista de nomes
create policy coord_nomes on public.coordenadores_nomes for all to authenticated
  using (is_coord()) with check (is_coord());

-- Grupos: todos logados veem (para montar a escala); coordenador mexe
create policy grupos_ler  on public.grupos for select to authenticated using (true);
create policy grupos_coord on public.grupos for all   to authenticated using (is_coord()) with check (is_coord());

-- Membros: cada um vê/edita o seu; coordenador tudo
create policy membros_ler     on public.membros for select to authenticated using (user_id = auth.uid() or is_coord());
create policy membros_editar  on public.membros for update to authenticated using (user_id = auth.uid() or is_coord()) with check (user_id = auth.uid() or is_coord());
create policy membros_inserir on public.membros for insert to authenticated with check (is_coord());
create policy membros_excluir on public.membros for delete to authenticated using (is_coord());

-- Filhos: todos veem o nome (aparece na escala); responsável e coordenador editam
create policy dep_ler on public.dependentes for select to authenticated using (true);
create policy dep_escrever on public.dependentes for all to authenticated
  using (is_coord() or responsavel_id = meu_id()
         or responsavel_id in (select id from membros where grupo_id is not null and grupo_id = meu_grupo()))
  with check (is_coord() or responsavel_id = meu_id()
         or responsavel_id in (select id from membros where grupo_id is not null and grupo_id = meu_grupo()));

-- Pastorais e disponibilidade: o próprio membro e o coordenador
create policy past_todos on public.membro_pastorais for all to authenticated
  using (membro_id = meu_id() or is_coord()) with check (membro_id = meu_id() or is_coord());
create policy disp_todos on public.disponibilidade for all to authenticated
  using (membro_id = meu_id() or is_coord()) with check (membro_id = meu_id() or is_coord());

-- Igrejas, horários, exceções e eventos: todos logados veem; coordenador mexe
create policy igr_ler  on public.igrejas for select to authenticated using (true);
create policy igr_coord on public.igrejas for all to authenticated using (is_coord()) with check (is_coord());
create policy hor_ler  on public.horarios for select to authenticated using (true);
create policy hor_coord on public.horarios for all to authenticated using (is_coord()) with check (is_coord());
create policy exc_ler  on public.horario_excecoes for select to authenticated using (true);
create policy exc_coord on public.horario_excecoes for all to authenticated using (is_coord()) with check (is_coord());
create policy evt_ler  on public.eventos for select to authenticated using (true);
create policy evt_coord on public.eventos for all to authenticated using (is_coord()) with check (is_coord());

-- Escalas: membro vê só as PUBLICADAS do mês atual em diante;
--          mês anterior e rascunhos só o coordenador
create policy esc_ler on public.escalas for select to authenticated
  using (is_coord() or (status = 'publicada' and (ano * 12 + mes) >= mes_idx_atual()));
create policy esc_coord on public.escalas for all to authenticated using (is_coord()) with check (is_coord());

create policy cel_ler on public.celebracoes for select to authenticated
  using (escala_id in (select id from escalas));
create policy cel_coord on public.celebracoes for all to authenticated using (is_coord()) with check (is_coord());

create policy alo_ler on public.alocacoes for select to authenticated
  using (celebracao_id in (select id from celebracoes));
create policy alo_coord on public.alocacoes for all to authenticated using (is_coord()) with check (is_coord());

-- Trocas: quem pediu, quem recebeu (ou o par dele) e o coordenador
create policy trocas_ler on public.trocas for select to authenticated
  using (is_coord() or solicitante_id = meu_id()
         or destinatario_id = meu_id()
         or destinatario_id in (select id from membros where grupo_id is not null and grupo_id = meu_grupo())
         or solicitante_id  in (select id from membros where grupo_id is not null and grupo_id = meu_grupo()));
create policy trocas_coord on public.trocas for all to authenticated using (is_coord()) with check (is_coord());

-- Histórico: só coordenador
create policy hist_coord on public.historico for all to authenticated using (is_coord()) with check (is_coord());

-- A lista pública de membros: só para quem está logado
revoke all on public.membros_publico from anon, public;
grant select on public.membros_publico to authenticated;

-- =====================================================================
-- 9. FOTOS E LOGO (Storage)
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', true)
on conflict (id) do nothing;

create policy fotos_ler on storage.objects for select to authenticated
  using (bucket_id = 'fotos');
-- Cada membro mexe só na pasta dele (fotos/<id-da-conta>/...); coordenador em tudo
create policy fotos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_coord()));
create policy fotos_atualizar on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_coord()));
create policy fotos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_coord()));

-- =====================================================================
-- 10. LIMPEZA AUTOMÁTICA DO HISTÓRICO (todo dia às 3h, apaga > 7 dias)
-- =====================================================================
select cron.schedule(
  'limpar-historico-7-dias',
  '0 6 * * *',   -- 06:00 UTC = 03:00 em Pernambuco
  $$ delete from public.historico where criado_em < now() - interval '7 days' $$
);

-- =====================================================================
-- 11. PERMISSÕES DE ACESSO (projetos novos do Supabase exigem)
grant usage on schema public to anon, authenticated;

-- Usuários logados: acesso às tabelas (as regras RLS filtram o que cada um vê)
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- Visitantes (antes do login): só o nome/logo do sistema
grant select on public.config to anon;
revoke all on public.membros_publico from anon;

-- Tabelas criadas no futuro já nascem liberadas do mesmo jeito
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;


-- =====================================================================
-- PRONTO! Agora siga o passo "Criar o login do coordenador" do guia.
-- =====================================================================
