-- 018: portal accounts (pendidik, orang_tua) read only through the portal RPCs.
-- Reference tables were readable by every signed-in user, so a parent could
-- read every teacher's phone, rate and contract. Limit them to staff, and
-- keep one SELECT policy per table.

drop policy if exists teachers_r on public.teachers;
drop policy if exists teachers_r_all on public.teachers;
create policy teachers_r on public.teachers for select to authenticated
  using ((select public.is_staff()));

drop policy if exists academic_terms_r on public.academic_terms;
drop policy if exists academic_terms_r_all on public.academic_terms;
create policy academic_terms_r on public.academic_terms for select to authenticated
  using ((select public.is_staff()));

drop policy if exists fee_plans_r on public.fee_plans;
drop policy if exists fee_plans_r_all on public.fee_plans;
create policy fee_plans_r on public.fee_plans for select to authenticated
  using ((select public.is_staff()));

drop policy if exists locations_r on public.locations;
drop policy if exists locations_r_all on public.locations;
create policy locations_r on public.locations for select to authenticated
  using ((select public.is_staff()));

-- saved_views: one SELECT policy (own or shared); writes only on own rows.
drop policy if exists sv_w on public.saved_views;
create policy sv_i on public.saved_views for insert to authenticated
  with check (owner = (select auth.uid()));
create policy sv_u on public.saved_views for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy sv_d on public.saved_views for delete to authenticated
  using (owner = (select auth.uid()));

-- Old portal RPCs, replaced by portal_home / schedule_feed (016).
revoke execute on function public.teacher_sessions(timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.parent_overview() from public, anon, authenticated;

create index if not exists profiles_teacher_id_idx on public.profiles (teacher_id);
