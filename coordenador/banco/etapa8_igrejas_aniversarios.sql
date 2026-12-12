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
