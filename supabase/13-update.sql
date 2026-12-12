-- Update 6 (part 4): a Teacher only sees notifications about students in their own course.
-- Run once in Supabase > SQL Editor > New query.

-- 1. Remember which course each notification belongs to.
alter table public.notifications add column if not exists course text;

create or replace function public.set_notification_course()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.course is null and new.student_id is not null then
    select program into new.course from public.profiles where id = new.student_id;
  end if;
  return new;
end $$;

drop trigger if exists notifications_set_course on public.notifications;
create trigger notifications_set_course
  before insert on public.notifications
  for each row execute function public.set_notification_course();

-- Fill in the course for notifications that already exist.
update public.notifications n
   set course = p.program
  from public.profiles p
 where p.id = n.student_id and n.course is null;

-- 2. The signed-in staff member's own course (Teachers have status 'active').
create or replace function public.my_course()
returns text language sql security definer stable set search_path = public as $$
  select program from public.profiles
  where id = auth.uid() and status in ('active','approved');
$$;

-- 3. Who can read notifications.
--    Admin: everything addressed to Admins.
--    Teacher with a course: only their own course (plus what they did themselves).
--    Teacher without a course yet: everything (until the Admin sets their course).
--    Student: their own notices.
drop policy if exists notifications_read on public.notifications;
create policy notifications_read on public.notifications for select using (
  (actor_id = auth.uid() and public.my_role() in ('admin','superadmin'))
  or (public.my_role() = 'superadmin' and 'superadmin' = any (audience))
  or (public.my_role() = 'admin' and 'admin' = any (audience)
      and (public.my_course() is null or course = public.my_course()))
  or (public.my_role() = 'user' and 'user' = any (audience) and student_id = auth.uid())
);
