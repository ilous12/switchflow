begin;
select plan(4);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000c1', 'c@example.com');

select lives_ok(
  $$select public.create_mission('00000000-0000-0000-0000-0000000000c1', 'water', 'count', 'manual', '잔',
      '2026-12-07', 'daily', '{}', 8, '[]'::jsonb)$$,
  'creates a mission with its first version');

select is(
  (select count(*)::int from public.mission_versions v join public.missions m on m.id = v.mission_id
   where m.user_id = '00000000-0000-0000-0000-0000000000c1' and v.effective_from = '2026-12-07'),
  1, 'first version is effective from the creation day');

select throws_ok(
  $$select public.create_mission('00000000-0000-0000-0000-0000000000c1', 'bad', 'binary', 'manual', null,
      '2026-12-07', 'weekly', '{}', 1, '[]'::jsonb)$$,
  '23514', null, 'invalid version rolls back the mission too');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select throws_ok(
  $$select public.create_mission('00000000-0000-0000-0000-0000000000c1', 'x', 'binary', 'manual', null,
      '2026-12-01', 'daily', '{}', 1, '[]'::jsonb)$$,
  '42501', null, 'clients cannot call create_mission');
reset role;

select * from finish();
rollback;
