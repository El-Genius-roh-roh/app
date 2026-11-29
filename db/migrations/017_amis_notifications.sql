-- Amis (D56) et notifications (D57).
SET search_path TO revision_app;

-- lien d'invitation personnel : /ami/<code_ami>
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS code_ami text UNIQUE;
-- préférences de notifications
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS notif_rappel boolean NOT NULL DEFAULT true;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS notif_exploits boolean NOT NULL DEFAULT true;

-- une ligne par paire de joueurs : demande en attente, puis acceptée
CREATE TABLE IF NOT EXISTS amities (
  demandeur uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  destinataire uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  statut text NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'acceptee')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (demandeur, destinataire),
  CHECK (demandeur <> destinataire)
);
CREATE UNIQUE INDEX IF NOT EXISTS amities_paire ON amities (LEAST(demandeur, destinataire), GREATEST(demandeur, destinataire));
CREATE INDEX IF NOT EXISTS amities_destinataire ON amities (destinataire);

-- abonnements aux notifications (un par navigateur / téléphone)
CREATE TABLE IF NOT EXISTS push_abonnements (
  endpoint text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_abonnements_user ON push_abonnements (user_id);

-- notifications déjà envoyées (jamais deux fois la même : rappel du jour, exploit d'une partie…)
CREATE TABLE IF NOT EXISTS notifications_envoyees (
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  cle text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, cle)
);
