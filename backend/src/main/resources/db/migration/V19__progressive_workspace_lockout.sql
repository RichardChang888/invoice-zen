alter table company_users
  add column lockout_level integer not null default 0;
