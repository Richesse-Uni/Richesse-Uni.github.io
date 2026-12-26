// Les quatre événements cités dans le cahier des charges : dates, tarifs et textes sont des propositions à valider.
import { creer, changerStatut, parSlug } from './evenements.mjs';
import { depuisChampDate } from './outils.mjs';
import { requete, une } from './bd.mjs';
import { config } from './config.mjs';

const d = (t) => depuisChampDate(t, 'Europe/Paris');
const commun = { fuseau: 'Europe/Paris', devise: 'EUR', format: 'en_ligne', lieu: '', cloture_inscriptions: null, demander_pays: false, demander_difficulte: false, choix_difficulte: '', lien_whatsapp: 'https://chat.whatsapp.com/ExempleARemplacer' };
export const EXEMPLES = [
  { ...commun, slug: 'planification-2027', titre: 'Planifier son année 2027', type: 'masterclass', visuel: '/img/planification-2027.jpg', prix: 0, capacite: 100, debut: d('2027-01-16T19:00'), fin: d('2027-01-16T20:30'),
    accroche: 'Une soirée pour poser vos priorités de l’année et les inscrire dans votre agenda.', demander_difficulte: true, choix_difficulte: 'Je me disperse\nJe manque de temps\nJe commence sans finir\nJe n’arrive pas à me reposer',
    description: 'Les bonnes résolutions tiennent rarement jusqu’en février. Un plan simple, relié à votre agenda, tient beaucoup mieux.\n\nPendant cette masterclass en direct, vous construisez le vôtre pas à pas, avec un temps de questions à la fin.\n\nÀ prévoir :\n\n- votre agenda, papier ou numérique\n- une feuille et un stylo\n- une heure et demie sans interruption',
    objectifs: 'Trois priorités claires pour l’année\nUn premier trimestre découpé en étapes\nUn rendez-vous hebdomadaire avec vous-même pour suivre le plan' },
  { ...commun, slug: 'gestion-du-temps', titre: 'Gérer son temps sans s’épuiser', type: 'atelier', visuel: '/img/gestion-du-temps.jpg', prix: 1500, capacite: 25, debut: d('2027-01-23T10:00'), fin: d('2027-01-23T12:00'),
    accroche: 'Un atelier en petit groupe pour reconstruire une semaine réaliste.',
    description: 'Vous repartez de votre vraie semaine : ce qui vous prend du temps, ce qui compte, ce qui peut attendre.\n\nEn petit groupe, chacun travaille sur son propre planning et reçoit des retours.',
    objectifs: 'Repérer ce qui consomme votre temps\nBâtir une semaine type qui laisse de l’air\nSavoir dire non sans culpabiliser' },
  { ...commun, slug: 'challenge-21-jours', titre: 'Challenge 21 jours', type: 'challenge', visuel: '/img/challenge-21-jours.jpg', prix: 1000, capacite: 60, debut: d('2027-02-01T07:00'), fin: d('2027-02-21T20:00'),
    accroche: 'Une petite action par jour, ensemble, pour installer une habitude.', demander_pays: true,
    description: 'Chaque matin, une action courte est envoyée dans le groupe WhatsApp. Chaque soir, vous indiquez si elle est faite.\n\nLe groupe sert à tenir : on avance ensemble, et on reprend après un jour manqué.',
    objectifs: 'Installer une habitude choisie par vous\nSuivre vos progrès jour après jour\nVous appuyer sur l’élan du groupe' },
  { ...commun, slug: 'productivite-et-repos', titre: 'Productivité et repos', type: 'formation', visuel: '/img/productivite-et-repos.jpg', prix: 2500, capacite: 20, format: 'presentiel', lieu: 'Lieu à confirmer', debut: d('2027-02-27T14:00'), fin: d('2027-02-27T17:00'),
    accroche: 'Apprendre à récupérer pour travailler mieux.',
    description: 'Le repos est souvent ce qui reste quand tout est fini, donc jamais. Cette formation lui donne une place dans l’emploi du temps.\n\nUn après-midi pour comprendre vos rythmes et préparer des semaines tenables.',
    objectifs: 'Reconnaître les signes de fatigue\nPlacer de vrais temps de repos dans la semaine\nFinir vos journées à l’heure choisie' },
];
export async function creerExemples(publier = false) {
  for (const e of EXEMPLES) {
    if (await parSlug(e.slug)) continue;
    const c = await creer(e);
    const r = publier ? await changerStatut(c.id, 'publier') : {};
    console.log(`${e.slug} : ${r.erreur ?? r.statut ?? 'brouillon'}`);
  }
}

/** Site de démonstration (paiements simulés) : les exemples sont publiés une seule fois, même s'ils sont supprimés ensuite. */
export async function preparerDemonstration() {
  if (config().prestataire !== 'simulation') return false;
  if (!await une(`INSERT INTO reglages (cle, valeur) VALUES ('demo_exemples', 'oui') ON CONFLICT DO NOTHING RETURNING cle`)) return false;
  try { await creerExemples(true); return true; } catch (e) {
    await requete(`DELETE FROM reglages WHERE cle = 'demo_exemples'`); // nouvel essai à la prochaine visite
    throw e;
  }
}
