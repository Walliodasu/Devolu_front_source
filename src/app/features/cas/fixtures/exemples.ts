import { SimulationRequest } from '../cas.types';
import cas01 from './cas/01-socle.json';
import cas02 from './cas/02-separation-de-biens.json';
import cas03 from './cas/03-representation-une-souche.json';
import cas04 from './cas/04-representation-deux-niveaux.json';
import cas05 from './cas/05-donation-12-ans.json';
import cas06 from './cas/06-donation-16-ans.json';
import cas09 from './cas/09-assurance-vie-eclatee.json';
import cas10 from './cas/10-demembrement-67-ans.json';
import cas12 from './cas/12-bel-enfant.json';
import { transformerCasReference } from './transformer';

/**
 * Les neuf cas de référence du backend, offerts en un clic depuis l'écran de saisie.
 *
 * Ils existaient déjà en fixtures de test (`fixtures/cas/*.json`, transformés par
 * `transformer.ts`) mais rien dans l'interface ne les appelait. Or pour une démonstration, c'est le
 * meilleur rapport valeur/effort du lot : on montre l'outil sur un cas réel, vérifié à la main
 * contre le Code civil et le CGI, sans rien saisir. Les cas 03 et 04 montrent la représentation,
 * le 12 un bel-enfant, le 10 un démembrement, le 09 une assurance-vie éclatée.
 *
 * Les `requete`/`prenoms` sont des fonctions et non des valeurs : le fichier est importé par
 * l'écran de saisie, qui est chargé paresseusement, et transformer neuf cas au moment de l'import
 * ferait payer ce travail à chaque ouverture de l'écran, y compris quand personne ne charge
 * d'exemple.
 */
export interface Exemple {
  readonly id: string;
  readonly libelle: string;
  readonly requete: () => SimulationRequest;
  readonly prenoms: () => Readonly<Record<string, string>>;
}

/**
 * Les `ref` des cas de référence sont déjà des prénoms en minuscules (`paul`, `claire`, `alice`) —
 * une capitalisation suffit à les rendre présentables. Ce n'est vrai que de ces fixtures, écrites à
 * la main : une `ref` produite par `ref.factory.ts` (`p1`, `p2`) n'a jamais de prénom caché
 * dedans, et n'en aura jamais (décision D5).
 */
function prenomsDepuis(requete: SimulationRequest): Readonly<Record<string, string>> {
  const prenoms: Record<string, string> = {};
  for (const personne of requete.famille.personnes) {
    prenoms[personne.ref] = personne.ref.charAt(0).toUpperCase() + personne.ref.slice(1);
  }
  return prenoms;
}

function exemple(id: string, libelle: string, brut: unknown): Exemple {
  const construire = () => transformerCasReference(brut as never);
  return {
    id,
    libelle,
    requete: construire,
    prenoms: () => prenomsDepuis(construire()),
  };
}

export const EXEMPLES: readonly Exemple[] = [
  exemple('01', 'Conjoint et deux enfants communs', cas01),
  exemple('02', 'Conjoint en séparation de biens', cas02),
  exemple('03', 'Représentation — une souche', cas03),
  exemple('04', 'Représentation — deux niveaux', cas04),
  exemple('05', 'Donation de moins de quinze ans', cas05),
  exemple('06', 'Donation de plus de quinze ans', cas06),
  exemple('09', 'Assurance-vie, primes avant et après 70 ans', cas09),
  exemple('10', 'Bien démembré, usufruitier de 67 ans', cas10),
  exemple('12', 'Bel-enfant (enfant du conjoint seul)', cas12),
];
