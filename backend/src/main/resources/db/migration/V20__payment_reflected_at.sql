alter table payments add column reflected_at timestamptz;
update payments set reflected_at = payment_date::timestamp at time zone 'Africa/Johannesburg' where reflected_at is null;
alter table payments alter column reflected_at set not null;
