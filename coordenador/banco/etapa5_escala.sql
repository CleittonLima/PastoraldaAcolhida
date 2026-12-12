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
