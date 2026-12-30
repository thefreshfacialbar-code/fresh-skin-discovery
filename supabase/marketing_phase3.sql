-- Phase 3: run once in Supabase SQL editor. Existing Marketing Hub tables remain unchanged.
create table if not exists public.marketing_month_notes (
 id uuid primary key default gen_random_uuid(), business_id uuid not null,
 month_key date not null, notes text not null default '',
 updated_by uuid, updated_at timestamptz not null default now(),
 unique (business_id, month_key)
);
create table if not exists public.marketing_calendar_events (
 id uuid primary key default gen_random_uuid(), business_id uuid not null,
 title text not null, event_date date not null, description text not null default '',
 event_type text not null default 'event' check(event_type in ('event','holiday','milestone')),
 repeat_annually boolean not null default false,
 created_by uuid, created_at timestamptz not null default now()
);
create table if not exists public.marketing_playbook_templates (
 id uuid primary key default gen_random_uuid(), business_id uuid not null,
 title text not null, channel text not null default 'social',
 objective text not null default '', audience text not null default '',
 content_draft text not null default '', call_to_action text not null default '',
 active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.marketing_campaign_briefs (
 id uuid primary key default gen_random_uuid(), business_id uuid not null,
 campaign_id uuid not null unique references public.marketing_campaigns(id) on delete cascade,
 goal text not null default '', target_audience text not null default '',
 offer text not null default '', key_message text not null default '',
 channels text not null default '', updated_at timestamptz not null default now()
);
create table if not exists public.marketing_tasks (
 id uuid primary key default gen_random_uuid(), business_id uuid not null,
 title text not null, instructions text not null default '',
 campaign_id uuid references public.marketing_campaigns(id) on delete set null,
 assigned_to uuid not null references public.employees(id),
 requested_by uuid not null references public.employees(id),
 due_date date, status text not null default 'assigned'
 check(status in ('assigned','in_progress','submitted','changes_requested','approved')),
 deliverable_url text not null default '', deliverable_notes text not null default '',
 review_notes text not null default '', created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.marketing_task_history (
 id uuid primary key default gen_random_uuid(), business_id uuid not null,
 task_id uuid not null references public.marketing_tasks(id) on delete cascade,
 actor_id uuid not null references public.employees(id),
 action text not null, comment text not null default '',
 created_at timestamptz not null default now()
);
create table if not exists public.marketing_task_notifications (
 id uuid primary key default gen_random_uuid(), business_id uuid not null,
 task_id uuid not null references public.marketing_tasks(id) on delete cascade,
 event_type text not null, recipient_email text not null,
 status text not null default 'pending' check(status in ('pending','sent','failed')),
 attempts integer not null default 0, provider_message_id text,
 error_message text, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists marketing_tasks_business_assignee_idx on public.marketing_tasks(business_id,assigned_to,due_date);
create index if not exists marketing_tasks_business_requestor_idx on public.marketing_tasks(business_id,requested_by);
create index if not exists marketing_events_business_date_idx on public.marketing_calendar_events(business_id,event_date);
create index if not exists marketing_notifications_status_idx on public.marketing_task_notifications(status,created_at);
-- All access is via server-only supabaseAdmin, after session and business checks.
-- Block direct access by browser clients.
alter table public.marketing_month_notes enable row level security;
alter table public.marketing_calendar_events enable row level security;
alter table public.marketing_playbook_templates enable row level security;
alter table public.marketing_campaign_briefs enable row level security;
alter table public.marketing_tasks enable row level security;
alter table public.marketing_task_history enable row level security;
alter table public.marketing_task_notifications enable row level security;
