-- Create a mission and its first settings version atomically. Server (service role) only.
create function public.create_mission(
  p_user_id uuid,
  p_title text,
  p_kind public.mission_kind,
  p_source text,
  p_unit text,
  p_created_on date,
  p_cadence public.cadence,
  p_weekdays smallint[],
  p_target integer,
  p_slots jsonb
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.missions (user_id, title, kind, source, unit, created_on)
  values (p_user_id, p_title, p_kind, p_source, p_unit, p_created_on)
  returning id into v_id;

  insert into public.mission_versions (mission_id, effective_from, cadence, weekdays, target, slots)
  values (v_id, p_created_on, p_cadence, p_weekdays, p_target, p_slots);

  return v_id;
end;
$$;

revoke all on function public.create_mission from public, anon, authenticated;
grant execute on function public.create_mission to service_role;
