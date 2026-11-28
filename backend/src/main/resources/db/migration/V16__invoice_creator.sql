alter table invoices add column created_by_user_id uuid;

update invoices invoice
set created_by_user_id = (
  select member.userhub_user_id
  from company_users member
  where member.company_id = invoice.company_id
  order by case when member.role = 'ADMIN' then 0 else 1 end, member.created_at
  limit 1
)
where invoice.created_by_user_id is null;

create index idx_invoices_created_by_user on invoices(created_by_user_id);
