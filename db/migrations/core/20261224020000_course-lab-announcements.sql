-- What learning last announced about the live lab of a lesson of a course (`learning.course-lab-published`): the hash of the content
-- decides whether an import or `cli course announce-labs` has news, and the revision orders the announcements for the consumers.
create table public.course_lab_announcements (
    id uuid primary key default gen_random_uuid(),
    course_id text not null,
    lesson_id text not null,
    revision integer not null,
    content_hash text,
    announced_at timestamptz not null,
    constraint course_lab_announcements_natural_key unique (course_id, lesson_id),
    constraint ck_course_lab_announcements_revision check (revision > 0),
    constraint ck_course_lab_announcements_hash check (content_hash is null or content_hash ~ '^[0-9a-f]{64}$')
);

alter table public.course_lab_announcements enable row level security;
alter table public.course_lab_announcements force row level security;

revoke all on table public.course_lab_announcements from public;
grant select, insert, update, delete on table public.course_lab_announcements to app_be;

create policy course_lab_announcements_app_be_all on public.course_lab_announcements
    for all to app_be using (current_user = 'app_be') with check (current_user = 'app_be');
