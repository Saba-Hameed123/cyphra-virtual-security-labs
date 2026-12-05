DROP POLICY "Leaderboard names and scores are public" ON public.profiles;
CREATE POLICY "Players read only their own saved profile" ON public.profiles FOR SELECT TO authenticated USING ((SELECT auth.uid()) = id);
REVOKE SELECT ON public.profiles FROM anon;
GRANT SELECT ON public.profiles TO authenticated;
CREATE FUNCTION public.public_leaderboard()
RETURNS TABLE (id uuid, display_name text, xp integer, missions_done integer, challenges_done integer, badges integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT p.id, p.display_name, p.xp, p.missions_done, p.challenges_done, p.badges
  FROM public.profiles AS p
  ORDER BY p.xp DESC, p.id
  LIMIT 200
$$;
REVOKE ALL ON FUNCTION public.public_leaderboard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_leaderboard() TO anon, authenticated, service_role;
COMMENT ON FUNCTION public.public_leaderboard() IS 'Intentional public read of leaderboard fields only. Fixed projection excludes saved progress and personal contact data; no caller-controlled arguments or dynamic SQL.';