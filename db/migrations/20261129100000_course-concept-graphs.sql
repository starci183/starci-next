-- Essentials concept graph (owner 2026-11-29): the one concept graph record of the seed standard (set essentials-concept-graph, key
-- essentials) the catalog draws as a bubble roadmap, as versioned json rows, the same shape as course_courses. All additive.
-- Idempotent: a second run finds the table and changes nothing.

-- One version of the graph record: the label is the head of the content hash, a changed record is a new version that supersedes the live one.
create table if not exists public.course_concept_graphs (
    id uuid primary key default gen_random_uuid(),
    graph_id text not null,
    version text not null,
    content_hash text not null,
    record jsonb not null,
    published boolean not null default true,
    created_at timestamptz not null,
    constraint course_concept_graphs_natural_key unique (graph_id, version),
    constraint ck_course_concept_graphs_hash check (content_hash ~ '^[0-9a-f]{64}$')
);

-- At most one live version per graph.
create unique index if not exists ux_course_concept_graphs_published on public.course_concept_graphs (graph_id) where published;

alter table public.course_concept_graphs enable row level security;
alter table public.course_concept_graphs force row level security;

revoke all on table public.course_concept_graphs from public;
grant select, insert, update, delete on table public.course_concept_graphs to app_be;

drop policy if exists course_concept_graphs_app_be_all on public.course_concept_graphs;
create policy course_concept_graphs_app_be_all on public.course_concept_graphs
    for all to app_be using (current_user = 'app_be') with check (current_user = 'app_be');
