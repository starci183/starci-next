-- What identity last announced about an account that is or was disabled (`identity.account-disabled`): a run of
-- `cli account announce-disabled` compares the accounts with it, and the revision orders the announcements for the consumers.
create table identity.account_disabled_announcements (
    account_id uuid not null,
    revision integer not null,
    disabled boolean not null,
    disabled_until timestamptz,
    announced_at timestamptz not null,
    constraint account_disabled_announcements_pkey primary key (account_id),
    constraint ck_account_disabled_announcements_revision check (revision > 0)
);

create index account_disabled_announcements_disabled_idx on identity.account_disabled_announcements (announced_at) where disabled;

alter table identity.account_disabled_announcements enable row level security;
alter table identity.account_disabled_announcements force row level security;
revoke all on table identity.account_disabled_announcements from public;
grant select, insert, update, delete on table identity.account_disabled_announcements to identity_app;
grant select on table identity.account_disabled_announcements to identity_readonly;
create policy account_disabled_announcements_identity_app_all on identity.account_disabled_announcements for all to identity_app using (current_user = 'identity_app') with check (current_user = 'identity_app');
create policy account_disabled_announcements_identity_readonly_select on identity.account_disabled_announcements for select to identity_readonly using (current_user = 'identity_readonly');
