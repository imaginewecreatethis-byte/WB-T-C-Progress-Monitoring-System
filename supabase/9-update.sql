-- Update 5.1c: "Update announcement" - the Admin can warn everyone and log them out after a countdown.
create table if not exists public.system_notice (
  id int primary key default 1 check (id = 1),
  message text not null default '',
  logout_at timestamptz,
  created_at timestamptz not null default now()
);
insert into public.system_notice (id) values (1) on conflict (id) do nothing;
alter table public.system_notice enable row level security;
revoke all on public.system_notice from anon, authenticated;

create or replace function public.get_system_notice()
returns table (message text, logout_at timestamptz, created_at timestamptz, server_now timestamptz)
language sql security definer set search_path = public as $$
  select n.message, n.logout_at, n.created_at, now() from public.system_notice n where n.id = 1
$$;
revoke all on function public.get_system_notice() from public, anon;
grant execute on function public.get_system_notice() to authenticated;

create or replace function public.announce_update(p_seconds int, p_message text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'superadmin' and status = 'active') then
    raise exception 'Not allowed.';
  end if;
  if p_seconds < 10 or p_seconds > 900 then raise exception 'Choose a time between 10 seconds and 15 minutes.'; end if;
  update public.system_notice
     set message = left(coalesce(p_message, ''), 200), logout_at = now() + make_interval(secs => p_seconds), created_at = now()
   where id = 1;
end $$;
revoke all on function public.announce_update(int, text) from public, anon;
grant execute on function public.announce_update(int, text) to authenticated;

create or replace function public.cancel_update_announcement()
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'superadmin' and status = 'active') then
    raise exception 'Not allowed.';
  end if;
  update public.system_notice set logout_at = null, message = '' where id = 1;
end $$;
revoke all on function public.cancel_update_announcement() from public, anon;
grant execute on function public.cancel_update_announcement() to authenticated;

select 'update 9 installed' as result;
