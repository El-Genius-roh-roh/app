SET search_path TO revision_app;
-- D46 : chat de groupe. type 'texte' = message d'un joueur ; 'activite' = message automatique quand un joueur
-- termine un quiz d'une matière (data : matière, jour, bonnes réponses, temps, gemmes, retard).
CREATE TABLE IF NOT EXISTS group_messages (
  id bigserial PRIMARY KEY,
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  type text NOT NULL CHECK (type IN ('texte','activite')),
  texte text NOT NULL DEFAULT '',
  data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_group_messages_group ON group_messages(group_id, id);
