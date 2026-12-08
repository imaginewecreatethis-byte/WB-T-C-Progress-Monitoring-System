-- Update 6 (part 2): highlight-and-comment on files.
-- Run once in Supabase > SQL Editor > New query.

create table if not exists public.file_comments (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  author_name text not null default '',
  anchor jsonb not null,
  quote text not null default '',
  body text not null check (char_length(body) between 1 and 500),
  status text not null default 'draft' check (status in ('draft','sent','fixed')),
  created_at timestamptz not null default now()
);
create index if not exists file_comments_sub_idx on public.file_comments(submission_id);
alter table public.file_comments enable row level security;

drop policy if exists file_comments_read on public.file_comments;
create policy file_comments_read on public.file_comments for select using (
  public.is_staff()
  or (status <> 'draft' and exists (
        select 1 from public.submissions s where s.id = submission_id and s.user_id = auth.uid()))
);

create or replace function public.add_file_comment(p_submission uuid, p_anchor jsonb, p_quote text, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_name text; v_body text := trim(coalesce(p_body,''));
begin
  if not public.is_staff() then raise exception 'Not allowed.'; end if;
  if char_length(v_body) < 1 or char_length(v_body) > 500 then raise exception 'Write a comment (up to 500 characters).'; end if;
  if public.text_problem(v_body) is not null then raise exception 'That wording is not allowed.'; end if;
  if length(p_anchor::text) > 4000 then raise exception 'That highlight is too large.'; end if;
  if not exists (select 1 from public.submissions where id = p_submission) then raise exception 'File not found.'; end if;
  if (select count(*) from public.file_comments where submission_id = p_submission) >= 80 then
    raise exception 'This file already has 80 comments.';
  end if;
  select name into v_name from public.profiles where id = auth.uid();
  insert into public.file_comments (submission_id, author_id, author_name, anchor, quote, body)
  values (p_submission, auth.uid(), coalesce(v_name,''), p_anchor, left(coalesce(p_quote,''), 300), v_body)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.delete_file_comment(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Not allowed.'; end if;
  delete from public.file_comments
   where id = p_id and (author_id = auth.uid() or public.is_superadmin());
end $$;

create or replace function public.send_file_comments(p_submission uuid)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_staff() then raise exception 'Not allowed.'; end if;
  update public.file_comments set status = 'sent'
   where submission_id = p_submission and status = 'draft' and author_id = auth.uid();
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.fix_file_comment(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.file_comments c set status = 'fixed'
   where c.id = p_id and c.status = 'sent'
     and exists (select 1 from public.submissions s where s.id = c.submission_id and s.user_id = auth.uid());
end $$;

revoke all on function public.add_file_comment(uuid, jsonb, text, text) from public, anon;
revoke all on function public.delete_file_comment(uuid) from public, anon;
revoke all on function public.send_file_comments(uuid) from public, anon;
revoke all on function public.fix_file_comment(uuid) from public, anon;
grant execute on function public.add_file_comment(uuid, jsonb, text, text) to authenticated;
grant execute on function public.delete_file_comment(uuid) to authenticated;
grant execute on function public.send_file_comments(uuid) to authenticated;
grant execute on function public.fix_file_comment(uuid) to authenticated;
