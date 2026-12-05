-- =============================================================================
-- Explicit API grants. Newer Supabase projects can be created with "automatically
-- expose new tables" turned off, in which case anon/authenticated have no table
-- privileges and the site can't read anything. Row Level Security (migration 3)
-- still decides which ROWS each role can see; these grants only open the door.
-- =============================================================================
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

-- Re-apply function restrictions from migration 2.
revoke execute on function public._order_by_token(text, text) from public, anon, authenticated;
revoke execute on function public.release_expired_holds() from public, anon;
revoke execute on function public.breeder_acknowledge_payment(uuid) from public, anon;
revoke execute on function public.confirm_payment(uuid, numeric, text) from public, anon;
revoke execute on function public.set_order_status(uuid, public.order_status, text) from public, anon;
revoke execute on function public.record_commission_payment(uuid, uuid[], text, text, text, date) from public, anon;
revoke execute on function public.admin_dashboard_stats() from public, anon;
revoke execute on function public.breeder_sales_summary() from public, anon;
