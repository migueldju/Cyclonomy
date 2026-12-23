-- =====================================================================================
-- 0056 · Fuera los campeones: la app ya no los muestra ni se cargan. Se quitan las funciones; los títulos guardados
--        en rider_title se conservan.
-- =====================================================================================

drop function if exists public.admin_titles();
drop function if exists public.admin_set_title(text, text, text, bigint);
drop function if exists public.get_current_titles();
drop function if exists public.current_titles();
alter table public.rider_title drop column if exists manual;
