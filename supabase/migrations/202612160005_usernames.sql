begin;
-- Projeto dedicado à LibrAI. Os identificadores de login não podem ser caixas de e-mail reais.
create function librai.before_signup(event jsonb) returns jsonb
language sql immutable security invoker set search_path='' as $$
 select case when (event#>>'{user,email}') ~ '^[a-f0-9]{48}@contas[.]librai[.]invalid$'
 then '{}'::jsonb else '{"error":{"http_code":403,"message":"Use o cadastro com usuário da LibrAI."}}'::jsonb end
$$;
revoke all on function librai.before_signup from public,anon,authenticated;
grant usage on schema librai to supabase_auth_admin;
grant execute on function librai.before_signup to supabase_auth_admin;
do $$
begin
 assert librai.before_signup('{"user":{"email":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa@contas.librai.invalid"}}')='{}'::jsonb;
 assert librai.before_signup('{"user":{"email":"lua1@example.com"}}')?'error';
end $$;
commit;
