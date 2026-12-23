-- On the NEW, empty database, superuser, before pg_restore: the roles the dump grants to. No password and no login: the bootstrap job pins the attributes of
-- the ones it owns. Then restore in one transaction, so that a broken restore leaves an empty database and is simply started again:
--   pg_restore --single-transaction --exit-on-error --no-owner --dbname=... < dump file
\set ON_ERROR_STOP on
do $$
declare
    name text;
begin
    if exists (select from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r') then
        raise exception 'RESTORE_TARGET_NOT_EMPTY: this database already holds tables';
    end if;
    foreach name in array array['starci_next', 'app_be', 'anon', 'authenticated', 'service_role'] loop
        if not exists (select from pg_roles where rolname = name) then
            execute format('create role %I nologin', name);
        end if;
    end loop;
end
$$;
