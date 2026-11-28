alter table invoices drop constraint if exists invoices_invoice_number_key;
alter table invoices add constraint uq_invoices_company_number unique(company_id,invoice_number);
