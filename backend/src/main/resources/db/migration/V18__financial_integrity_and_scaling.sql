alter table companies add column invoice_next_number bigint not null default 1;
alter table companies add column credit_next_number bigint not null default 1;
alter table companies add column timezone varchar(60) not null default 'Africa/Johannesburg';

update companies company set invoice_next_number = coalesce((
  select max(case when invoice.invoice_number ~ '[0-9]+$' then substring(invoice.invoice_number from '([0-9]+)$')::bigint end) + 1
  from invoices invoice where invoice.company_id = company.id
), 1);
update companies company set credit_next_number = coalesce((
  select max(case when credit.credit_note_number ~ '[0-9]+$' then substring(credit.credit_note_number from '([0-9]+)$')::bigint end) + 1
  from credit_notes credit where credit.company_id = company.id
), 1);

alter table invoices add column version bigint not null default 0;
alter table invoices add column client_name_snapshot varchar(140);
alter table invoices add column client_company_snapshot varchar(160);
alter table invoices add column client_email_snapshot varchar(180);
alter table invoices add column client_phone_snapshot varchar(40);
alter table invoices add column client_address_snapshot varchar(500);
alter table invoices add column client_tax_number_snapshot varchar(80);
alter table invoices add column company_name_snapshot varchar(160);
alter table invoices add column company_email_snapshot varchar(180);
alter table invoices add column company_phone_snapshot varchar(40);
alter table invoices add column company_address_snapshot varchar(500);
alter table invoices add column company_tax_number_snapshot varchar(80);
alter table invoices add column company_website_snapshot varchar(120);
alter table invoices add column bank_name_snapshot varchar(120);
alter table invoices add column bank_account_name_snapshot varchar(80);
alter table invoices add column bank_account_number_snapshot varchar(80);
alter table invoices add column bank_branch_code_snapshot varchar(30);
alter table invoices add column logo_snapshot bytea;
alter table invoices add column logo_content_type_snapshot varchar(80);
alter table invoices add column logo_shape_snapshot varchar(10);

update invoices invoice set
  client_name_snapshot = client.name,
  client_company_snapshot = client.company_name,
  client_email_snapshot = client.email,
  client_phone_snapshot = client.phone,
  client_address_snapshot = client.address,
  client_tax_number_snapshot = client.tax_number
from clients client where client.id = invoice.client_id;

update invoices invoice set
  company_name_snapshot = company.name,
  company_email_snapshot = company.email,
  company_phone_snapshot = company.phone,
  company_address_snapshot = company.address,
  company_tax_number_snapshot = company.tax_number,
  company_website_snapshot = company.website,
  bank_name_snapshot = company.bank_name,
  bank_account_name_snapshot = company.bank_account_name,
  bank_account_number_snapshot = company.bank_account_number,
  bank_branch_code_snapshot = company.bank_branch_code,
  logo_snapshot = company.logo,
  logo_content_type_snapshot = company.logo_content_type,
  logo_shape_snapshot = company.logo_shape
from companies company where company.id = invoice.company_id;

alter table invoices alter column client_name_snapshot set not null;
alter table invoices alter column company_name_snapshot set not null;

alter table clients add column archived_at timestamptz;
create index idx_clients_company_active_name on clients(company_id, name) where archived_at is null;

alter table company_users add column lock_failed_attempts integer not null default 0;
alter table company_users add column lock_blocked_until timestamptz;

create table audit_events (
  id bigserial primary key,
  company_id bigint not null references companies(id) on delete cascade,
  entity_type varchar(40) not null,
  entity_id varchar(80) not null,
  action varchar(60) not null,
  actor_user_id uuid,
  details text,
  created_at timestamptz not null default now()
);
create index idx_audit_entity on audit_events(company_id, entity_type, entity_id, created_at desc);

create table invoice_documents (
  id bigserial primary key,
  invoice_id bigint not null references invoices(id) on delete cascade,
  document_type varchar(30) not null,
  version integer not null default 1,
  content_type varchar(80) not null default 'application/pdf',
  content bytea not null,
  sha256 varchar(64) not null,
  created_by_user_id uuid,
  created_at timestamptz not null default now(),
  constraint uq_invoice_document_version unique(invoice_id, document_type, version)
);

alter table invoices add constraint chk_invoice_money_nonnegative check (
  subtotal >= 0 and discount >= 0 and tax_amount >= 0 and total >= 0 and amount_paid >= 0 and credited_amount >= 0 and balance_due >= 0
);
alter table invoices add constraint chk_invoice_dates check (due_date >= issue_date);
alter table invoice_items add constraint chk_invoice_item_quantity_whole check (quantity >= 1 and quantity = trunc(quantity));
alter table invoice_items add constraint chk_invoice_item_money check (unit_price >= 0 and line_total >= 0);
alter table payments add constraint chk_payment_amount_positive check (amount > 0);
