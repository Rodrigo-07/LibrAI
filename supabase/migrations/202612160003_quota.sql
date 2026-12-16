begin;
create table librai.ai_usage (
 owner uuid primary key references auth.users on delete cascade,
 minute timestamptz not null, hits integer not null, daily integer not null
);
alter table librai.ai_usage enable row level security;
revoke all on librai.ai_usage from public,anon,authenticated;
create function librai.reserve_ai() returns boolean language plpgsql security definer set search_path='' as $$
declare period timestamptz:=date_trunc('minute',now());
begin
 if auth.uid() is null or not exists(select from librai.profiles where owner=auth.uid()) then return false; end if;
 insert into librai.ai_usage as a(owner,minute,hits,daily) values(auth.uid(),period,1,1)
 on conflict(owner) do update set
  minute=period, hits=case when a.minute=period then a.hits+1 else 1 end,
  daily=case when a.minute::date=period::date then a.daily+1 else 1 end
 where (a.minute<period or a.hits<8) and (a.minute::date<period::date or a.daily<80);
 return found;
end $$;
create function public.librai_reserve_ai() returns boolean language sql security invoker set search_path=''
 as $$select librai.reserve_ai()$$;
revoke all on function librai.reserve_ai,public.librai_reserve_ai from public,anon;
grant execute on function librai.reserve_ai,public.librai_reserve_ai to authenticated;
notify pgrst,'reload schema';
commit;
