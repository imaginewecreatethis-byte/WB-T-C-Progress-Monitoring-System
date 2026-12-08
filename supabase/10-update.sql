-- Update 6: BSENT course + group members on the Student Profile.
-- Run this once in Supabase > SQL Editor > New query.

-- 1) Allow BSENT: drop any old check that limits the program list, then add the new one.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.profiles'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%program%'
  loop
    execute 'alter table public.profiles drop constraint ' || quote_ident(c.conname);
  end loop;
end $$;
alter table public.profiles add constraint profiles_program_check
  check (program is null or program in ('BSIT','BSENT','DIT','BSIE','BSBA'));

-- 2) New accounts: accept BSENT at registration.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_name text := left(regexp_replace(trim(coalesce(new.raw_user_meta_data->>'name','')), '\s+', ' ', 'g'), 60);
  v_prog text := new.raw_user_meta_data->>'program';
begin
  if public.text_problem(split_part(coalesce(new.email,''), '@', 1)) is not null then
    raise exception 'That username is not allowed.';
  end if;
  insert into public.profiles (id, email, name, program)
  values (
    new.id, lower(new.email),
    coalesce(nullif(v_name, ''), split_part(new.email, '@', 1)),
    case when v_prog in ('BSIT','BSENT','DIT','BSIE','BSBA') then v_prog else null end
  );
  return new;
end $$;

-- 3) Group members shown on the Student Profile (up to 8 names).
alter table public.profiles add column if not exists group_members text[] not null default '{}';

create or replace function public.set_group_members(p_names text[])
returns void language plpgsql security definer set search_path = public as $$
declare clean text[] := '{}'; n text;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'user' and status = 'approved') then
    raise exception 'Not allowed.';
  end if;
  foreach n in array coalesce(p_names, '{}') loop
    n := left(regexp_replace(trim(coalesce(n,'')), '\s+', ' ', 'g'), 60);
    if n <> '' then
      if public.text_problem(n) is not null then raise exception 'That wording is not allowed.'; end if;
      clean := clean || n;
    end if;
  end loop;
  if array_length(clean, 1) > 8 then raise exception 'You can add up to 8 names.'; end if;
  update public.profiles set group_members = clean where id = auth.uid();
end $$;
revoke all on function public.set_group_members(text[]) from public, anon;
grant execute on function public.set_group_members(text[]) to authenticated;
