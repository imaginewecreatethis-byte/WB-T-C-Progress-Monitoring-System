-- Update 5.1b: lets a Teacher or Admin approve (100) or not approve (0) an uploaded file.
create or replace function public.set_file_score(p_id uuid, p_score int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','superadmin') and status = 'active') then
    raise exception 'Not allowed.';
  end if;
  if p_score not in (0, 100) then raise exception 'Choose Approve or Not approve.'; end if;
  update public.submissions set progress = p_score where id = p_id;
  if not found then raise exception 'File not found.'; end if;
end $$;
revoke all on function public.set_file_score(uuid, int) from public, anon;
grant execute on function public.set_file_score(uuid, int) to authenticated;

select 'update 8 installed' as result;
