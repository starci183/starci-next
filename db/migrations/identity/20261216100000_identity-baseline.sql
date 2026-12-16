-- Isolated baseline for the `identity` database (`schema: identity`).
-- Owns: identity (sessions, refresh_tokens, attempts, email_tokens), profile (profile_learners),
--       rate_windows (+ http_security_rate_windows), and transactional message_outbox + functions.
-- Zero cross-schema foreign keys or SQL references; UUID primary keys; indexed foreign keys;
-- forced row-level security for `identity_app` and `identity_readonly`.

create schema if not exists identity;

alter role identity_app login noinherit nocreatedb nocreaterole;
alter role identity_readonly login noinherit nocreatedb nocreaterole;

revoke all on schema identity from public;
grant all on schema identity to identity_owner, identity_migrator;
grant usage on schema identity to identity_app, identity_readonly;

-- ---------------------------------------------------------------------------
-- Identity tables
-- ---------------------------------------------------------------------------

create table identity.identity_sessions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    created_at timestamptz not null default now(),
    refreshed_at timestamptz not null default now(),
    user_agent text,
    ip text
);

create index identity_sessions_user_idx on identity.identity_sessions (user_id);

create table identity.identity_refresh_tokens (
    id uuid primary key default gen_random_uuid(),
    identity_session_id uuid not null references identity.identity_sessions (id) on delete cascade,
    user_id uuid not null,
    token_hash text not null,
    created_at timestamptz not null default now(),
    expires_at timestamptz not null,
    used_at timestamptz,
    raced_count integer not null default 0,
    constraint identity_refresh_tokens_hash_key unique (token_hash),
    constraint ck_identity_refresh_tokens_raced_count check (raced_count >= 0)
);

create index identity_refresh_tokens_session_idx on identity.identity_refresh_tokens (identity_session_id);
create index identity_refresh_tokens_expiry_idx on identity.identity_refresh_tokens (user_id, expires_at);

create table identity.identity_attempts (
    id uuid primary key default gen_random_uuid(),
    key varchar(128) not null,
    hits integer not null,
    reset_at timestamptz not null,
    constraint identity_attempts_key_key unique (key),
    constraint ck_identity_attempts_hits check (hits > 0)
);

create index identity_attempts_reset_idx on identity.identity_attempts (reset_at);

create table identity.identity_email_tokens (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    purpose varchar(16) not null,
    token_hash varchar(64) not null,
    expires_at timestamptz not null,
    used_at timestamptz,
    created_at timestamptz not null,
    constraint identity_email_tokens_hash_key unique (token_hash),
    constraint ck_identity_email_tokens_purpose check (purpose = any (array['confirm'::varchar, 'reset'::varchar]))
);

create index identity_email_tokens_user_idx on identity.identity_email_tokens (user_id, purpose);

-- ---------------------------------------------------------------------------
-- Profile tables
-- ---------------------------------------------------------------------------

create table identity.profile_learners (
    id uuid primary key default gen_random_uuid(),
    learner_id uuid not null,
    display_name text,
    avatar_key text,
    avatar_content_type text,
    avatar_size integer,
    avatar_updated_at timestamptz,
    updated_at timestamptz not null,
    cv_slug text,
    cv_public boolean not null default false,
    account_name text,
    constraint profile_learners_natural_key unique (learner_id),
    constraint ck_profile_learners_avatar check (
        ((avatar_key is null) = (avatar_content_type is null))
        and ((avatar_key is null) = (avatar_size is null))
    ),
    constraint ck_profile_learners_cv_slug check (
        cv_slug is null or cv_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text
    ),
    constraint ck_profile_learners_name check (
        display_name is null or (char_length(display_name) >= 1 and char_length(display_name) <= 60)
    )
);

create unique index ux_profile_learners_cv_slug on identity.profile_learners (cv_slug)
    where cv_slug is not null;

-- ---------------------------------------------------------------------------
-- Platform: rate_windows & http_security_rate_windows
-- ---------------------------------------------------------------------------

create table identity.rate_windows (
    id uuid primary key default gen_random_uuid(),
    key varchar(128) not null,
    hits integer not null,
    reset_at timestamptz not null,
    constraint rate_windows_natural_key unique (key),
    constraint ck_rate_windows_hits check (hits > 0)
);

create index ix_rate_windows_reset_at on identity.rate_windows (reset_at);

create table identity.http_security_rate_windows (
    id uuid primary key default gen_random_uuid(),
    key varchar(128) not null,
    hits integer not null,
    reset_at timestamptz not null,
    constraint http_security_rate_windows_natural_key unique (key),
    constraint ck_http_security_rate_windows_hits check (hits > 0)
);

create index ix_http_security_rate_windows_reset_at on identity.http_security_rate_windows (reset_at);

-- ---------------------------------------------------------------------------
-- Platform: transactional message_outbox + functions
-- ---------------------------------------------------------------------------

create table identity.message_outbox (
    id uuid primary key default gen_random_uuid(),
    event_id uuid not null,
    topic text not null,
    routing_key text not null,
    aggregate_type text not null,
    aggregate_id text not null,
    payload jsonb not null,
    headers jsonb not null default '{}'::jsonb,
    status text not null default 'pending',
    attempts integer not null default 0,
    available_at timestamptz not null default now(),
    locked_until timestamptz,
    locked_by text,
    published_at timestamptz,
    last_error text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint message_outbox_event_id_key unique (event_id),
    constraint ck_message_outbox_status check (status = any (array['pending'::text, 'publishing'::text, 'published'::text, 'dead'::text])),
    constraint ck_message_outbox_attempts check (attempts >= 0),
    constraint ck_message_outbox_payload check (jsonb_typeof(payload) = 'object'::text),
    constraint ck_message_outbox_headers check (jsonb_typeof(headers) = 'object'::text)
);

create index ix_message_outbox_ready on identity.message_outbox (available_at, created_at)
    where status = 'pending'::text;
create index ix_message_outbox_locked on identity.message_outbox (locked_until)
    where status = 'publishing'::text;
create index ix_message_outbox_published on identity.message_outbox (published_at)
    where status = 'published'::text;

create function identity.message_outbox_enqueue(
    p_event_id uuid,
    p_topic text,
    p_routing_key text,
    p_aggregate_type text,
    p_aggregate_id text,
    p_payload jsonb,
    p_headers jsonb default '{}'::jsonb,
    p_available_at timestamptz default now()
)
    returns uuid
    language sql
    volatile
    set search_path to ''
    as $$
    insert into identity.message_outbox (
        event_id, topic, routing_key, aggregate_type, aggregate_id, payload, headers, available_at
    )
    values (
        p_event_id, p_topic, p_routing_key, p_aggregate_type, p_aggregate_id, p_payload, coalesce(p_headers, '{}'::jsonb), coalesce(p_available_at, now())
    )
    on conflict (event_id) do update set event_id = excluded.event_id
    returning id;
$$;

create function identity.message_outbox_claim(
    p_worker text,
    p_batch_size integer,
    p_lease_seconds integer,
    p_now timestamptz default now()
)
    returns setof identity.message_outbox
    language sql
    volatile
    set search_path to ''
    as $$
    with picked as (
        select id
          from identity.message_outbox
         where (status = 'pending'::text and available_at <= p_now)
            or (status = 'publishing'::text and locked_until <= p_now)
         order by available_at asc, created_at asc
         limit greatest(p_batch_size, 0)
         for update skip locked
    )
    update identity.message_outbox as m
       set status = 'publishing'::text,
           locked_by = p_worker,
           locked_until = p_now + make_interval(secs => greatest(p_lease_seconds, 1)),
           attempts = m.attempts + 1,
           updated_at = p_now
      from picked
     where m.id = picked.id
    returning m.*;
$$;

create function identity.message_outbox_mark_published(
    p_id uuid,
    p_now timestamptz default now()
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update identity.message_outbox
       set status = 'published'::text,
           published_at = p_now,
           locked_until = null,
           locked_by = null,
           last_error = null,
           updated_at = p_now
     where id = p_id;
$$;

create function identity.message_outbox_fail(
    p_id uuid,
    p_error text,
    p_retry_at timestamptz,
    p_dead boolean default false,
    p_now timestamptz default now()
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update identity.message_outbox
       set status = case when p_dead then 'dead'::text else 'pending'::text end,
           available_at = coalesce(p_retry_at, p_now),
           locked_until = null,
           locked_by = null,
           last_error = p_error,
           updated_at = p_now
     where id = p_id;
$$;

create function identity.message_outbox_prune(
    p_before timestamptz,
    p_limit integer default 500
)
    returns integer
    language sql
    volatile
    set search_path to ''
    as $$
    with doomed as (
        select id
          from identity.message_outbox
         where status = 'published'::text
           and published_at < p_before
         order by published_at asc
         limit greatest(p_limit, 0)
         for update skip locked
    ), deleted as (
        delete from identity.message_outbox as m
         using doomed
         where m.id = doomed.id
        returning m.id
    )
    select count(*)::integer from deleted;
$$;

revoke execute on function identity.message_outbox_enqueue(uuid, text, text, text, text, jsonb, jsonb, timestamptz) from public;
grant execute on function identity.message_outbox_enqueue(uuid, text, text, text, text, jsonb, jsonb, timestamptz) to identity_app;
revoke execute on function identity.message_outbox_claim(text, integer, integer, timestamptz) from public;
grant execute on function identity.message_outbox_claim(text, integer, integer, timestamptz) to identity_app;
revoke execute on function identity.message_outbox_mark_published(uuid, timestamptz) from public;
grant execute on function identity.message_outbox_mark_published(uuid, timestamptz) to identity_app;
revoke execute on function identity.message_outbox_fail(uuid, text, timestamptz, boolean, timestamptz) from public;
grant execute on function identity.message_outbox_fail(uuid, text, timestamptz, boolean, timestamptz) to identity_app;
revoke execute on function identity.message_outbox_prune(timestamptz, integer) from public;
grant execute on function identity.message_outbox_prune(timestamptz, integer) to identity_app;

-- ---------------------------------------------------------------------------
-- Forced Row-Level Security & Grants for identity_app and identity_readonly
-- ---------------------------------------------------------------------------

alter table identity.identity_sessions enable row level security;
alter table identity.identity_sessions force row level security;
revoke all on table identity.identity_sessions from public;
grant select, insert, update, delete on table identity.identity_sessions to identity_app;
grant select on table identity.identity_sessions to identity_readonly;
create policy identity_sessions_identity_app_all on identity.identity_sessions for all to identity_app using (current_user = 'identity_app') with check (current_user = 'identity_app');
create policy identity_sessions_identity_readonly_select on identity.identity_sessions for select to identity_readonly using (current_user = 'identity_readonly');

alter table identity.identity_refresh_tokens enable row level security;
alter table identity.identity_refresh_tokens force row level security;
revoke all on table identity.identity_refresh_tokens from public;
grant select, insert, update, delete on table identity.identity_refresh_tokens to identity_app;
grant select on table identity.identity_refresh_tokens to identity_readonly;
create policy identity_refresh_tokens_identity_app_all on identity.identity_refresh_tokens for all to identity_app using (current_user = 'identity_app') with check (current_user = 'identity_app');
create policy identity_refresh_tokens_identity_readonly_select on identity.identity_refresh_tokens for select to identity_readonly using (current_user = 'identity_readonly');

alter table identity.identity_attempts enable row level security;
alter table identity.identity_attempts force row level security;
revoke all on table identity.identity_attempts from public;
grant select, insert, update, delete on table identity.identity_attempts to identity_app;
grant select on table identity.identity_attempts to identity_readonly;
create policy identity_attempts_identity_app_all on identity.identity_attempts for all to identity_app using (current_user = 'identity_app') with check (current_user = 'identity_app');
create policy identity_attempts_identity_readonly_select on identity.identity_attempts for select to identity_readonly using (current_user = 'identity_readonly');

alter table identity.identity_email_tokens enable row level security;
alter table identity.identity_email_tokens force row level security;
revoke all on table identity.identity_email_tokens from public;
grant select, insert, update, delete on table identity.identity_email_tokens to identity_app;
grant select on table identity.identity_email_tokens to identity_readonly;
create policy identity_email_tokens_identity_app_all on identity.identity_email_tokens for all to identity_app using (current_user = 'identity_app') with check (current_user = 'identity_app');
create policy identity_email_tokens_identity_readonly_select on identity.identity_email_tokens for select to identity_readonly using (current_user = 'identity_readonly');

alter table identity.profile_learners enable row level security;
alter table identity.profile_learners force row level security;
revoke all on table identity.profile_learners from public;
grant select, insert, update, delete on table identity.profile_learners to identity_app;
grant select on table identity.profile_learners to identity_readonly;
create policy profile_learners_identity_app_all on identity.profile_learners for all to identity_app using (current_user = 'identity_app') with check (current_user = 'identity_app');
create policy profile_learners_identity_readonly_select on identity.profile_learners for select to identity_readonly using (current_user = 'identity_readonly');

alter table identity.rate_windows enable row level security;
alter table identity.rate_windows force row level security;
revoke all on table identity.rate_windows from public;
grant select, insert, update, delete on table identity.rate_windows to identity_app;
grant select on table identity.rate_windows to identity_readonly;
create policy rate_windows_identity_app_all on identity.rate_windows for all to identity_app using (current_user = 'identity_app') with check (current_user = 'identity_app');
create policy rate_windows_identity_readonly_select on identity.rate_windows for select to identity_readonly using (current_user = 'identity_readonly');

alter table identity.http_security_rate_windows enable row level security;
alter table identity.http_security_rate_windows force row level security;
revoke all on table identity.http_security_rate_windows from public;
grant select, insert, update, delete on table identity.http_security_rate_windows to identity_app;
grant select on table identity.http_security_rate_windows to identity_readonly;
create policy http_security_rate_windows_identity_app_all on identity.http_security_rate_windows for all to identity_app using (current_user = 'identity_app') with check (current_user = 'identity_app');
create policy http_security_rate_windows_identity_readonly_select on identity.http_security_rate_windows for select to identity_readonly using (current_user = 'identity_readonly');

alter table identity.message_outbox enable row level security;
alter table identity.message_outbox force row level security;
revoke all on table identity.message_outbox from public;
grant select, insert, update, delete on table identity.message_outbox to identity_app;
grant select on table identity.message_outbox to identity_readonly;
create policy message_outbox_identity_app_all on identity.message_outbox for all to identity_app using (current_user = 'identity_app') with check (current_user = 'identity_app');
create policy message_outbox_identity_readonly_select on identity.message_outbox for select to identity_readonly using (current_user = 'identity_readonly');
