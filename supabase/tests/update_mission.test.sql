begin;
select plan(5);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'd1@example.com'),
  ('00000000-0000-0000-0000-0000000000d2', 'd2@example.com');
select public.create_mission('00000000-0000-0000-0000-0000000000d1', 'run', 'binary', 'manual', null,
  '2026-12-07', 'daily', '{}', 1, '[]'::jsonb);

select ok(
  public.update_mission('00000000-0000-0000-0000-0000000000d1',
    (select id from public.missions where title = 'run'), 'run!', null,
    '2026-12-08', 'weekly', '{3}', 1, '[]'::jsonb),
  'owner can edit');
select ok(
  public.update_mission('00000000-0000-0000-0000-0000000000d1',
    (select id from public.missions where title = 'run!'), 'run!', null,
    '2026-12-08', 'weekly', '{5}', 1, '[]'::jsonb),
  'editing again the same day replaces the pending version');
select is(
  (select weekdays from public.mission_versions v join public.missions m on m.id = v.mission_id
    where m.title = 'run!' and v.effective_from = '2026-12-08'),
  '{5}'::smallint[], 'pending version holds the latest edit');
select is(
  (select count(*)::int from public.mission_versions v join public.missions m on m.id = v.mission_id
    where m.title = 'run!'),
  2, 'the version in effect today is untouched');
select ok(
  not public.update_mission('00000000-0000-0000-0000-0000000000d2',
    (select id from public.missions where title = 'run!'), 'hijack', null,
    '2026-12-08', 'daily', '{}', 1, '[]'::jsonb),
  'another user cannot edit');

select * from finish();
rollback;
