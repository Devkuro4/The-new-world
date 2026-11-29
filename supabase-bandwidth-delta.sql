-- Optional: apply in Supabase SQL Editor, then set PIECK_DELTA_STORAGE=on in Render.
-- Existing pieck_storage schema remains intact; the service role is the only caller.
create or replace function public.pieck_patch_bot_state(expected_hash text, changes jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  raw text;
  doc jsonb;
  item jsonb;
  p text[];
begin
  if jsonb_typeof(changes) <> 'array' or jsonb_array_length(changes)>1000 then
    raise exception 'Invalid delta';
  end if;
  select value into raw from public.pieck_storage where id='bot-state' for update;
  if raw is null or md5(raw) is distinct from expected_hash then
    return jsonb_build_object('conflict',true);
  end if;
  doc := raw::jsonb;
  for item in select * from jsonb_array_elements(changes) loop
    if jsonb_typeof(item->'path') <> 'array' or jsonb_array_length(item->'path') not between 1 and 4 then
      raise exception 'Invalid path';
    end if;
    select array_agg(part order by ord) into p from jsonb_array_elements_text(item->'path') with ordinality as parts(part,ord);
    if item->>'op'='delete' then doc := doc #- p;
    elsif item->>'op'='set' and item ? 'value' then doc := jsonb_set(doc,p,item->'value',true);
    else raise exception 'Invalid operation'; end if;
  end loop;
  raw := doc::text;
  update public.pieck_storage set value=raw where id='bot-state';
  return jsonb_build_object('hash',md5(raw));
end;
$$;
revoke all on function public.pieck_patch_bot_state(text,jsonb) from public, anon, authenticated;
grant execute on function public.pieck_patch_bot_state(text,jsonb) to service_role;
