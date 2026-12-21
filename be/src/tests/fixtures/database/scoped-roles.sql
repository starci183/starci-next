-- Test-only grant targets for the disposable PostgreSQL cluster.
DO $roles$
DECLARE
    scope_name text;
    role_kind text;
    target text;
BEGIN
    FOREACH scope_name IN ARRAY ARRAY['identity', 'commerce', 'career'] LOOP
        FOREACH role_kind IN ARRAY ARRAY['owner', 'migrator', 'app', 'readonly'] LOOP
            target := scope_name || '_' || role_kind;
            IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = target) THEN
                EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT', target);
            END IF;
        END LOOP;
    END LOOP;
END $roles$;
