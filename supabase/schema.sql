-- Supabase schema for Narayan AI Voice Calling Agent.
-- Apply to a fresh Supabase project. RLS is enabled on every exposed public table.
create table public.tenants (
 id text primary key, name text not null, "businessType" text not null default 'general',
 "createdAt" timestamptz not null default now()
);
create table public.memberships (
 id uuid primary key default gen_random_uuid(),
 "tenantId" text not null references public.tenants(id) on delete cascade,
 "userId" uuid not null references auth.users(id) on delete cascade,
 role text not null default 'member' check(role in ('owner','admin','member')),
 status text not null default 'active' check(status in ('active','invited','suspended')),
 "createdAt" timestamptz not null default now(), unique("tenantId","userId")
);
create table public.agents (
 id text primary key, "tenantId" text not null references public.tenants(id) on delete cascade,
 name text not null, "businessType" text not null default 'general',
 provider text not null default 'mock' check(provider='mock'),
 languages jsonb not null default '[]'::jsonb, voice text not null default 'warm-female',
 "systemPrompt" text not null default 'You are a helpful business assistant.', status text not null default 'draft',
 "createdBy" uuid references auth.users(id) on delete set null,
 "externalAgentId" text, "providerCallId" text,
 "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now(),
 unique(id,"tenantId")
);
create table public.contacts (
 id text primary key, "tenantId" text not null references public.tenants(id) on delete cascade,
 name text not null, phone text not null,
 "consentStatus" text not null default 'unknown' check("consentStatus" in ('test_only','consented','unknown')),
 tags jsonb not null default '[]'::jsonb,
 "createdBy" uuid references auth.users(id) on delete set null,
 "createdAt" timestamptz not null default now(), unique(id,"tenantId")
);
create table public.calls (
 id text primary key, "tenantId" text not null references public.tenants(id) on delete cascade,
 "agentId" text not null, "agentName" text, "contactId" text not null, "contactName" text, phone text,
 provider text not null default 'mock', "providerCallId" text, status text not null default 'queued',
 direction text not null default 'outbound' check(direction in ('inbound','outbound')),
 purpose text not null default 'demo_test', transcript jsonb not null default '[]'::jsonb,
 summary text, "durationSeconds" integer not null default 0 check("durationSeconds">=0),
 language text, "knowledgeUsed" boolean not null default false,
 "createdAt" timestamptz not null default now(), "estimatedCost" numeric(12,4) not null default 0 check("estimatedCost">=0),
 constraint calls_agent_tenant_fk foreign key("agentId","tenantId") references public.agents(id,"tenantId"),
 constraint calls_contact_tenant_fk foreign key("contactId","tenantId") references public.contacts(id,"tenantId")
);
create table public.knowledge (
 id text primary key, "tenantId" text not null unique references public.tenants(id) on delete cascade,
 "businessName" text not null, "businessType" text not null default 'general business',
 "ownerName" text not null default '', address text not null default '', products text not null default '',
 "ageRange" text not null default '', hours text not null default '', "closedDays" text not null default '',
 "deliveryAreas" text not null default '', "paymentMethods" text not null default '',
 "callbackPolicy" text not null default 'If unsure, offer a callback.',
 "updatedAt" timestamptz not null default now()
);
create index memberships_user_status_idx on public.memberships("userId",status);
create index agents_tenant_created_idx on public.agents("tenantId","createdAt" desc);
create index contacts_tenant_created_idx on public.contacts("tenantId","createdAt" desc);
create index calls_tenant_created_idx on public.calls("tenantId","createdAt" desc);
create index calls_tenant_status_idx on public.calls("tenantId",status);
create index agents_created_by_idx on public.agents("createdBy");
create index contacts_created_by_idx on public.contacts("createdBy");
create index calls_agent_tenant_idx on public.calls("agentId","tenantId");
create index calls_contact_tenant_idx on public.calls("contactId","tenantId");
alter table public.tenants enable row level security;
alter table public.memberships enable row level security;
alter table public.agents enable row level security;
alter table public.contacts enable row level security;
alter table public.calls enable row level security;
alter table public.knowledge enable row level security;
revoke all on public.tenants,public.memberships,public.agents,public.contacts,public.calls,public.knowledge from anon;
grant select on public.tenants,public.memberships,public.agents,public.contacts,public.calls,public.knowledge to authenticated;
create policy "tenant members can view tenants" on public.tenants for select to authenticated using(exists(select 1 from public.memberships m where m."tenantId"=tenants.id and m."userId"=(select auth.uid()) and m.status='active'));
create policy "users can view own memberships" on public.memberships for select to authenticated using("userId"=(select auth.uid()));
create policy "members can view agents" on public.agents for select to authenticated using(exists(select 1 from public.memberships m where m."tenantId"=agents."tenantId" and m."userId"=(select auth.uid()) and m.status='active'));
create policy "members can view contacts" on public.contacts for select to authenticated using(exists(select 1 from public.memberships m where m."tenantId"=contacts."tenantId" and m."userId"=(select auth.uid()) and m.status='active'));
create policy "members can view calls" on public.calls for select to authenticated using(exists(select 1 from public.memberships m where m."tenantId"=calls."tenantId" and m."userId"=(select auth.uid()) and m.status='active'));
create policy "members can view knowledge" on public.knowledge for select to authenticated using(exists(select 1 from public.memberships m where m."tenantId"=knowledge."tenantId" and m."userId"=(select auth.uid()) and m.status='active'));





-- Write policies are separate from read policies to avoid duplicate permissive SELECT policies.
create policy "admins insert agents" on public.agents for insert to authenticated with check(exists(select 1 from public.memberships m where m."tenantId"=agents."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin')));
create policy "admins update agents" on public.agents for update to authenticated using(exists(select 1 from public.memberships m where m."tenantId"=agents."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin'))) with check(exists(select 1 from public.memberships m where m."tenantId"=agents."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin')));
create policy "admins delete agents" on public.agents for delete to authenticated using(exists(select 1 from public.memberships m where m."tenantId"=agents."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin')));
create policy "admins insert contacts" on public.contacts for insert to authenticated with check(exists(select 1 from public.memberships m where m."tenantId"=contacts."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin')));
create policy "admins update contacts" on public.contacts for update to authenticated using(exists(select 1 from public.memberships m where m."tenantId"=contacts."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin'))) with check(exists(select 1 from public.memberships m where m."tenantId"=contacts."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin')));
create policy "admins delete contacts" on public.contacts for delete to authenticated using(exists(select 1 from public.memberships m where m."tenantId"=contacts."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin')));
create policy "admins insert calls" on public.calls for insert to authenticated with check(exists(select 1 from public.memberships m where m."tenantId"=calls."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin')));
create policy "admins update calls" on public.calls for update to authenticated using(exists(select 1 from public.memberships m where m."tenantId"=calls."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin'))) with check(exists(select 1 from public.memberships m where m."tenantId"=calls."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin')));
create policy "admins delete calls" on public.calls for delete to authenticated using(exists(select 1 from public.memberships m where m."tenantId"=calls."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin')));
create policy "admins insert knowledge" on public.knowledge for insert to authenticated with check(exists(select 1 from public.memberships m where m."tenantId"=knowledge."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin')));
create policy "admins update knowledge" on public.knowledge for update to authenticated using(exists(select 1 from public.memberships m where m."tenantId"=knowledge."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin'))) with check(exists(select 1 from public.memberships m where m."tenantId"=knowledge."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin')));
create policy "admins delete knowledge" on public.knowledge for delete to authenticated using(exists(select 1 from public.memberships m where m."tenantId"=knowledge."tenantId" and m."userId"=(select auth.uid()) and m.status='active' and m.role in ('owner','admin')));
