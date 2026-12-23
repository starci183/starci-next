-- The two grants that no migration and no managed bootstrap may write. Superuser; the bootstrap job runs it right after `starci app db bootstrap`, both
-- before the migrations (phase bootstrap) and after them (phase grants). Idempotent; opens no table and changes no row.
--
-- 1. The account doors. identity-api logs in as identity_app and reaches accounts through the SECURITY DEFINER functions public.be_auth_*, which the core
--    migrations grant to app_be alone, the one application role before the split. Without this grant every sign-in fails with "permission denied for
--    function be_auth_user_by_email", on a fresh database too. Not a migration: a core migration may not name another database's role (R255 DB_ROLE_NAME),
--    an identity migration may not name an object of the core schema (R459), and its role does not own the functions; db/bootstrap.sql is managed.
-- 2. The old ledger. `starci app db adopt --database core` reads supabase_migrations.schema_migrations as core_migrator, which has no right on that schema.
--    A database that never ran the old release has no such schema and gets nothing.
\set ON_ERROR_STOP on
begin;
do $$
declare
    door regprocedure;
    opened integer := 0;
    core_versions integer := 0;
begin
    for door in
        select p.oid::regprocedure from pg_proc p
         where p.pronamespace = 'public'::regnamespace and p.proname like 'be\_auth\_%' and p.prosecdef
    loop
        execute format('grant execute on function %s to identity_app', door);
        opened := opened + 1;
    end loop;
    if to_regclass('starci_migrations.core') is not null then
        select count(*) into core_versions from starci_migrations.core;
    end if;
    -- Before the first migration there is no function yet; after it there must be all ten.
    if opened <> 10 and (opened > 0 or core_versions > 0) then
        raise exception 'ACCOUNT_DOORS: expected the 10 account functions, found %', opened;
    end if;
    raise notice 'account doors opened to identity_app: %', opened;

    if to_regclass('supabase_migrations.schema_migrations') is not null then
        grant usage on schema supabase_migrations to core_migrator;
        grant select on supabase_migrations.schema_migrations to core_migrator;
        raise notice 'the old ledger is readable by core_migrator';
    end if;
end
$$;
commit;
