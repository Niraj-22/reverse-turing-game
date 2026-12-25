-- A game lives here from the moment it starts, so a refresh or a restarted server loses nothing.
create table if not exists games (
    id uuid primary key default gen_random_uuid(),
    human_slot char(1) not null check (human_slot in ('A', 'B', 'C', 'D')),
    day date not null,
    status text not null default 'playing' check (status in ('playing', 'finished')),
    round int not null default 1,
    deadline timestamptz,
    rounds jsonb not null default '[]',
    meta jsonb not null,
    score int,
    survived boolean,
    human_percent int,
    nickname text,
    created_at timestamptz not null default now()
);
create index if not exists games_today on games (day, score desc) where nickname is not null;
create index if not exists games_best on games (score desc) where nickname is not null;

-- Rate-limit counters. Visitor keys are salted hashes, never raw IP addresses.
create table if not exists usage (
    key text not null,
    window_start timestamptz not null,
    count int not null,
    primary key (key, window_start)
);
