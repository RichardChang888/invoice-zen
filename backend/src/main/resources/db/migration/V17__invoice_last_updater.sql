alter table invoices add column updated_by_user_id uuid;
update invoices set updated_by_user_id = created_by_user_id where updated_by_user_id is null;
create index idx_invoices_updated_by_user on invoices(updated_by_user_id);
