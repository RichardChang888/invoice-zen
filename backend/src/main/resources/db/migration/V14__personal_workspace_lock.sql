alter table company_users
  add column if not exists lock_password_hash varchar(100);
