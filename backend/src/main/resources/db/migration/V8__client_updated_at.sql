alter table clients add column updated_at timestamptz;
update clients set updated_at = created_at;
alter table clients alter column updated_at set default now();
alter table clients alter column updated_at set not null;
