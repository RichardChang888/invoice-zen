update user_accounts set role = 'ADMIN' where role = 'OWNER';
alter table user_accounts alter column role set default 'USER';
