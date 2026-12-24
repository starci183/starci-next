-- The grants between databases that no migration may write (R255, R459). A list of plain statements and nothing else: the harness slot app.db.grants
-- reads them, checks them and applies them at the end of `starci app db bootstrap`.
--
-- When they run: before the first migration, where a function that is not there yet waits, and after EVERY run of the migrations (the grants phase of the
-- chart), because a function made by a migration has no grant for identity_app until this list is applied again. Whoever applies a migration by hand runs
-- `starci app db bootstrap` afterwards.
--
-- The account doors: identity-api logs in as identity_app and reaches accounts only through these SECURITY DEFINER functions of the core migrations. A new
-- door is a new line here, in the same commit as its migration: earlier, the grants phase fails because no migration makes it; without the line, identity-api
-- is refused at its first call.
grant execute on function public.be_auth_user_by_email to identity_app;
grant execute on function public.be_auth_user_by_id to identity_app;
grant execute on function public.be_auth_user_by_google to identity_app;
grant execute on function public.be_auth_user_by_provider to identity_app;
grant execute on function public.be_auth_create_user to identity_app;
grant execute on function public.be_auth_link_google to identity_app;
grant execute on function public.be_auth_link_provider to identity_app;
grant execute on function public.be_auth_touch_user to identity_app;
grant execute on function public.be_auth_confirm_user to identity_app;
grant execute on function public.be_auth_set_password to identity_app;
grant execute on function public.be_auth_live_accounts to identity_app;
grant execute on function public.be_auth_disabled_accounts to identity_app;

-- The ledger of the release before the split: `starci app db adopt --database core` reads it as core_migrator. A database that never ran that release has
-- no such schema, and the two lines wait there for good.
grant usage on schema supabase_migrations to core_migrator;
grant select on table supabase_migrations.schema_migrations to core_migrator;
