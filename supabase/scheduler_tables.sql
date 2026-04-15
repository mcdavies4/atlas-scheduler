-- ============================================================
-- ATLAS SCHEDULER — Additional Supabase Tables
-- Run this in the SAME Supabase project as atlas-agent
-- ============================================================

-- Broadcasts log
create table if not exists broadcasts (
  id           uuid primary key default gen_random_uuid(),
  company_name text not null,
  city         text,
  recipients   integer default 0,
  sent_at      timestamptz default now()
);

-- Add updated_at to company_suggestions if not exists
-- (for detecting newly approved suggestions)
alter table company_suggestions
  add column if not exists updated_at timestamptz default now();

-- Update trigger for company_suggestions
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists suggestions_updated_at on company_suggestions;

create trigger suggestions_updated_at
  before update on company_suggestions
  for each row execute function update_updated_at();
