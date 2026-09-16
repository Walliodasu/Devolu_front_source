/**
 * Fabrique de `ref` opaques (décision D5, ADR-005) : `p1`, `bien3`, `don12`… Une `ref` n'est
 * **jamais** dérivée du prénom saisi par l'utilisateur — voir `annuaire.store.ts`, qui associe
 * séparément une `ref` à un prénom, uniquement côté navigateur.
 *
 * `REF_PATTERN` doit rester identique, caractère pour caractère, à celui du backend
 * (`REF_PATTERN` dans `Devolu_back_source/src/devolu/domain/values.py`, décision D5) : c'est ce
 * motif que l'API applique désormais à la frontière HTTP (durci le 2026-09-16, voir le
 * commentaire de `values.py`) pour rejeter en 422 toute `ref` non conforme — y compris une `ref`
 * qui ressemblerait à un prénom. Une dérive entre les deux motifs romprait ce filet côté front
 * sans que rien ne le signale avant un rejet serveur inattendu.
 */
export const REF_PATTERN = /^[a-z][a-z0-9_]*$/;

/** Les seuls préfixes de `ref` que ce dépôt génère — un par nature d'entité du cas. */
export type PrefixeRef = 'p' | 'bien' | 'don' | 'legs' | 'contrat' | 'prime';

// Compteur par préfixe, indépendant d'un préfixe à l'autre : `nouvelleRef('p')` et
// `nouvelleRef('bien')` ont chacun leur propre séquence, pour que `p1`/`p2` et `bien1`/`bien2`
// puissent coexister sans collision ni saut de numéro. État module (pas un service injectable) :
// une `ref` doit rester unique pour toute la durée de vie de l'onglet, pas seulement le temps
// d'une injection Angular.
const compteurs = new Map<PrefixeRef, number>();

/**
 * Génère la prochaine `ref` disponible pour le préfixe donné, jamais réutilisée dans la session
 * courante.
 */
export function nouvelleRef(prefixe: PrefixeRef): string {
  const valeurPrecedente = compteurs.get(prefixe) ?? 0;
  const valeur = valeurPrecedente + 1;
  compteurs.set(prefixe, valeur);

  const ref = `${prefixe}${valeur}`;
  // Ne peut pas se produire tant que `PrefixeRef` reste restreint aux six valeurs ci-dessus et
  // `valeur` un entier positif — garde-fou défensif pour qu'une future extension de `PrefixeRef`
  // (ou un préfixe mal construit ailleurs) échoue bruyamment ici plutôt que de laisser passer une
  // `ref` non conforme jusqu'à l'API, qui la rejetterait en 422 sans contexte utile.
  if (!REF_PATTERN.test(ref)) {
    throw new Error(`ref générée non conforme à REF_PATTERN : "${ref}"`);
  }
  return ref;
}

/**
 * Réinitialise tous les compteurs — usage exclusivement réservé aux tests, pour repartir d'un
 * état connu entre deux cas. Ne jamais appeler en dehors d'une suite de tests : dans
 * l'application réelle, les compteurs doivent rester monotones pour toute la durée de l'onglet.
 */
export function reinitialiserCompteursRef(): void {
  compteurs.clear();
}
