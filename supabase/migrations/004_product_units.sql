-- Keep each package in its original unit. A bare bag or box is ambiguous.
alter table agro.quotes
  drop constraint quotes_unit_check,
  add constraint quotes_unit_check check (
    unit in ('un','dz','kg','l','t','sc50','sc60','cx20','cx22','arroba15','cab')
  );
