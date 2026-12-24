-- Which of some accounts still stand: one call for a list, so a screen that names people never asks account by account.
-- Additive: one SECURITY DEFINER door beside be_auth_user_by_id; it answers ids only, never a profile key or an address.

CREATE FUNCTION public.be_auth_live_accounts(p_users uuid[])
    RETURNS TABLE(id uuid)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select u.id from auth.users u
   where u.id = any(p_users)
     and u.deleted_at is null
     and (u.banned_until is null or u.banned_until <= now());
$$;

REVOKE EXECUTE ON FUNCTION public.be_auth_live_accounts(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.be_auth_live_accounts(uuid[]) TO app_be;
