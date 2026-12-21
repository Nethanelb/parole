-- The edge functions use the service role. Newer Supabase projects no longer grant it rights on
-- tables made by SQL, so reading and writing reports failed with "permission denied for table
-- reports" (42501). The functions read, insert and mark reports read; nothing deletes.
grant select, insert, update on public.reports to service_role;
grant usage, select on all sequences in schema public to service_role;
