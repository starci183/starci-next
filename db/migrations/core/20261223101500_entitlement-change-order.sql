-- The commerce instant of the entitlement change each projected row holds, so an older event that arrives late never overwrites a
-- later one. Null for the rows written before this column; the next event of the learner fills it.
alter table public.learner_entitlement_projections add column source_changed_at timestamptz;
