-- A month is stored at its first day for indexing only. Never expose this as an observed day.
alter table agro.quotes
  add column frequency text not null default 'day',
  drop constraint quotes_source_check,
  add constraint quotes_source_period_check check (
    (source in ('Conab','CEASA') and frequency = 'day') or
    (source = 'Agrolink' and frequency = 'month' and product = 'banana-prata'
      and unit = 'kg' and observed_at is null and extract(day from day) = 1
      and market = 'Agrolink-' || region
      and url like 'https://www.agrolink.com.br/cotacoes/historico/%')
  );
-- Each provider currently has exactly one frequency, so existing unique keys remain valid.
grant insert (frequency) on agro.quotes to agroderi_runtime;
