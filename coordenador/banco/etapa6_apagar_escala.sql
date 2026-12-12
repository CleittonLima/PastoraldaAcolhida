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

-- Limpeza única: tira do histórico o que veio da escala de teste apagada
-- (dezembro/2026 ainda não passou pela limpeza automática, então tudo daqui é de teste)
delete from public.servicos_arquivo where data >= '2026-12-01';
