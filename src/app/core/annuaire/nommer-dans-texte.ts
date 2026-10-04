/**
 * Remplace, dans un texte produit par le backend (libellé ou détail d'une `LigneCalcul`, message
 * d'avertissement, question de la conversation), chaque `ref` connue de l'annuaire par le prénom
 * correspondant — « Part brute de alice » devient « Part brute d'Alice ».
 *
 * À l'affichage seulement (décision D5, ADR-005) : le backend ne connaît que des `ref`, et c'est le
 * navigateur qui les rend lisibles. Seul un mot entier est remplacé (`leo` ne touche pas `leonard`),
 * éventuellement entre apostrophes droites (`'claire'`, la forme `repr()` de Python). Une `ref` sans
 * prénom reste telle quelle : jamais de texte vide.
 *
 * Un seul passage, toutes les `ref` en alternance : remplacer `ref` après `ref` réécrivait un
 * prénom déjà substitué quand il était lui-même une `ref` (« p2 » → « Zoé »).
 */
export function nommerDansTexte(texte: string, prenoms: Readonly<Record<string, string>>): string {
  const refs = Object.keys(prenoms)
    .filter((ref) => ref && prenoms[ref]?.trim())
    // Les plus longues d'abord dans l'alternance : `anne-marie` avant `anne`.
    .sort((a, b) => b.length - a.length);
  if (refs.length === 0) {
    return texte;
  }
  const motif = new RegExp(
    `((?<![\\p{L}\\p{N}_])de )?(?<![\\p{L}\\p{N}_-])'?(${refs.map(echapper).join('|')})'?(?![\\p{L}\\p{N}_-])`,
    'gu',
  );
  return texte.replace(motif, (_tout, de: string | undefined, ref: string) => {
    const prenom = prenoms[ref].trim();
    if (de === undefined) return prenom;
    return elisionDevant(prenom) ? `d'${prenom}` : `de ${prenom}`;
  });
}

function echapper(texte: string): string {
  return texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** « d'Alice », « d'Yves », mais « de Yann » (y suivi d'une voyelle) et « de Hugo » : le h muet
 * ou aspiré ne se devine pas d'un prénom, « de » reste correct dans les deux cas. */
function elisionDevant(prenom: string): boolean {
  return /^(?:[aeiouàâäéèêëîïôöùûü]|y(?![aeiouyàâéèêîôû]))/i.test(prenom.normalize('NFC'));
}
