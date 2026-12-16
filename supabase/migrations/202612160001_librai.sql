begin;
create schema librai;
revoke all on schema librai from public,anon,authenticated;
grant usage on schema librai to authenticated;
alter default privileges in schema librai revoke execute on functions from public;

create table librai.profiles (
  owner uuid primary key references auth.users on delete cascade default auth.uid(),
  id bigint generated always as identity unique,
  name text not null check(length(trim(name)) between 1 and 90),
  school_name text check(length(trim(school_name)) between 1 and 120),
  code text unique,
  school_id bigint references librai.profiles(id) on delete set null,
  linked_at timestamptz,
  check((school_name is null) = (code is null)),
  check(school_id is null or school_name is null)
);
create index linked_school on librai.profiles(school_id);
create table librai.children (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references librai.profiles(owner) on delete cascade,
  name text not null check(length(trim(name)) between 1 and 40),
  birth_year int check(birth_year between 2005 and extract(year from current_date)),
  avatar text not null check(length(avatar)<=16),
  state jsonb check(jsonb_typeof(state)='object' and octet_length(state::text)<=524288),
  updated_at timestamptz,
  unique(owner,id)
);
create table librai.attempts (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references librai.profiles(owner) on delete cascade,
  child_id bigint,
  foreign key(owner,child_id) references librai.children(owner,id) on delete cascade,
  sign_id text not null check(length(sign_id) between 1 and 80),
  mode text not null check(mode in ('practice','challenge','learn')),
  passed boolean not null,
  score numeric check(score between 0 and 100),
  source text not null check(source in ('camera','adult')),
  issues text[] not null check(cardinality(issues)<=20 and octet_length(issues::text)<=1800),
  at timestamptz not null default now()
);
create index attempt_history on librai.attempts(owner,child_id,at desc);
alter table librai.profiles enable row level security;
alter table librai.children enable row level security;
alter table librai.attempts enable row level security;
create policy own_profile on librai.profiles for select to authenticated using (owner=(select auth.uid()));
create policy own_children on librai.children to authenticated using(owner=(select auth.uid()))
 with check(owner=(select auth.uid()) and exists(select from librai.profiles where owner=(select auth.uid()) and school_name is null));
create policy own_attempts on librai.attempts to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
grant select on librai.profiles,librai.children,librai.attempts to authenticated;
grant insert(name,birth_year,avatar),update(state,updated_at),delete on librai.children to authenticated;
grant insert(child_id,sign_id,mode,passed,score,source,issues) on librai.attempts to authenticated;

-- O tipo de conta é escolhido uma vez. O código pertence à escola que o gerou.
create function librai.account(op text, data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  uid uuid := auth.uid();
  p librai.profiles;
  s librai.profiles;
  email text;
begin
  select u.email into strict email from auth.users u where u.id=uid and u.email_confirmed_at is not null;
  if op='start' then
    insert into librai.profiles(owner,name,school_name,code)
    values(uid,trim(data->>'name'),case when data->>'role'='school' then trim(data->>'school_name') end,
      case when data->>'role'='school' then upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)) end)
    on conflict(owner) do nothing;
  end if;
  select * into strict p from librai.profiles where owner=uid;
  if op in ('link','unlink') then
    if p.code is not null then raise exception 'family_required'; end if;
    if op='link' then
      select * into s from librai.profiles where code=upper(trim(data->>'code'));
      if not found then raise exception 'invalid_code'; end if;
    end if;
    update librai.profiles set school_id=s.id, linked_at=case when s.id is not null then now() end
     where owner=uid returning * into p;
  end if;
  select * into s from librai.profiles where id=coalesce(p.school_id,p.id) and code is not null;
  return jsonb_build_object(
    'user',jsonb_build_object('id',p.id,'name',p.name,'email',email,'role',case when p.code is null then 'family' else 'school' end),
    'school',case when s.id is not null then jsonb_build_object('id',s.id,'name',s.school_name,'code',p.code) end,
    'children',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'avatar',avatar,'birth_year',birth_year) order by id)
      from librai.children where owner=uid),'[]'));
end $$;

-- Resumo interno. Só a própria família ou a escola vinculada podem consultá-lo.
create function librai.summary(who uuid, child bigint) returns jsonb
language sql stable security definer set search_path='' as $$
with history as (
 select sign_id,mode,passed,score,source,issues,at from librai.attempts
 where owner=who and child_id is not distinct from child
), problems as (select sign_id,unnest(issues) code from history),
signs as (
 select sign_id,count(*) attempts,count(*) filter(where passed) passed,max(at) last_at,max(score) best_score,
 coalesce((select jsonb_object_agg(code,n) from (select code,count(*) n from problems b where b.sign_id=h.sign_id group by code) q),'{}') issues
 from history h group by sign_id
), days as (
 select (at at time zone 'America/Sao_Paulo')::date date,count(*) attempts,count(*) filter(where passed) passed
 from history group by 1
)
select jsonb_build_object(
 'attempts',count(*),'passed',count(*) filter(where passed),'last_at',max(at),'days_active',(select count(*) from days),
 'signs',coalesce((select jsonb_agg(s order by attempts desc,sign_id) from signs s),'[]'),
 'issues',coalesce((select jsonb_agg(i order by count desc,code) from (select code,count(*) count from problems group by code) i),'[]'),
 'recent',coalesce((select jsonb_agg(r order by at desc) from (select * from history order by at desc limit 20) r),'[]'),
 'by_day',coalesce((select jsonb_agg(d order by date) from (select * from days order by date desc limit 14) d),'[]'),
 'learned',coalesce((select jsonb_agg(key) from librai.children c cross join lateral
 jsonb_each(case when jsonb_typeof(c.state->'signs')='object' then c.state->'signs' else '{}' end)
 where c.owner=who and c.id=child and value->>'fazer' in ('camera','adulto')),'[]')
) from history
$$;

create function librai.report(child bigint,overview boolean) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); p librai.profiles;
begin
 select * into strict p from librai.profiles where owner=uid;
 if overview then
  if p.code is null then raise exception 'school_required'; end if;
  return jsonb_build_object('school',jsonb_build_object('id',p.id,'name',p.school_name,'code',p.code),
   'families',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'name',f.name,'linked_at',f.linked_at,
   'children',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'avatar',c.avatar,
   'birth_year',null,'summary',librai.summary(f.owner,c.id)) order by c.id)
   from librai.children c where c.owner=f.owner),'[]')) order by f.id)
   from librai.profiles f where f.school_id=p.id),'[]'));
 end if;
 if child is not null and not exists(select from librai.children where owner=uid and id=child)
 then raise exception 'child_not_found'; end if;
 return librai.summary(uid,child);
end $$;

create function public.librai(op text, data jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path='' as $$
declare child bigint:=(data->>'child_id')::bigint; result jsonb;
begin
 if op in ('start','me','link','unlink') then return librai.account(op,data);
 elsif op in ('summary','overview') then return librai.report(child,op='overview');
 elsif op='add' then
  insert into librai.children(name,birth_year,avatar) values(trim(data->>'name'),(data->>'birth_year')::int,data->>'avatar')
   returning jsonb_build_object('id',id,'name',name,'birth_year',birth_year,'avatar',avatar) into result;
 elsif op='remove' then
  delete from librai.children where id=child returning '{"ok":true}'::jsonb into result;
 elsif op='get' then
  select jsonb_build_object('state',state,'updated_at',updated_at) into result from librai.children where id=child;
 elsif op='save' then
  update librai.children set state=data->'state',updated_at=now() where id=child
   returning jsonb_build_object('updated_at',updated_at) into result;
 elsif op='attempt' then
  insert into librai.attempts(child_id,sign_id,mode,passed,score,source,issues)
   values(child,data->>'sign_id',data->>'mode',(data->>'passed')::boolean,(data->>'score')::numeric,
    data->>'source',array(select jsonb_array_elements_text(data->'issues')))
   returning jsonb_build_object('id',id) into result;
 end if;
 if result is null then raise exception 'not_found'; end if;
 return result;
end $$;
revoke execute on all functions in schema librai from public,anon,authenticated;
grant execute on function librai.account,librai.report to authenticated;
revoke all on function public.librai from public,anon,authenticated;
grant execute on function public.librai to authenticated;
notify pgrst,'reload schema';
commit;
