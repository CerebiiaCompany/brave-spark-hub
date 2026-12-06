CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Participante',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users can read profiles" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING ((select auth.uid()) = id) WITH CHECK ((select auth.uid()) = id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    NEW.id,
    left(coalesce(
      nullif(trim(NEW.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(NEW.raw_user_meta_data->>'name'), ''),
      nullif(split_part(coalesce(NEW.email, ''), '@', 1), ''),
      'Participante'), 60)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.chess_tournaments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  size integer NOT NULL CHECK (size IN (4, 8)),
  status text NOT NULL DEFAULT 'inscripcion' CHECK (status IN ('inscripcion', 'grupos', 'semifinal', 'final', 'terminado')),
  created_by uuid NOT NULL,
  champion_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz
);
CREATE INDEX chess_tournaments_status_idx ON public.chess_tournaments (status, created_at DESC);
GRANT SELECT ON public.chess_tournaments TO authenticated;
GRANT ALL ON public.chess_tournaments TO service_role;
ALTER TABLE public.chess_tournaments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users can read tournaments" ON public.chess_tournaments FOR SELECT TO authenticated USING (true);

CREATE TABLE public.chess_entries (
  tournament_id uuid NOT NULL REFERENCES public.chess_tournaments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  grp text,
  seed integer,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tournament_id, user_id)
);
CREATE INDEX chess_entries_user_id_idx ON public.chess_entries (user_id);
GRANT SELECT ON public.chess_entries TO authenticated;
GRANT ALL ON public.chess_entries TO service_role;
ALTER TABLE public.chess_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users can read entries" ON public.chess_entries FOR SELECT TO authenticated USING (true);

CREATE TABLE public.chess_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.chess_tournaments(id) ON DELETE CASCADE,
  phase text NOT NULL CHECK (phase IN ('grupos', 'semifinal', 'final')),
  grp text,
  round integer NOT NULL DEFAULT 1,
  slot integer NOT NULL,
  white_id uuid NOT NULL,
  black_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'en_juego', 'terminada')),
  result text CHECK (result IN ('1-0', '0-1', '1/2-1/2')),
  reason text,
  fen text NOT NULL DEFAULT 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  moves text[] NOT NULL DEFAULT '{}',
  ply integer NOT NULL DEFAULT 0,
  last_from text,
  last_to text,
  white_ms integer NOT NULL DEFAULT 600000,
  black_ms integer NOT NULL DEFAULT 600000,
  turn_started_at timestamptz,
  white_ready_at timestamptz,
  black_ready_at timestamptz,
  draw_offer_by uuid,
  finished_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tournament_id, phase, slot)
);
CREATE INDEX chess_matches_tournament_id_idx ON public.chess_matches (tournament_id);
CREATE INDEX chess_matches_white_id_idx ON public.chess_matches (white_id);
CREATE INDEX chess_matches_black_id_idx ON public.chess_matches (black_id);
GRANT SELECT ON public.chess_matches TO authenticated;
GRANT ALL ON public.chess_matches TO service_role;
ALTER TABLE public.chess_matches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users can read matches" ON public.chess_matches FOR SELECT TO authenticated USING (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.chess_tournaments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chess_entries;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chess_matches;