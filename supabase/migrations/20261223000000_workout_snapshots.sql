create table public.workout_snapshots (
    user_id uuid primary key references auth.users (id) on delete cascade,
    revision integer not null check (revision > 0),
    data jsonb not null check (
        jsonb_typeof(data) = 'object'
        and data ?& array['active', 'current', 'history']
        and jsonb_typeof(data->'active') = 'boolean'
        and jsonb_typeof(data->'current') = 'array'
        and jsonb_typeof(data->'history') = 'array'
    )
);

alter table public.workout_snapshots enable row level security;

revoke all on table public.workout_snapshots from public, anon, authenticated;
grant select, insert, update on table public.workout_snapshots to authenticated;

create policy "Read own workout snapshot"
    on public.workout_snapshots for select to authenticated
    using ((select auth.uid()) = user_id);

create policy "Create own workout snapshot"
    on public.workout_snapshots for insert to authenticated
    with check ((select auth.uid()) = user_id);

create policy "Update own workout snapshot"
    on public.workout_snapshots for update to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);
