alter table invoices add column credited_amount numeric(19,2) not null default 0;

create table credit_notes (
  id bigserial primary key,
  company_id bigint not null references companies(id),
  invoice_id bigint not null references invoices(id),
  credit_note_number varchar(30) not null,
  amount numeric(19,2) not null check (amount > 0),
  reason varchar(500) not null,
  issue_date date not null,
  created_at timestamptz not null default now(),
  constraint uq_credit_notes_company_number unique(company_id, credit_note_number)
);

create index idx_credit_notes_company on credit_notes(company_id);
create index idx_credit_notes_invoice on credit_notes(invoice_id);
