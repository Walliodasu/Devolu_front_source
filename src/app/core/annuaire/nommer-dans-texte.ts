/**
 * Remplace, dans un texte produit par le backend (libellé ou détail d'une `LigneCalcul`, message
 * d'avertissement), chaque `ref` connue de l'annuaire par le prénom correspondant — « Part brute de
 * alice » devient « Part brute d'Alice ».
 *
 * À l'affichage seulement (décision D5, ADR-005) : le backend ne connaît que des `ref`, et c'est le
 * navigateur qui les rend lisibles. Seul un mot entier est remplacé (`leo` ne touche pas `leonard`),
 * éventuellement entre apostrophes droites (`'claire'`, la forme `repr()` de Python). Une `ref` sans
 * prénom reste telle quelle : jamais de texte vide.
 */
export function nommerDansTexte(texte: string, prenoms: Readonly<Record<string, string>>): string {
  const refs = Object.keys(prenoms)
    .filter((ref) => ref && prenoms[ref]?.trim())
    // Les plus longues d'abord : `anne-marie` avant `anne`.
    .sort((a, b) => b.length - a.length);
  let resultat = texte;
  for (const ref of refs) {
    const prenom = prenoms[ref].trim();
    const motif = new RegExp(
      `(\\bde )?(?<![\\p{L}\\p{N}_-])'?${echapper(ref)}'?(?![\\p{L}\\p{N}_-])`,
      'gu',
    );
    resultat = resultat.replace(motif, (_tout, de: string | undefined) => {
      if (de === undefined) return prenom;
      return commenceParUneVoyelle(prenom) ? `d'${prenom}` : `de ${prenom}`;
    });
  }
  return resultat;
}

function echapper(texte: string): string {
  return texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function commenceParUneVoyelle(mot: string): boolean {
  return /^[aeiouyàâäéèêëîïôöùûüh]/i.test(mot.normalize('NFC'));
}
