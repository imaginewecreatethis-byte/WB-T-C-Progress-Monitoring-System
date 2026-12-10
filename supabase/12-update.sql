-- Update 6 (part 3): accounts are now created by the Admin / Teachers.
-- Run once in Supabase > SQL Editor > New query.

-- Who created a student account (shown on the Student Profile).
alter table public.profiles add column if not exists created_by uuid references public.profiles(id) on delete set null;
alter table public.profiles add column if not exists created_by_name text;

-- IMPORTANT (do in the Supabase dashboard, not SQL):
--   Authentication > Sign In / Providers > turn OFF "Allow new users to sign up".
--   (Accounts are now made by the create-account function, which still works with sign-ups off.)
