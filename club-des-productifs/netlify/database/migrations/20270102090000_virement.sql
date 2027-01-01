-- Virement (Wero ou RIB) : la personne signale son envoi, l'administration confirme la réception.
ALTER TABLE paiements ADD COLUMN annonce_le timestamptz;
CREATE INDEX paiements_virement ON paiements (prestataire, statut) WHERE prestataire = 'virement';
