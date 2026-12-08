begin;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com');

insert into public.missions (id, user_id, title, kind, created_on) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'water', 'count', '2026-12-07'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'water', 'count', '2026-12-07');

insert into public.checkins (client_id, mission_id, user_id, kst_date, value) values
  (gen_random_uuid(), '10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', '2026-12-07', 1),
  (gen_random_uuid(), '10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', '2026-12-07', 1);

-- Append-only, even for privileged roles.
select throws_ok(
  $$update public.checkins set value = 9$$, 'P0001', null, 'checkins cannot be updated');
select throws_ok(
  $$delete from public.checkins where user_id = '00000000-0000-0000-0000-00000000000a'$$,
  'P0001', null, 'checkins cannot be deleted while the user exists');
select throws_ok(
  $$delete from public.missions where id = '10000000-0000-0000-0000-00000000000a'$$,
  'P0001', null, 'deleting a mission cannot cascade-delete its checkins');
select throws_ok(
  $$insert into public.mission_versions (mission_id, effective_from, cadence, weekdays, target)
    values ('10000000-0000-0000-0000-00000000000a', '2026-12-07', 'weekly', '{0}', 1)$$,
  '23514', null, 'weekdays must be 1-7');

-- Client view: user A sees only own rows and cannot write.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select is((select count(*) from public.missions)::int, 1, 'user sees only own missions');
select is((select count(*) from public.checkins)::int, 1, 'user sees only own checkins');
select throws_ok(
  $$insert into public.checkins (client_id, mission_id, user_id, kst_date, value)
    values (gen_random_uuid(), '10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', '2026-12-01', 1)$$,
  '42501', null, 'clients cannot insert checkins directly');

reset role;

-- Account deletion cascades through the append-only guard.
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select is((select count(*) from public.checkins where user_id = '00000000-0000-0000-0000-00000000000a')::int, 0,
  'account deletion removes the user''s checkins');
select is((select count(*) from public.checkins where user_id = '00000000-0000-0000-0000-00000000000b')::int, 1,
  'other users'' checkins remain');

select * from finish();
rollback;
