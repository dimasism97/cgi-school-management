-- 017: portal accounts may only see and edit what is theirs.
-- 1) Users can still edit their own name/title/avatar/password flag, but never their role, active state,
--    username or portal links (teacher_id / student_ids). Admin RPCs run as the owner and are not affected.
create or replace function public.profiles_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and (
       new.role is distinct from old.role or new.is_active is distinct from old.is_active or new.username is distinct from old.username
    or new.teacher_id is distinct from old.teacher_id or new.student_ids is distinct from old.student_ids or new.id is distinct from old.id) then
    raise exception 'Perubahan ini hanya bisa dilakukan Pimpinan';
  end if;
  return new;
end $$;
revoke execute on function public.profiles_guard() from public, anon, authenticated;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles for each row execute function public.profiles_guard();

-- 2) Staff see every profile (people pickers, audit names); teachers and parents only their own.
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff()));

-- 3) Self-update no longer re-reads profiles inside its own check (that recursed with the policy above);
--    the guard trigger now blocks role changes.
drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
