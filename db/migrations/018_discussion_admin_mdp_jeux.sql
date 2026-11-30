-- (tables « discussion_* » : « group_messages » existe déjà en base, laissée par l'ancien chat retiré, D53)
-- Discussion de groupe (D60), mots de passe (D61), exclusion par l'admin (D62), choix des mini-jeux (D63).
SET search_path TO revision_app;

-- mot de passe (hachage scrypt : « sel:hachage » en hexadécimal), null tant qu'il n'est pas choisi
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS mot_de_passe text;

-- discussion du groupe : messages texte ou partage de résultats du jour (type 'score', données dans `donnees`)
CREATE TABLE IF NOT EXISTS discussion_messages (
  id bigserial PRIMARY KEY,
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'texte' CHECK (type IN ('texte', 'score')),
  texte text NOT NULL DEFAULT '',
  donnees jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS discussion_messages_par_groupe ON discussion_messages (group_id, id DESC);

-- réactions (un emoji donné une fois par joueur et par message)
CREATE TABLE IF NOT EXISTS discussion_reactions (
  message_id bigint NOT NULL REFERENCES discussion_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  emoji text NOT NULL,
  PRIMARY KEY (message_id, user_id, emoji)
);

-- joueurs exclus par l'admin : ne peuvent plus revenir avec le code d'invitation
CREATE TABLE IF NOT EXISTS group_bans (
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);

-- mini-jeux du roulement d'une matière, avec l'historique des changements (à partir de quelle date de jeu)
CREATE TABLE IF NOT EXISTS subject_jeux (
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  depuis date NOT NULL,
  jeux text[] NOT NULL CHECK (cardinality(jeux) >= 1),
  PRIMARY KEY (subject_id, depuis)
);
