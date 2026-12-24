-- This database's own copy of the accounts identity announced as disabled (`identity.account-disabled`): the guard and the token lookups read
-- it on every request. A row is kept when the account stands again, so an older announcement that arrives late cannot disable it.
create table public.disabled_account_projections (
    id uuid primary key default gen_random_uuid(),
    account_id uuid not null,
    revision integer not null,
    disabled boolean not null,
    disabled_until timestamptz,
    source_event_id uuid not null,
    updated_at timestamptz not null,
    constraint disabled_account_projections_natural_key unique (account_id),
    constraint ck_disabled_account_projections_revision check (revision > 0)
);

alter table public.disabled_account_projections enable row level security;
alter table public.disabled_account_projections force row level security;
revoke all on table public.disabled_account_projections from public;
grant select, insert, update, delete on table public.disabled_account_projections to app_be;
create policy disabled_account_projections_app_be_all on public.disabled_account_projections for all to app_be using (current_user = 'app_be') with check (current_user = 'app_be');

-- Every disabled account and when its ban ends by itself (null: no end). One SECURITY DEFINER door beside be_auth_user_by_id, for the
-- announcement alone: ids and instants, never an address or a profile key.
CREATE FUNCTION public.be_auth_disabled_accounts()
    RETURNS TABLE(id uuid, disabled_until timestamp with time zone)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select u.id, case when u.deleted_at is not null or not isfinite(u.banned_until) then null else u.banned_until end
    from auth.users u
   where u.deleted_at is not null or (u.banned_until is not null and u.banned_until > now());
$$;

REVOKE EXECUTE ON FUNCTION public.be_auth_disabled_accounts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.be_auth_disabled_accounts() TO app_be;
