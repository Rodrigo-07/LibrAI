begin;
-- Apenas a função de cota pode ler e atualizar estes contadores.
create policy no_client_usage on librai.ai_usage as restrictive to anon,authenticated using (false) with check(false);
-- A função do gatilho de DDL não precisa ser exposta pela API de dados.
do $$
begin
 if exists(select from pg_proc where oid=to_regprocedure('public.rls_auto_enable()') and prorettype='event_trigger'::regtype)
 then revoke execute on function public.rls_auto_enable() from public,anon,authenticated; end if;
end $$;
commit;
