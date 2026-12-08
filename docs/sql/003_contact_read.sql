-- Lets signed-in users read the public contact details (shown in Help and contact).
drop policy if exists lc_contact_read on public.app_settings;
create policy lc_contact_read on public.app_settings for select to authenticated using (key = 'contact');
