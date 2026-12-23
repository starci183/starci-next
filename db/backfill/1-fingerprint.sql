-- One line per table: name, row count, checksum over every column of every row; then the position of every sequence. Never a row. Reads only.
--
--   on the OLD database, together with its dump, both from one snapshot, so that they agree although the old release goes on writing:
--     psql -v dump=1 -f 1-fingerprint.sql   > dump file   2> fingerprint
--   on the NEW database, after the restore:
--     psql -f 1-fingerprint.sql             2> fingerprint
-- The two fingerprints must be the same file. The dump goes to stdout and is run by pg_dump beside this psql; nothing is written on that machine.
\set ON_ERROR_STOP on
\set QUIET on
\pset format unaligned
\pset tuples_only on
\pset fieldsep ' '
begin isolation level repeatable read read only;
set local timezone = 'UTC';
set local search_path = pg_catalog;
\if :{?dump}
select pg_export_snapshot() as snapshot, current_database() as database, current_user as login \gset
\setenv COPY_SNAPSHOT :snapshot
\setenv COPY_DATABASE :database
\setenv COPY_LOGIN :login
\! pg_dump --username="$COPY_LOGIN" --dbname="$COPY_DATABASE" --snapshot="$COPY_SNAPSHOT" --format=custom || echo COPY_FAILED >&2
\endif
\o |cat >&2
select format('select %L, count(*), md5(coalesce(string_agg(md5(to_jsonb(t)::text), %L order by md5(to_jsonb(t)::text)), %L)) from %I.%I t',
              n.nspname || '.' || c.relname, '', '', n.nspname, c.relname)
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where c.relkind = 'r' and n.nspname in ('public', 'auth', 'storage', 'supabase_migrations') order by n.nspname, c.relname
\gexec
select format('select %L, last_value, is_called from %I.%I', n.nspname || '.' || c.relname, n.nspname, c.relname)
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where c.relkind = 'S' and n.nspname in ('public', 'auth', 'storage') order by n.nspname, c.relname
\gexec
\o
commit;
