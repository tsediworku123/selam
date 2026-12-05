do $$
declare
  existing_report_count bigint;
begin
  select count(*) into existing_report_count
  from public.reportss;

  if existing_report_count > 1000000 then
    raise exception 'Cannot assign unique six-digit tracking codes to more than 1,000,000 reports';
  end if;
end;
$$;

alter table public.reportss
  add column tracking_code text;

with numbered_reports as (
  select
    id,
    (row_number() over (order by created_at, id) - 1)::text as code_number
  from public.reportss
)
update public.reportss as reports
set tracking_code = lpad(numbered_reports.code_number, 6, '0')
from numbered_reports
where reports.id = numbered_reports.id;

alter table public.reportss
  alter column tracking_code set not null,
  add constraint reportss_tracking_code_format
    check (tracking_code ~ '^[0-9]{6}$'),
  add constraint reportss_tracking_code_key unique (tracking_code);

notify pgrst, 'reload schema';
