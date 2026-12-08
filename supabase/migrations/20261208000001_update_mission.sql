-- Edit a mission. Labels (title, unit) change now; judgment settings get a version
-- effective from p_effective_from (the next KST day, decided by the API).
-- Editing again before that day replaces the pending version (it has not been judged).
create function public.update_mission(
  p_user_id uuid,
  p_mission_id uuid,
  p_title text,
  p_unit text,
  p_effective_from date,
  p_cadence public.cadence,
  p_weekdays smallint[],
  p_target integer,
  p_slots jsonb
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.missions
     set title = p_title, unit = p_unit
   where id = p_mission_id and user_id = p_user_id and archived_on is null;
  if not found then
    return false;
  end if;

  insert into public.mission_versions (mission_id, effective_from, cadence, weekdays, target, slots)
  values (p_mission_id, p_effective_from, p_cadence, p_weekdays, p_target, p_slots)
  on conflict (mission_id, effective_from) do update
     set cadence = excluded.cadence,
         weekdays = excluded.weekdays,
         target = excluded.target,
         slots = excluded.slots;
  return true;
end;
$$;

revoke all on function public.update_mission from public, anon, authenticated;
grant execute on function public.update_mission to service_role;
