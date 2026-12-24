-- Forward migration for the `identity` database (`schema: identity`, roles: `identity_app`, `identity_readonly`).
-- Adds the transactional `message_inbox` and its functions, the same as in the other databases: identity-worker consumes events for the
-- first time, and a consumer claims each event once here before it acts on it.

create table identity.message_inbox (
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

create index ix_message_inbox_processed on identity.message_inbox (processed_at)
    where status = 'processed'::text;

create function identity.message_inbox_claim(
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
        insert into identity.message_inbox (consumer, event_id, topic, payload, received_at)
        values (p_consumer, p_event_id, p_topic, coalesce(p_payload, '{}'::jsonb), coalesce(p_now, now()))
        on conflict (consumer, event_id) do nothing
        returning id
    )
    select exists(select 1 from inserted);
$$;

create function identity.message_inbox_complete(
    p_consumer text,
    p_event_id uuid,
    p_now timestamptz default now()
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update identity.message_inbox
       set status = 'processed'::text,
           processed_at = p_now,
           last_error = null
     where consumer = p_consumer
       and event_id = p_event_id;
$$;

create function identity.message_inbox_fail(
    p_consumer text,
    p_event_id uuid,
    p_error text
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update identity.message_inbox
       set status = 'failed'::text,
           last_error = p_error
     where consumer = p_consumer
       and event_id = p_event_id;
$$;

revoke execute on function identity.message_inbox_claim(text, uuid, text, jsonb, timestamptz) from public;
grant execute on function identity.message_inbox_claim(text, uuid, text, jsonb, timestamptz) to identity_app;
revoke execute on function identity.message_inbox_complete(text, uuid, timestamptz) from public;
grant execute on function identity.message_inbox_complete(text, uuid, timestamptz) to identity_app;
revoke execute on function identity.message_inbox_fail(text, uuid, text) from public;
grant execute on function identity.message_inbox_fail(text, uuid, text) to identity_app;

alter table identity.message_inbox enable row level security;
alter table identity.message_inbox force row level security;
revoke all on table identity.message_inbox from public;
grant select, insert, update, delete on table identity.message_inbox to identity_app;
grant select on table identity.message_inbox to identity_readonly;
create policy message_inbox_identity_app_all on identity.message_inbox for all to identity_app using (current_user = 'identity_app') with check (current_user = 'identity_app');
create policy message_inbox_identity_readonly_select on identity.message_inbox for select to identity_readonly using (current_user = 'identity_readonly');
