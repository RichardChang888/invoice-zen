alter table companies add column default_invoice_template varchar(30) not null default 'CLASSIC';
alter table invoices add column template_key varchar(30) not null default 'CLASSIC';
