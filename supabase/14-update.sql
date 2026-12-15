-- Update 6 (part 5): Settings page, ID number, first/last name, group name and study concept.
-- Run once in Supabase > SQL Editor > New query.

alter table public.profiles add column if not exists first_name text;
alter table public.profiles add column if not exists last_name text;
alter table public.profiles add column if not exists id_number text;        -- Student ID / staff ID number
alter table public.profiles add column if not exists group_name text;
alter table public.profiles add column if not exists study_concept text;

-- Fill first/last name for accounts that already exist (last word = last name).
update public.profiles
   set last_name  = case when position(' ' in trim(name)) > 0 then regexp_replace(trim(name), '^.*\s', '') else trim(name) end,
       first_name = case when position(' ' in trim(name)) > 0 then regexp_replace(trim(name), '\s+\S+$', '') else '' end
 where first_name is null and last_name is null and name is not null;

-- One ID number can belong to one person only.
create unique index if not exists profiles_id_number_uq on public.profiles (lower(id_number)) where id_number is not null;

-- A person saves their own ID number.
create or replace function public.set_my_id_number(p_id text)
returns void language plpgsql security definer set search_path = public as $$
declare v text := left(regexp_replace(trim(coalesce(p_id,'')), '\s+', ' ', 'g'), 25);
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and status in ('approved','active')) then
    raise exception 'Not allowed.';
  end if;
  if v <> '' and v !~ '^[A-Za-z0-9][A-Za-z0-9 ./-]{0,24}$' then
    raise exception 'Use letters, numbers, dashes or slashes only.';
  end if;
  if v <> '' and exists (select 1 from public.profiles where lower(id_number) = lower(v) and id <> auth.uid()) then
    raise exception 'That ID number is already used by another account.';
  end if;
  update public.profiles set id_number = nullif(v, '') where id = auth.uid();
end $$;
revoke all on function public.set_my_id_number(text) from public, anon;
grant execute on function public.set_my_id_number(text) to authenticated;

-- A student saves their group name and study concept.
create or replace function public.set_my_group_info(p_group_name text, p_study_concept text)
returns void language plpgsql security definer set search_path = public as $$
declare g text := left(regexp_replace(trim(coalesce(p_group_name,'')), '\s+', ' ', 'g'), 60);
        c text := left(regexp_replace(trim(coalesce(p_study_concept,'')), '\s+', ' ', 'g'), 300);
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'user' and status = 'approved') then
    raise exception 'Not allowed.';
  end if;
  if (g <> '' and public.text_problem(g) is not null) or (c <> '' and public.text_problem(c) is not null) then
    raise exception 'That wording is not allowed.';
  end if;
  update public.profiles set group_name = nullif(g, ''), study_concept = nullif(c, '') where id = auth.uid();
end $$;
revoke all on function public.set_my_group_info(text, text) from public, anon;
grant execute on function public.set_my_group_info(text, text) to authenticated;
