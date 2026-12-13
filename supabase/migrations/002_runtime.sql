-- A separate login for the Next.js server, initially without a password.
-- Fail on name collision rather than grant access to an existing role.
create role agroderi_runtime login noinherit;
grant usage on schema agro to agroderi_runtime;
grant select on agro.quotes, agro.akin to agroderi_runtime;
grant insert (product, market, region, unit, price, day, observed_at, quality, cultivation, source, url)
  on agro.quotes to agroderi_runtime;
grant update (status, reviewed_at) on agro.quotes to agroderi_runtime;

-- The server exposes pending records only through its authenticated admin routes.
create policy runtime_read on agro.quotes for select to agroderi_runtime
  using (status in ('approved', 'pending', 'rejected'));
create policy runtime_ingest on agro.quotes for insert to agroderi_runtime
  with check (status = 'pending' and reviewed_at is null);
create policy runtime_review on agro.quotes for update to agroderi_runtime
  using (status = 'pending')
  with check (status in ('approved', 'rejected') and reviewed_at is not null);
create policy runtime_index on agro.akin for select to agroderi_runtime using (true);
