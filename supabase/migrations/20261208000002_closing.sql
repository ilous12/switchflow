-- Last closed KST day per mission, so the closing job can resume after gaps.
create function public.last_closed_days(p_mission_ids uuid[])
returns table (mission_id uuid, last_day date)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.mission_id, max(r.kst_date)
    from public.day_results r
   where r.mission_id = any (p_mission_ids)
   group by r.mission_id;
$$;

revoke all on function public.last_closed_days from public, anon, authenticated;
grant execute on function public.last_closed_days to service_role;

create index day_results_user_idx on public.day_results (user_id, kst_date);
