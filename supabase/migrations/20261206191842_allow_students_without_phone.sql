-- Keep format validation for any supplied phone number.
alter table public.profiles
  alter column phone_number drop not null,
  add constraint profiles_phone_required_for_non_students
    check (role = 'student' or phone_number is not null);
