
-- MONOMI OS shared online database
create extension if not exists pgcrypto;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Monomi',
  invite_code text unique not null default encode(gen_random_bytes(6),'hex'),
  created_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid references public.workspaces(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  created_at timestamptz not null default now(),
  primary key (workspace_id,user_id)
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  code text not null,
  name text not null,
  client text not null,
  contract_amount numeric not null default 0,
  received_amount numeric not null default 0,
  manager text,
  status text not null default 'در مذاکره',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create unique index if not exists projects_workspace_code_key on public.projects(workspace_id,code);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_code text,
  title text not null,
  category text,
  amount numeric not null default 0,
  payer text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.payroll (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_code text,
  person text not null,
  role text,
  amount numeric not null default 0,
  paid numeric not null default 0,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.equipment (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  code text not null,
  name text not null,
  category text,
  owner text,
  current_value numeric not null default 0,
  status text not null default 'سالم',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create unique index if not exists equipment_workspace_code_key on public.equipment(workspace_id,code);

create table if not exists public.workspace_settings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid unique not null references public.workspaces(id) on delete cascade,
  monomi_share numeric not null default 25,
  equipment_fund numeric not null default 50,
  office_fund numeric not null default 20,
  growth_fund numeric not null default 15,
  emergency_fund numeric not null default 15,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create or replace function public.is_workspace_member(wid uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.workspace_members m where m.workspace_id=wid and m.user_id=auth.uid()) $$;

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.projects enable row level security;
alter table public.expenses enable row level security;
alter table public.payroll enable row level security;
alter table public.equipment enable row level security;
alter table public.workspace_settings enable row level security;

drop policy if exists "members read workspace" on public.workspaces;
create policy "members read workspace" on public.workspaces for select using (public.is_workspace_member(id));

drop policy if exists "members read members" on public.workspace_members;
create policy "members read members" on public.workspace_members for select using (public.is_workspace_member(workspace_id));

do $$
declare t text;
begin
  foreach t in array array['projects','expenses','payroll','equipment','workspace_settings']
  loop
    execute format('drop policy if exists "members select %I" on public.%I',t,t);
    execute format('drop policy if exists "members insert %I" on public.%I',t,t);
    execute format('drop policy if exists "members update %I" on public.%I',t,t);
    execute format('drop policy if exists "members delete %I" on public.%I',t,t);
    execute format('create policy "members select %I" on public.%I for select using (public.is_workspace_member(workspace_id))',t,t);
    execute format('create policy "members insert %I" on public.%I for insert with check (public.is_workspace_member(workspace_id))',t,t);
    execute format('create policy "members update %I" on public.%I for update using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id))',t,t);
    execute format('create policy "members delete %I" on public.%I for delete using (public.is_workspace_member(workspace_id))',t,t);
  end loop;
end $$;

-- Realtime
alter publication supabase_realtime add table public.projects;
alter publication supabase_realtime add table public.expenses;
alter publication supabase_realtime add table public.payroll;
alter publication supabase_realtime add table public.equipment;
alter publication supabase_realtime add table public.workspace_settings;

-- Run the block below AFTER Mohammad and Arshia have signed up.
-- Replace both emails, then execute it once.
-- This creates one shared workspace and grants both users access.
/*
do $$
declare
  wid uuid;
  mohammad_id uuid;
  arshia_id uuid;
begin
  select id into mohammad_id from auth.users where email='MOHAMMAD_EMAIL';
  select id into arshia_id from auth.users where email='ARSHIA_EMAIL';
  if mohammad_id is null or arshia_id is null then
    raise exception 'Both users must sign up first.';
  end if;

  insert into public.workspaces(name) values ('Monomi') returning id into wid;
  insert into public.workspace_members(workspace_id,user_id,role)
    values (wid,mohammad_id,'owner'),(wid,arshia_id,'member');
  insert into public.workspace_settings(workspace_id,updated_by)
    values (wid,mohammad_id);
end $$;
*/
