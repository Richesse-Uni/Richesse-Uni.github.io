-- Le Club des Productifs : schéma initial.
-- Ne jamais modifier ce fichier une fois appliqué : ajouter une nouvelle migration.

CREATE TABLE evenements (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                 text NOT NULL UNIQUE,
  titre                text NOT NULL,
  accroche             text NOT NULL DEFAULT '',
  description          text NOT NULL DEFAULT '',
  objectifs            text NOT NULL DEFAULT '',          -- un objectif par ligne
  type                 text NOT NULL DEFAULT 'masterclass'
                       CHECK (type IN ('masterclass','atelier','challenge','formation','autre')),
  visuel               text NOT NULL DEFAULT '',          -- /img/... ou /media/<id>
  format               text NOT NULL DEFAULT 'en_ligne'
                       CHECK (format IN ('en_ligne','presentiel','hybride')),
  lieu                 text NOT NULL DEFAULT '',
  debut                timestamptz,
  fin                  timestamptz,
  fuseau               text NOT NULL DEFAULT 'Europe/Paris',
  prix                 integer NOT NULL DEFAULT 0 CHECK (prix >= 0), -- plus petite unité de la devise
  devise               text NOT NULL DEFAULT 'EUR',
  capacite             integer CHECK (capacite IS NULL OR capacite > 0), -- NULL : illimité
  cloture_inscriptions timestamptz,
  lien_whatsapp        text NOT NULL DEFAULT '',          -- jamais envoyé sur une page publique
  demander_pays        boolean NOT NULL DEFAULT false,
  demander_difficulte  boolean NOT NULL DEFAULT false,
  choix_difficulte     text NOT NULL DEFAULT '',          -- un choix par ligne ; vide : réponse libre
  statut               text NOT NULL DEFAULT 'brouillon'
                       CHECK (statut IN ('brouillon','publie','cloture','archive')),
  premiere_publication timestamptz,
  cree_le              timestamptz NOT NULL DEFAULT now(),
  modifie_le           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE images (
  id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mime    text NOT NULL,
  contenu bytea NOT NULL,
  cree_le timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE inscriptions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evenement_id        uuid NOT NULL REFERENCES evenements(id) ON DELETE RESTRICT,
  reference           text NOT NULL UNIQUE,
  version_acces       integer NOT NULL DEFAULT 1,         -- l'augmenter invalide l'ancien lien privé
  prenom              text NOT NULL,
  nom                 text NOT NULL,
  telephone           text NOT NULL,                      -- format international E.164
  pays                text,
  difficulte          text,
  accord_actualites   boolean NOT NULL DEFAULT false,
  accord_actualites_le timestamptz,
  statut              text NOT NULL CHECK (statut IN ('en_attente','confirmee','annulee')),
  statut_paiement     text NOT NULL DEFAULT 'sans_objet'
                      CHECK (statut_paiement IN ('sans_objet','en_attente','paye','refuse','expire','rembourse')),
  montant             integer NOT NULL DEFAULT 0,
  devise              text NOT NULL DEFAULT 'EUR',
  reservation_jusqua  timestamptz,                        -- place tenue pendant le paiement
  tentative           integer NOT NULL DEFAULT 0,
  anonymisee_le       timestamptz,
  cree_le             timestamptz NOT NULL DEFAULT now(),
  confirmee_le        timestamptz,
  annulee_le          timestamptz,
  annulation_definitive boolean NOT NULL DEFAULT false,    -- annulée par l'administration : non reprenable
  UNIQUE (evenement_id, telephone)                        -- pas de doublon : événement + numéro normalisé
);
CREATE INDEX inscriptions_statut ON inscriptions (evenement_id, statut);
CREATE INDEX inscriptions_date   ON inscriptions (cree_le);

CREATE TABLE paiements (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inscription_id   uuid NOT NULL REFERENCES inscriptions(id) ON DELETE RESTRICT,
  tentative        integer NOT NULL,
  prestataire      text NOT NULL,
  session          text UNIQUE,                           -- identifiant chez le prestataire
  paiement_externe text,                                  -- identifiant de l'encaissement
  url              text,
  montant          integer NOT NULL,
  devise           text NOT NULL,
  statut           text NOT NULL DEFAULT 'en_attente'
                   CHECK (statut IN ('en_attente','paye','refuse','expire','rembourse')),
  rembourse        integer NOT NULL DEFAULT 0,
  a_traiter        text,                                  -- anomalie à régler par l'administration
  session_expire_le timestamptz NOT NULL,
  cree_le          timestamptz NOT NULL DEFAULT now(),
  encaisse_le      timestamptz,
  rembourse_le     timestamptz,
  UNIQUE (inscription_id, tentative)
);
CREATE INDEX paiements_externe ON paiements (paiement_externe);
CREATE INDEX paiements_encaisse ON paiements (encaisse_le);

CREATE TABLE notifications_paiement (                     -- une notification n'est traitée qu'une fois
  id      text PRIMARY KEY,
  type    text NOT NULL,
  recue_le timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE reglages (
  cle    text PRIMARY KEY,
  valeur text NOT NULL
);

CREATE TABLE sessions_admin (
  jeton_hache text PRIMARY KEY,
  empreinte   text NOT NULL,                              -- change avec le mot de passe
  cree_le     timestamptz NOT NULL DEFAULT now(),
  expire_le   timestamptz NOT NULL
);

CREATE TABLE limites (
  cle       text NOT NULL,
  fenetre   bigint NOT NULL,
  compte    integer NOT NULL DEFAULT 1,
  expire_le timestamptz NOT NULL,
  PRIMARY KEY (cle, fenetre)
);

CREATE TABLE journal (
  id     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quand  timestamptz NOT NULL DEFAULT now(),
  auteur text NOT NULL,
  action text NOT NULL,
  objet  uuid,
  detail text NOT NULL DEFAULT ''
);
CREATE INDEX journal_objet ON journal (objet, quand DESC);
