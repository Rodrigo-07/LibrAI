-- Execute a partir da pasta gerada por pack-phrases.py.
begin;
\copy librai.phrases(id,text,seconds,timing,video,fps,head,frames,start_byte,block) from 'index.csv' with (format csv)
do $$
begin
 if exists (select from librai.phrases p where not exists
    (select from storage.objects where bucket_id='librai-frases' and name=p.block))
 then raise exception 'Há blocos ausentes no Storage'; end if;
end $$;
analyze librai.phrases;
set local role anon;
select public.librai_phrases(),public.librai_phrases('Olá, tudo bem?',null,1);
commit;
