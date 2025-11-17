-- Create user roles enum
create type public.app_role as enum ('admin', 'employer', 'worker');

-- Create user_roles table
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null unique,
  role app_role not null,
  created_at timestamp with time zone default now()
);

alter table public.user_roles enable row level security;

-- Security definer function to check user role
create or replace function public.get_user_role(_user_id uuid)
returns app_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.user_roles where user_id = _user_id limit 1;
$$;

-- Create profiles table
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null unique,
  full_name text not null,
  email text not null,
  location text,
  bio text,
  avatar_url text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

alter table public.profiles enable row level security;

-- Create worker_profiles table for worker-specific data
create table public.worker_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null unique,
  skills text[] not null default '{}',
  experience_years integer default 0,
  availability boolean default true,
  id_proof_url text,
  certificates text[] default '{}',
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

alter table public.worker_profiles enable row level security;

-- Create employer_profiles table for employer-specific data
create table public.employer_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null unique,
  company_name text not null,
  industry text,
  contact_phone text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

alter table public.employer_profiles enable row level security;

-- Create jobs table
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  description text not null,
  skills_required text[] not null default '{}',
  location text not null,
  budget decimal(10, 2),
  duration text,
  status text not null default 'open',
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

alter table public.jobs enable row level security;

-- Create ratings table
create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid references auth.users(id) on delete cascade not null,
  employer_id uuid references auth.users(id) on delete cascade not null,
  job_id uuid references public.jobs(id) on delete cascade,
  peer_rating decimal(3, 2) default 0 check (peer_rating >= 0 and peer_rating <= 5),
  client_feedback decimal(3, 2) default 0 check (client_feedback >= 0 and client_feedback <= 5),
  communication_score decimal(3, 2) default 0 check (communication_score >= 0 and communication_score <= 5),
  comment text,
  created_at timestamp with time zone default now()
);

alter table public.ratings enable row level security;

-- Create trust_scores table for historical tracking
create table public.trust_scores (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid references auth.users(id) on delete cascade not null,
  trust_score decimal(5, 2) not null,
  peer_rating decimal(3, 2) default 0,
  job_completion_rate decimal(5, 2) default 0,
  client_feedback decimal(3, 2) default 0,
  communication_score decimal(3, 2) default 0,
  created_at timestamp with time zone default now()
);

alter table public.trust_scores enable row level security;

-- Create job_matches table
create table public.job_matches (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.jobs(id) on delete cascade not null,
  worker_id uuid references auth.users(id) on delete cascade not null,
  match_score decimal(5, 2) not null,
  status text not null default 'suggested',
  created_at timestamp with time zone default now(),
  unique(job_id, worker_id)
);

alter table public.job_matches enable row level security;

-- Create job_completions table for blockchain-style logging
create table public.job_completions (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.jobs(id) on delete cascade not null,
  worker_id uuid references auth.users(id) on delete cascade not null,
  employer_id uuid references auth.users(id) on delete cascade not null,
  completion_hash text not null,
  completed_at timestamp with time zone default now()
);

alter table public.job_completions enable row level security;

-- RLS Policies

-- user_roles policies
create policy "Users can view their own role"
  on public.user_roles for select
  using (auth.uid() = user_id);

create policy "Users can insert their own role during signup"
  on public.user_roles for insert
  with check (auth.uid() = user_id);

-- profiles policies
create policy "Users can view all profiles"
  on public.profiles for select
  using (true);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = user_id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = user_id);

-- worker_profiles policies
create policy "Anyone can view worker profiles"
  on public.worker_profiles for select
  using (true);

create policy "Workers can update their own profile"
  on public.worker_profiles for update
  using (auth.uid() = user_id);

create policy "Workers can insert their own profile"
  on public.worker_profiles for insert
  with check (auth.uid() = user_id);

-- employer_profiles policies
create policy "Anyone can view employer profiles"
  on public.employer_profiles for select
  using (true);

create policy "Employers can update their own profile"
  on public.employer_profiles for update
  using (auth.uid() = user_id);

create policy "Employers can insert their own profile"
  on public.employer_profiles for insert
  with check (auth.uid() = user_id);

-- jobs policies
create policy "Anyone can view jobs"
  on public.jobs for select
  using (true);

create policy "Employers can create jobs"
  on public.jobs for insert
  with check (auth.uid() = employer_id);

create policy "Employers can update their own jobs"
  on public.jobs for update
  using (auth.uid() = employer_id);

create policy "Employers can delete their own jobs"
  on public.jobs for delete
  using (auth.uid() = employer_id);

-- ratings policies
create policy "Anyone can view ratings"
  on public.ratings for select
  using (true);

create policy "Employers can create ratings"
  on public.ratings for insert
  with check (auth.uid() = employer_id);

-- trust_scores policies
create policy "Anyone can view trust scores"
  on public.trust_scores for select
  using (true);

-- job_matches policies
create policy "Anyone can view job matches"
  on public.job_matches for select
  using (true);

-- job_completions policies
create policy "Anyone can view job completions"
  on public.job_completions for select
  using (true);

-- Create function to update updated_at timestamp
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Add triggers for updated_at
create trigger update_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

create trigger update_worker_profiles_updated_at
  before update on public.worker_profiles
  for each row execute function public.handle_updated_at();

create trigger update_employer_profiles_updated_at
  before update on public.employer_profiles
  for each row execute function public.handle_updated_at();

create trigger update_jobs_updated_at
  before update on public.jobs
  for each row execute function public.handle_updated_at();