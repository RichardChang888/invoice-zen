create table company_users (
  userhub_user_id uuid primary key,
  company_id bigint not null references companies(id) on delete cascade,
  role varchar(20) not null default 'USER' check (role in ('ADMIN', 'USER')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into company_users(userhub_user_id, company_id, role, active, created_at, updated_at)
select case lower(email)
         when 'demo.owner@invoicezen.local' then 'dd2308f0-b11c-49ef-bc97-daa6292f49c0'::uuid
         when 'r@r.com' then '39b2525d-021d-4d67-9167-b0de9cf66682'::uuid
       end,
       company_id, role, active, created_at, created_at
from user_accounts
where lower(email) in ('demo.owner@invoicezen.local', 'r@r.com');

create index idx_company_users_company on company_users(company_id);
drop table auth_sessions;
drop table user_accounts;
