-- New accounts get a clearly fake example: pand "Demo", student "Jan Jansen", in the current school year.
-- Also renames the earlier demo rows (Vincent Grobben / KotStart Demo Pand) in existing accounts.

create or replace function public.create_default_property_for_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_property_id uuid;
  v_room_id uuid;
  v_student_id uuid;
  v_start int := extract(year from now())::int - case when extract(month from now()) >= 9 then 0 else 1 end;
  v_year text := v_start || '–' || (v_start + 1);
begin
  insert into public.properties (owner_id, name, street, number, postal_code, city, indexation_enabled)
  values (new.id, 'Demo', 'Voorbeeldstraat', '1', '9000', 'Gent', true)
  returning id into v_property_id;

  insert into public.rooms (
    property_id, room_number, room_type, monthly_rent, student_tax, fixed_costs, deposit, base_rent, base_rent_year
  )
  values
    (v_property_id, '101', 'single', 450, 12, 95, 900, 450, 2024),
    (v_property_id, '102', 'single', 450, 12, 95, 900, 450, 2024),
    (v_property_id, '201', 'studio', 620, 12, 120, 1240, 620, 2024),
    (v_property_id, '202', 'single', 475, 12, 95, 950, 475, 2024);

  insert into public.students (
    owner_id, first_name, last_name, email, phone, date_of_birth,
    institution, faculty, student_number,
    residence_street, residence_number, residence_postal_code, residence_city
  )
  values (
    new.id, 'Jan', 'Jansen', 'jan.jansen@example.com', '0470 00 00 00', '2005-01-01',
    'Hogeschool Gent (HoGent)', 'Bedrijfsmanagement', 'DEMO-001',
    'Voorbeeldstraat', '1', '9000', 'Gent'
  )
  returning id into v_student_id;

  select id into v_room_id from public.rooms where property_id = v_property_id order by room_number limit 1;

  insert into public.contracts (room_id, school_year, student_id, status, monthly_rent, fixed_costs, student_tax)
  values (v_room_id, v_year, v_student_id, 'sent', 450, 95, 12);

  insert into public.school_years (owner_id, label) values (new.id, v_year) on conflict do nothing;

  return new;
end;
$$;

update public.students
set first_name = 'Jan', last_name = 'Jansen', email = 'jan.jansen@example.com',
    residence_street = 'Voorbeeldstraat'
where email in ('vincent.grobben@example.com', 'jan.jans@example.com') and student_number = 'DEMO-001';

update public.properties set name = 'Demo' where name = 'KotStart Demo Pand';
