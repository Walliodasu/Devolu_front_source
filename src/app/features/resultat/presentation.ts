import { HeritierDevolutionOut } from './resultat.types';

/**
 * La traduction des codes de l'API en français, pour l'écran de résultat — en un seul endroit.
 *
 * Avant ce fichier, l'écran affichait tels quels les codes que renvoie le backend : un titre
 * « Dévolution civile — quart_pp », une colonne « lien : enfant » pour un arrière-petit-enfant
 * venant par représentation. Ces codes sont un contrat technique stable (ils sont vérifiés en CI
 * via `openapi.d.ts`) : c'est à l'écran de les traduire, pas à l'API de changer.
 *
 * Un code inconnu n'est jamais masqué : il retombe sur lui-même, lisible, plutôt que de disparaître.
 */

const LIENS: Readonly<Record<string, string>> = {
  enfant: 'Enfant',
  conjoint: 'Conjoint survivant',
  partenaire_pacs: 'Partenaire de Pacs',
  frere_soeur: 'Frère ou sœur',
  neveu_niece: 'Neveu ou nièce',
  parent_eloigne: 'Parent jusqu’au 4e degré',
  autre: 'Sans lien de parenté',
};

const VARIANTES: Readonly<Record<string, string>> = {
  quart_pp: 'Le conjoint recueille ¼ en pleine propriété',
  usufruit_total: 'Le conjoint recueille l’usufruit de la totalité',
  sans_objet: 'Dévolution légale',
};

const DEMEMBREMENTS: Readonly<Record<string, string>> = {
  aucun: 'en pleine propriété',
  pleine_propriete: 'en pleine propriété',
  nue_propriete: 'en nue-propriété',
  usufruit_total: 'en usufruit, sur la totalité',
};

/** Le rang d'un descendant, d'après son degré (1 = enfant). */
const RANGS = ['Enfant', 'Petit-enfant', 'Arrière-petit-enfant'];

function premiereMajuscule(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

export function lienLisible(code: string): string {
  if (LIENS[code]) {
    return LIENS[code];
  }
  // Le résolveur fiscal qualifie parfois la ligne elle-même (« bénéficiaire assurance-vie
  // (enfant) ») : déjà du français, simplement mis en forme.
  return premiereMajuscule(code.replace(/_/g, ' '));
}

export function varianteLisible(libelle: string): string {
  return VARIANTES[libelle] ?? premiereMajuscule(libelle.replace(/_/g, ' '));
}

export function demembrementLisible(code: string): string {
  return DEMEMBREMENTS[code] ?? code.replace(/_/g, ' ');
}

/**
 * Ce qu'est un héritier pour le défunt, en toutes lettres — la représentation dite, avec le nom de
 * celui qui est représenté : « Arrière-petit-enfant, par représentation de Bruno ». C'est
 * l'information que le seul lien fiscal (« enfant ») taisait.
 */
export function roleHeritier(
  heritier: HeritierDevolutionOut,
  prenomDe: (ref: string) => string,
): string {
  if (heritier.lien_parente !== 'enfant') {
    return lienLisible(heritier.lien_parente);
  }
  const rang = RANGS[heritier.degre - 1] ?? `Descendant au ${heritier.degre}e degré`;
  if (heritier.represente && heritier.souche) {
    return `${rang}, par représentation de ${prenomDe(heritier.souche)}`;
  }
  return rang;
}

/** Le canal par lequel une ligne fiscale transmet (une même personne peut en cumuler plusieurs). */
export function canalDe(lienFiscal: string, estHeritierCivil: boolean): string {
  if (lienFiscal.includes('assurance-vie') || lienFiscal.includes('assurance_vie')) {
    return 'Assurance-vie';
  }
  return estHeritierCivil ? 'Succession' : 'Legs';
}
