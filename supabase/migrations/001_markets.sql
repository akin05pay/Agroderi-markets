-- Dedicated schema outside Supabase's public Data API.
create schema if not exists agro;
revoke all on schema agro from public;

create table agro.quotes (
 id uuid primary key default gen_random_uuid(),
 product text not null,
 market text not null,
 region text not null,
 unit text not null check (unit in ('kg','dz','un')),
 price numeric(16,6) not null check (price > 0),
 day date not null,
 observed_at timestamptz,
 quality text not null,
 cultivation text not null default 'unknown' check (cultivation in ('unknown','organic','conventional')),
 source text not null check (source in ('Conab','CEASA')),
 url text not null check (url like 'https://%'),
 imported_at timestamptz not null default now(),
 status text not null default 'pending' check (status in ('pending','approved','rejected')),
 reviewed_at timestamptz,
 check ((status = 'pending') = (reviewed_at is null)),
 unique(product,market,region,unit,quality,cultivation,source,day)
);
create index review_queue on agro.quotes (status, imported_at, id);
create index published_prices on agro.quotes (product, day desc) where status='approved';

-- Only the trusted index publisher should insert points here.
create table agro.akin (
 day date primary key,
 value numeric(16,6) not null check(value>0),
 methodology text not null,
 url text not null check (url like 'https://%')
);
alter table agro.quotes enable row level security;
alter table agro.akin enable row level security;
