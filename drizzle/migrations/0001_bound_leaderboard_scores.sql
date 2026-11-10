ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_score_bounds CHECK (xp <= 10000 AND missions_done <= 50 AND challenges_done <= 50 AND badges <= 50),
  ADD CONSTRAINT profiles_progress_size CHECK (pg_column_size(progress) < 200000);