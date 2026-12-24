-- This database's own copy of the accounts identity announced as disabled (`identity.account-disabled`): the guard and the token lookups read
-- it on every request. A row is kept when the account stands again, so an older announcement that arrives late cannot disable it.
create table commerce.disabled_account_projections (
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

alter table commerce.disabled_account_projections enable row level security;
alter table commerce.disabled_account_projections force row level security;
revoke all on table commerce.disabled_account_projections from public;
grant select, insert, update, delete on table commerce.disabled_account_projections to commerce_app;
create policy disabled_account_projections_commerce_app_all on commerce.disabled_account_projections for all to commerce_app using (current_user = 'commerce_app') with check (current_user = 'commerce_app');
grant select on table commerce.disabled_account_projections to commerce_readonly;
create policy disabled_account_projections_commerce_readonly_select on commerce.disabled_account_projections for select to commerce_readonly using (current_user = 'commerce_readonly');

-- commerce consumes an event for the first time: the transactional `message_inbox` and its functions, the same as in the other databases.
create table commerce.message_inbox (
    id uuid primary key default gen_random_uuid(),
    consumer text not null,
    event_id uuid not null,
    topic text not null,
    payload jsonb not null default '{}'::jsonb,
    status text not null default 'processing',
    received_at timestamptz not null default now(),
    processed_at timestamptz,
    last_error text,
    constraint message_inbox_natural_key unique (consumer, event_id),
    constraint ck_message_inbox_status check (status = any (array['processing'::text, 'processed'::text, 'failed'::text])),
    constraint ck_message_inbox_payload check (jsonb_typeof(payload) = 'object'::text)
);

create index ix_message_inbox_processed on commerce.message_inbox (processed_at)
    where status = 'processed'::text;

create function commerce.message_inbox_claim(
    p_consumer text,
    p_event_id uuid,
    p_topic text,
    p_payload jsonb default '{}'::jsonb,
    p_now timestamptz default now()
)
    returns boolean
    language sql
    volatile
    set search_path to ''
    as $$
    with inserted as (
        insert into commerce.message_inbox (consumer, event_id, topic, payload, received_at)
        values (p_consumer, p_event_id, p_topic, coalesce(p_payload, '{}'::jsonb), coalesce(p_now, now()))
        on conflict (consumer, event_id) do nothing
        returning id
    )
    select exists(select 1 from inserted);
$$;

create function commerce.message_inbox_complete(
    p_consumer text,
    p_event_id uuid,
    p_now timestamptz default now()
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update commerce.message_inbox
       set status = 'processed'::text,
           processed_at = p_now,
           last_error = null
     where consumer = p_consumer
       and event_id = p_event_id;
$$;

create function commerce.message_inbox_fail(
    p_consumer text,
    p_event_id uuid,
    p_error text
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update commerce.message_inbox
       set status = 'failed'::text,
           last_error = p_error
     where consumer = p_consumer
       and event_id = p_event_id;
$$;

revoke execute on function commerce.message_inbox_claim(text, uuid, text, jsonb, timestamptz) from public;
grant execute on function commerce.message_inbox_claim(text, uuid, text, jsonb, timestamptz) to commerce_app;
revoke execute on function commerce.message_inbox_complete(text, uuid, timestamptz) from public;
grant execute on function commerce.message_inbox_complete(text, uuid, timestamptz) to commerce_app;
revoke execute on function commerce.message_inbox_fail(text, uuid, text) from public;
grant execute on function commerce.message_inbox_fail(text, uuid, text) to commerce_app;

alter table commerce.message_inbox enable row level security;
alter table commerce.message_inbox force row level security;
revoke all on table commerce.message_inbox from public;
grant select, insert, update, delete on table commerce.message_inbox to commerce_app;
grant select on table commerce.message_inbox to commerce_readonly;
create policy message_inbox_commerce_app_all on commerce.message_inbox for all to commerce_app using (current_user = 'commerce_app') with check (current_user = 'commerce_app');
create policy message_inbox_commerce_readonly_select on commerce.message_inbox for select to commerce_readonly using (current_user = 'commerce_readonly');
