alter table public.reportss
  add column region text,
  add column city text,
  add constraint reportss_region_length
    check (region is null or char_length(region) between 1 and 100),
  add constraint reportss_city_length
    check (city is null or char_length(city) between 1 and 100),
  add constraint reportss_region_city_pair
    check ((region is null) = (city is null));

update public.reportss
set
  region = btrim(split_part(location, ' / ', 1)),
  city = btrim(split_part(location, ' / ', 2))
where source = 'USSD'
  and location like '% / %'
  and char_length(btrim(split_part(location, ' / ', 1))) between 1 and 100
  and char_length(btrim(split_part(location, ' / ', 2))) between 1 and 100;

grant select (region, city) on public.reportss to authenticated;

notify pgrst, 'reload schema';
