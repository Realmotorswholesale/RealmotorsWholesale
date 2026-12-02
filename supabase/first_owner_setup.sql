-- REAL MOTORS first-owner verification / fallback promotion
-- The connected Supabase project already has an Auth trigger that automatically
-- creates the profile and assigns role='owner' for realmotorsms@gmail.com.
-- After creating that Auth user under Authentication > Users, run this file.

update public.profiles
set display_name = 'REAL MOTORS Owner', role = 'owner'
where id = (
  select id from auth.users
  where lower(email) = lower('realmotorsms@gmail.com')
);

-- This query should return exactly one row with role='owner'.
select p.id, u.email, p.display_name, p.role
from public.profiles p
join auth.users u on u.id = p.id
where lower(u.email) = lower('realmotorsms@gmail.com');

-- To provision a staff account later:
-- 1) Create/invite that person under Authentication > Users.
-- 2) Replace the email and display name below and run this update:
-- update public.profiles set display_name='Staff Name', role='staff'
-- where id=(select id from auth.users where lower(email)=lower('STAFF_EMAIL_HERE'));
