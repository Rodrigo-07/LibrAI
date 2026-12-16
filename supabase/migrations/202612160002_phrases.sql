begin;
create table librai.phrases (
 id text primary key, text text not null, seconds real not null,timing text not null,video text not null,
 fps real not null,head real not null,frames int not null,start_byte int not null,block text not null,
 terms tsvector generated always as (to_tsvector('portuguese',text)) stored
);
create index phrase_search on librai.phrases using gin(terms);
alter table librai.phrases enable row level security;
create policy public_phrases on librai.phrases for select to anon,authenticated using(true);
grant usage on schema librai to anon;
grant select on librai.phrases to anon,authenticated;
create function public.librai_phrases(q text default null, item text default null, amount int default 12)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare terms_query tsquery;
begin
 if item is not null then
  return (select to_jsonb(p)-'terms' from librai.phrases p where id=item);
 elsif q is null then
  return (select jsonb_build_object('available',count(*)>0,'phrases',count(*),'videos',count(distinct video),
     'hours',round(sum(seconds)::numeric/3600,1)) from librai.phrases);
 end if;
 terms_query:=plainto_tsquery('portuguese',left(q,300));
 if not exists(select from librai.phrases where terms @@ terms_query) then
   select string_agg(quote_literal(word),' | ')::tsquery into terms_query
   from unnest(tsvector_to_array(to_tsvector('portuguese',left(q,300)))) word;
 end if;
 return coalesce((select jsonb_agg(to_jsonb(r)-'score' order by score desc,id) from (select * from (
  select distinct on (text) id,text,seconds,timing,
   ts_rank_cd(terms,terms_query,2)*(case when timing='manual' then 1.4 else 1 end) score
  from librai.phrases where terms @@ terms_query order by text,score desc,id
 ) ranked order by score desc,id limit least(30,greatest(1,amount))) r),'[]');
end $$;
revoke all on function public.librai_phrases from public;
grant execute on function public.librai_phrases to anon,authenticated;
notify pgrst,'reload schema';
commit;
