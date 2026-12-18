-- To Do lists (Microsoft To Do style): custom lists, shared with everyone or with chosen staff.
-- todos.list_id null = the default list "Tugas". todos.list_name/shared are kept in sync by triggers
-- (notifications and older code read them).

create table if not exists public.todo_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 60),
  color text not null default 'navy' check (color in ('navy','blue','gold','green','red','purple','teal','gray')),
  emoji text check (emoji is null or length(emoji) <= 8),
  shared boolean not null default false,          -- visible to all staff
  members uuid[] not null default '{}',           -- or only to these people
  sort double precision not null default extract(epoch from now()),
  owner uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz
);
alter table public.todo_lists enable row level security;
create policy todo_lists_r on public.todo_lists for select to authenticated
  using (owner = (select auth.uid()) or shared or (select auth.uid()) = any(members));
create policy todo_lists_i on public.todo_lists for insert to authenticated
  with check (owner = (select auth.uid()) and (select public.my_role()) is not null);
create policy todo_lists_u on public.todo_lists for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy todo_lists_d on public.todo_lists for delete to authenticated using (owner = (select auth.uid()));
create trigger todo_lists_touch before update on public.todo_lists for each row execute function public.tg_touch();
create index if not exists todo_lists_owner_idx on public.todo_lists(owner) where deleted_at is null;

alter table public.todos add column if not exists list_id uuid references public.todo_lists(id) on delete set null;
create index if not exists todos_list_idx on public.todos(list_id) where deleted_at is null;

-- Can the current user see this list? (security definer: used inside todos policies)
create or replace function public.todo_list_visible(p_list uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.todo_lists l
    where l.id = p_list and l.deleted_at is null
      and (l.owner = auth.uid() or l.shared or auth.uid() = any(l.members)));
$$;
revoke all on function public.todo_list_visible(uuid) from public, anon;
grant execute on function public.todo_list_visible(uuid) to authenticated;

-- Todos in a list shared with chosen members are visible/editable to those members too
drop policy if exists todos_r on public.todos;
drop policy if exists todos_u on public.todos;
create policy todos_r on public.todos for select to authenticated using (
  owner = (select auth.uid()) or shared or assigned_to = (select auth.uid())
  or (list_id is not null and public.todo_list_visible(list_id)));
create policy todos_u on public.todos for update to authenticated using (
  owner = (select auth.uid()) or shared or assigned_to = (select auth.uid())
  or (list_id is not null and public.todo_list_visible(list_id)))
  with check (owner = (select auth.uid()) or shared or assigned_to = (select auth.uid())
  or (list_id is not null and public.todo_list_visible(list_id)));

-- A todo takes its list's name and "shared" flag; it can only be put in a list the user can see
create or replace function public.tg_todo_list_sync()
returns trigger language plpgsql security definer set search_path = public as $$
declare l record;
begin
  if new.list_id is null then
    new.list_name := 'Tugas'; new.shared := false;
    return new;
  end if;
  select name, shared, owner, members, deleted_at into l from public.todo_lists where id = new.list_id;
  if not found or l.deleted_at is not null
     or (auth.uid() is not null and l.owner <> auth.uid() and not l.shared and not (auth.uid() = any(l.members))) then
    raise exception 'Daftar tidak ditemukan atau tidak dibagikan kepada Anda';
  end if;
  new.list_name := l.name; new.shared := l.shared;
  return new;
end $$;
create trigger todos_list_sync before insert or update of list_id, shared on public.todos
  for each row execute function public.tg_todo_list_sync();

-- Renaming/sharing a list updates its todos; deleting (soft) a list deletes its todos, restoring brings them back
create or replace function public.tg_todo_list_cascade()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.name is distinct from old.name or new.shared is distinct from old.shared then
    update public.todos set list_name = new.name, shared = new.shared where list_id = new.id;
  end if;
  if new.deleted_at is not null and old.deleted_at is null then
    update public.todos set deleted_at = new.deleted_at where list_id = new.id and deleted_at is null;
  elsif new.deleted_at is null and old.deleted_at is not null then
    update public.todos set deleted_at = null where list_id = new.id and deleted_at = old.deleted_at;
  end if;
  return new;
end $$;
create trigger todo_lists_cascade after update on public.todo_lists
  for each row execute function public.tg_todo_list_cascade();
