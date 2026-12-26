// Crée les événements d'exemple, en brouillon. « --publies » les met en ligne, pour une démonstration.
import { creerExemples } from '../src/exemples.mjs';
import { obtenirBassin } from '../src/bd.mjs';
export { creerExemples };

if (process.argv[1] === new URL(import.meta.url).pathname) { await creerExemples(process.argv.includes('--publies')); await obtenirBassin().end(); }
