-- Apply only in a dedicated preview database.
create schema if not exists agro;
create table agro.reports(
 id bigint generated always as identity primary key,
 participant uuid not null,
 payload jsonb not null,
 created_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','accepted','rejected')),
 unique(participant,payload)
);
create index reports_rate on agro.reports(participant, created_at);
create table agro.report_reviews(
 report_id bigint references agro.reports(id),
 decided_at timestamptz not null default now(),
 decision text not null check(decision in ('accepted','rejected')),
 reviewer text not null,
 primary key(report_id,decided_at)
);
alter table agro.reports enable row level security;
alter table agro.report_reviews enable row level security;
create function agro.review_report() returns trigger language plpgsql as $$
begin
 insert into agro.report_reviews(report_id,decision,reviewer) values(new.id,new.status,current_user);
 return new;
end $$;
create trigger log_review after update of status on agro.reports
 for each row when (new.status is distinct from old.status)
 execute function agro.review_report();
