-- Run this in the Supabase SQL Editor (one time setup)
-- Dashboard → SQL Editor → New Query → paste this → Run

-- Table to store each user's app data as JSON
create table if not exists user_data (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null unique,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security so users can only access their own data
alter table user_data enable row level security;

-- Policy: users can read their own data
create policy "Users can read own data"
  on user_data for select
  using (auth.uid() = user_id);

-- Policy: users can insert their own data
create policy "Users can insert own data"
  on user_data for insert
  with check (auth.uid() = user_id);

-- Policy: users can update their own data
create policy "Users can update own data"
  on user_data for update
  using (auth.uid() = user_id);

-- Policy: users can delete their own data
create policy "Users can delete own data"
  on user_data for delete
  using (auth.uid() = user_id);

-- Auto-update the updated_at timestamp
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger user_data_updated_at
  before update on user_data
  for each row execute function update_updated_at();
