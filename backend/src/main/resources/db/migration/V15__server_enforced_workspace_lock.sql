alter table company_users
  add column if not exists workspace_locked boolean not null default false;
