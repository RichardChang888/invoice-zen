create table companies (
  id bigserial primary key,
  name varchar(160) not null,
  email varchar(180),
  tax_number varchar(80),
  created_at timestamptz not null default now()
);

create table user_accounts (
  id bigserial primary key,
  company_id bigint not null references companies(id),
  full_name varchar(120) not null,
  email varchar(180) not null unique,
  password_hash varchar(100) not null,
  role varchar(20) not null default 'OWNER',
  created_at timestamptz not null default now()
);

create table auth_sessions (
  id bigserial primary key,
  user_id bigint not null references user_accounts(id) on delete cascade,
  token_hash varchar(64) not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

insert into companies(name) values ('Legacy workspace');
alter table clients add column company_id bigint references companies(id);
alter table invoices add column company_id bigint references companies(id);
update clients set company_id=(select id from companies where name='Legacy workspace' order by id limit 1) where company_id is null;
update invoices set company_id=(select id from companies where name='Legacy workspace' order by id limit 1) where company_id is null;
alter table clients alter column company_id set not null;
alter table invoices alter column company_id set not null;
create index idx_clients_company on clients(company_id);
create index idx_invoices_company on invoices(company_id);
create index idx_sessions_token_expiry on auth_sessions(token_hash,expires_at);
