import { HierarchyNode, hierarchy, tree } from 'd3-hierarchy';

import { LienConjoint, LienEnfant, LienPacs, Personne } from '../cas.types';

/** Racine synthétique — jamais rendue, sert uniquement à donner à `d3-hierarchy` une unique
 * origine (`stratify`/`hierarchy` exigent un seul nœud racine ; une famille n'en a pas toujours
 * un au sens généalogique — plusieurs couples peuvent apparaître sans ancêtre commun connu dans
 * le cas saisi). */
const RACINE = '__racine__';

interface NoeudBrut {
  readonly ref: string;
  readonly enfants: NoeudBrut[];
}

export interface NoeudPositionne {
  readonly ref: string;
  readonly x: number;
  readonly y: number;
}

export interface LienPositionne {
  readonly source: NoeudPositionne;
  readonly cible: NoeudPositionne;
}

export interface LayoutArbre {
  readonly noeuds: readonly NoeudPositionne[];
  readonly liensFiliation: readonly LienPositionne[];
  readonly liensConjugaux: readonly LienPositionne[];
}

const LAYOUT_VIDE: LayoutArbre = { noeuds: [], liensFiliation: [], liensConjugaux: [] };

/**
 * Calcule le `parentId` de mise en page (jamais un lien de filiation civil à part entière) pour
 * chaque `ref` : le premier parent trouvé dans `liensEnfant` pour un enfant, ou — pour une
 * personne sans parent connu mais mariée/pacsée à quelqu'un qui en a un — le même `parentId` que
 * son conjoint, pour que les deux soient positionnés côte à côte au même niveau. Une personne
 * sans parent et sans conjoint ayant un parent est rattachée à la racine synthétique.
 *
 * Ceci est un choix de MISE EN PAGE uniquement : quand une personne a plusieurs parents dans
 * `liensEnfant` (cas normal, père et mère), un seul sert à positionner le nœud — les deux liens
 * réels restent dans `liensFiliation` (voir `calculerLayout`), rien n'est perdu, seule la
 * position verticale ne peut suivre qu'un seul « fil ».
 */
function calculerParentIdDeMiseEnPage(
  personnes: readonly Personne[],
  liensEnfant: readonly LienEnfant[],
  liensConjoint: readonly LienConjoint[],
  liensPacs: readonly LienPacs[],
): Map<string, string> {
  const parentIdDe = new Map<string, string>();

  for (const lien of liensEnfant) {
    if (!parentIdDe.has(lien.enfant)) {
      parentIdDe.set(lien.enfant, lien.parent);
    }
  }

  const pairesConjugales: [string, string][] = [
    ...liensConjoint.map((l): [string, string] => [l.epoux_a, l.epoux_b]),
    ...liensPacs.map((l): [string, string] => [l.partenaire_a, l.partenaire_b]),
  ];

  // Propagation à point fixe : un conjoint peut lui-même être « sans parent » tant qu'un autre
  // conjoint de la chaîne n'a pas encore reçu de parentId lors d'une itération précédente.
  //
  // Garde anti-cycle : une saisie incohérente (mais pas rejetée par le formulaire — voir
  // `lien-form.ts`) peut faire d'une personne à la fois le conjoint ET l'enfant de la même
  // personne. Sans garde, on propagerait `parentIdDe.set(b, b)` (b devient son propre parent de
  // mise en page) : `b` s'ajoute alors comme son propre enfant dans l'arbre brut, et plus personne
  // n'est rattaché à la racine synthétique puisque `a` pointe vers `b` et `b` pointe vers
  // lui-même — `hierarchy()` ne descend jamais jusqu'à eux et les deux personnes disparaissent
  // silencieusement du rendu (aucune boucle infinie, mais une perte de données silencieuse, pire).
  // On refuse donc toute propagation qui ferait d'une personne son propre parentId.
  let progresse = true;
  while (progresse) {
    progresse = false;
    for (const [a, b] of pairesConjugales) {
      const parentIdA = parentIdDe.get(a);
      const parentIdB = parentIdDe.get(b);
      if (parentIdA !== undefined && parentIdB === undefined && parentIdA !== b) {
        parentIdDe.set(b, parentIdA);
        progresse = true;
      } else if (parentIdB !== undefined && parentIdA === undefined && parentIdB !== a) {
        parentIdDe.set(a, parentIdB);
        progresse = true;
      }
    }
  }

  for (const p of personnes) {
    if (!parentIdDe.has(p.ref)) {
      parentIdDe.set(p.ref, RACINE);
    }
  }

  return parentIdDe;
}

/**
 * Positionne l'arbre familial pour le rendu SVG — **layout seul** : `d3-hierarchy` ne touche
 * jamais le DOM (pas de `d3-selection`), il calcule des coordonnées, Angular fait tout le rendu
 * via `@for` (voir `arbre-familial.ts`). Rend lisible la représentation (souches, degrés) en
 * plaçant les petits-enfants d'une souche directement sous leur parent prédécédé, comme les 9 cas
 * de référence (03, 04 en particulier) le montrent.
 */
export function calculerLayout(
  personnes: readonly Personne[],
  liensEnfant: readonly LienEnfant[],
  liensConjoint: readonly LienConjoint[],
  liensPacs: readonly LienPacs[],
): LayoutArbre {
  if (personnes.length === 0) {
    return LAYOUT_VIDE;
  }

  const parentIdDe = calculerParentIdDeMiseEnPage(personnes, liensEnfant, liensConjoint, liensPacs);

  const noeudsParRef = new Map<string, NoeudBrut>();
  const racine: NoeudBrut = { ref: RACINE, enfants: [] };
  noeudsParRef.set(RACINE, racine);
  for (const p of personnes) {
    noeudsParRef.set(p.ref, { ref: p.ref, enfants: [] });
  }
  for (const p of personnes) {
    const parentId = parentIdDe.get(p.ref) ?? RACINE;
    const parent = noeudsParRef.get(parentId) ?? racine;
    parent.enfants.push(noeudsParRef.get(p.ref)!);
  }

  const racineHierarchie: HierarchyNode<NoeudBrut> = hierarchy(racine, (n) => n.enfants);
  const disposition = tree<NoeudBrut>().nodeSize([140, 140]);
  disposition(racineHierarchie);

  const positionParRef = new Map<string, NoeudPositionne>();
  for (const noeud of racineHierarchie.descendants()) {
    if (noeud.data.ref === RACINE) {
      continue;
    }
    positionParRef.set(noeud.data.ref, {
      ref: noeud.data.ref,
      x: noeud.x ?? 0,
      y: noeud.y ?? 0,
    });
  }

  const noeuds = personnes
    .map((p) => positionParRef.get(p.ref))
    .filter((n): n is NoeudPositionne => n !== undefined);

  // Liens de filiation RÉELS (pas la version simplifiée utilisée pour le layout) : tous ceux de
  // `liensEnfant` dont les deux extrémités sont positionnées — un enfant à deux parents affiche
  // donc bien deux traits, même si un seul a déterminé sa position verticale.
  const liensFiliation: LienPositionne[] = [];
  for (const lien of liensEnfant) {
    const source = positionParRef.get(lien.parent);
    const cible = positionParRef.get(lien.enfant);
    if (source && cible) {
      liensFiliation.push({ source, cible });
    }
  }

  const liensConjugaux: LienPositionne[] = [];
  for (const lien of liensConjoint) {
    const a = positionParRef.get(lien.epoux_a);
    const b = positionParRef.get(lien.epoux_b);
    if (a && b) {
      liensConjugaux.push({ source: a, cible: b });
    }
  }
  for (const lien of liensPacs) {
    const a = positionParRef.get(lien.partenaire_a);
    const b = positionParRef.get(lien.partenaire_b);
    if (a && b) {
      liensConjugaux.push({ source: a, cible: b });
    }
  }

  return { noeuds, liensFiliation, liensConjugaux };
}
