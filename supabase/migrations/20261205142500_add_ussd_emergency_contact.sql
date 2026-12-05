alter table public.reportss
  add column contact_phone text,
  add constraint reportss_contact_phone_format
    check (contact_phone is null or contact_phone ~ '^\+?[0-9]{7,15}$'),
  add constraint reportss_emergency_contact_required
    check (
      source <> 'USSD'
      or category <> 'SOS EMERGENCY'
      or contact_phone is not null
    );

grant select (contact_phone) on public.reportss to authenticated;

do $$
declare
  source_category_constraint text;
begin
  select constraint_row.conname
  into source_category_constraint
  from pg_constraint as constraint_row
  join pg_class as table_row
    on table_row.oid = constraint_row.conrelid
  join pg_namespace as schema_row
    on schema_row.oid = table_row.relnamespace
  where schema_row.nspname = 'public'
    and table_row.relname = 'reportss'
    and constraint_row.contype = 'c'
    and pg_get_constraintdef(constraint_row.oid) like '%Flash SOS%'
    and pg_get_constraintdef(constraint_row.oid) like '%SOS EMERGENCY%'
    and pg_get_constraintdef(constraint_row.oid) like '%source%'
  limit 1;

  if source_category_constraint is null then
    raise exception 'Could not find the report source/category constraint';
  end if;

  execute format(
    'alter table public.reportss drop constraint %I',
    source_category_constraint
  );
end;
$$;

alter table public.reportss
  add constraint reportss_source_category_check
    check (
      (source = 'Flash SOS' and category = 'SOS EMERGENCY')
      or (
        source = 'USSD'
        and category in (
          'Physical violence',
          'Harassment / Online abuse',
          'Early / Forced marriage',
          'Other',
          'SOS EMERGENCY'
        )
      )
    );

notify pgrst, 'reload schema';
