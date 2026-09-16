import { AnalyseurSse, EvenementSseBrut } from './sse-conversation';

/**
 * `AnalyseurSse` est la pièce la plus risquée de F5 (voir sa docstring) : ce fichier rejoue le
 * même flux SSE logique sous plusieurs découpages réseau et vérifie que le résultat *parsé* est
 * identique dans tous les cas — jamais un test qui vérifie juste « ça ne plante pas ».
 */

const ENCODEUR = new TextEncoder();

/** Un flux SSE réaliste à deux événements, calqué sur `_evenement()` côté backend
 * (`event: <nom>\ndata: <json>\n\n`) — le second `data:` contient "élicitation" (é = 2 octets
 * UTF-8, 0xC3 0xA9) précisément pour qu'un découpage arbitraire ait une chance de tomber au
 * milieu d'un caractère multi-octets. */
const FLUX_TEXTE =
  'event: session\ndata: {"session_id":"11111111-1111-4111-8111-111111111111"}\n\n' +
  'event: question\ndata: {"code":"age_conjoint","texte":"Quel est l\'âge lors de l\'élicitation ?","fondement_article":"CGI-669","origine":"elicitor"}\n\n';

const EVENEMENTS_ATTENDUS: EvenementSseBrut[] = [
  { nom: 'session', donnees: '{"session_id":"11111111-1111-4111-8111-111111111111"}' },
  {
    nom: 'question',
    donnees:
      '{"code":"age_conjoint","texte":"Quel est l\'âge lors de l\'élicitation ?","fondement_article":"CGI-669","origine":"elicitor"}',
  },
];

const OCTETS_FLUX = ENCODEUR.encode(FLUX_TEXTE);

/** Envoie les octets à l'analyseur découpés en chunks de tailles données (la somme doit couvrir
 * tout `octets`) puis appelle `terminer()`, et retourne tous les événements récoltés dans l'ordre. */
function analyserEnChunks(octets: Uint8Array, tailles: number[]): EvenementSseBrut[] {
  const analyseur = new AnalyseurSse();
  const evenements: EvenementSseBrut[] = [];
  let position = 0;
  for (const taille of tailles) {
    const chunk = octets.slice(position, position + taille);
    position += taille;
    evenements.push(...analyseur.pousser(chunk));
  }
  // Le reste éventuel (si les tailles fournies ne couvrent pas tout `octets`, ce qui ne doit pas
  // arriver dans ce fichier — garde-fou pour ne pas fausser un test par une somme incorrecte).
  if (position < octets.length) {
    evenements.push(...analyseur.pousser(octets.slice(position)));
  }
  evenements.push(...analyseur.terminer());
  return evenements;
}

/** Découpe `octets` en chunks de `taille` octets (le dernier peut être plus court). */
function taillesFixes(longueurTotale: number, taille: number): number[] {
  const tailles: number[] = [];
  let reste = longueurTotale;
  while (reste > 0) {
    const t = Math.min(taille, reste);
    tailles.push(t);
    reste -= t;
  }
  return tailles;
}

describe('AnalyseurSse — tolérance au fractionnement réseau', () => {
  it('un seul chunk contenant tout le flux', () => {
    const evenements = analyserEnChunks(OCTETS_FLUX, [OCTETS_FLUX.length]);
    expect(evenements).toEqual(EVENEMENTS_ATTENDUS);
  });

  it('fractionné octet par octet (le cas le plus agressif)', () => {
    const evenements = analyserEnChunks(OCTETS_FLUX, taillesFixes(OCTETS_FLUX.length, 1));
    expect(evenements).toEqual(EVENEMENTS_ATTENDUS);
  });

  it('fractionné par blocs de 3 octets (retombe régulièrement au milieu de séquences UTF-8 et de "\\n\\n")', () => {
    const evenements = analyserEnChunks(OCTETS_FLUX, taillesFixes(OCTETS_FLUX.length, 3));
    expect(evenements).toEqual(EVENEMENTS_ATTENDUS);
  });

  it('coupé exactement au milieu du caractère "é" (multi-octets) d\'"élicitation"', () => {
    const prefixe = ENCODEUR.encode(FLUX_TEXTE.slice(0, FLUX_TEXTE.indexOf('élicitation')));
    // "él" -> "é" fait 2 octets (0xC3 0xA9) ; on coupe après le premier des deux.
    const indexCoupure = prefixe.length + 1;
    const evenements = analyserEnChunks(OCTETS_FLUX, [
      indexCoupure,
      OCTETS_FLUX.length - indexCoupure,
    ]);
    expect(evenements).toEqual(EVENEMENTS_ATTENDUS);
  });

  it('coupé pile sur la frontière "\\n\\n" entre les deux événements', () => {
    const indexFrontiere = ENCODEUR.encode(
      FLUX_TEXTE.slice(0, FLUX_TEXTE.indexOf('\n\n') + 2),
    ).length;
    const evenements = analyserEnChunks(OCTETS_FLUX, [
      indexFrontiere,
      OCTETS_FLUX.length - indexFrontiere,
    ]);
    expect(evenements).toEqual(EVENEMENTS_ATTENDUS);
  });

  it('coupé un octet AVANT la frontière "\\n\\n" (un seul "\\n" livré, puis le second)', () => {
    const indexFrontiere = ENCODEUR.encode(
      FLUX_TEXTE.slice(0, FLUX_TEXTE.indexOf('\n\n') + 2),
    ).length;
    const evenements = analyserEnChunks(OCTETS_FLUX, [
      indexFrontiere - 1,
      1,
      OCTETS_FLUX.length - indexFrontiere,
    ]);
    expect(evenements).toEqual(EVENEMENTS_ATTENDUS);
  });

  it('coupé un octet APRÈS la frontière "\\n\\n" (le "\\n\\n" complet dans le premier chunk, un octet du suivant collé dessus)', () => {
    const indexFrontiere = ENCODEUR.encode(
      FLUX_TEXTE.slice(0, FLUX_TEXTE.indexOf('\n\n') + 2),
    ).length;
    const evenements = analyserEnChunks(OCTETS_FLUX, [
      indexFrontiere + 1,
      OCTETS_FLUX.length - indexFrontiere - 1,
    ]);
    expect(evenements).toEqual(EVENEMENTS_ATTENDUS);
  });

  it('les deux événements arrivent dans deux chunks séparés, chacun déjà complet', () => {
    const indexFrontiere = ENCODEUR.encode(
      FLUX_TEXTE.slice(0, FLUX_TEXTE.indexOf('\n\n') + 2),
    ).length;
    const evenements = analyserEnChunks(OCTETS_FLUX, [
      indexFrontiere,
      OCTETS_FLUX.length - indexFrontiere,
    ]);
    expect(evenements).toEqual(EVENEMENTS_ATTENDUS);
  });

  it('un flux tronqué par le réseau après le dernier "\\n" (sans le "\\n\\n" final) est quand même récupéré par terminer()', () => {
    // Simule ce qu'un `done: true` prématuré livrerait : le dernier événement sans sa ligne vide
    // finale. Un parseur qui n'attend que "\\n\\n" perdrait purement et simplement cet événement.
    const tronque = FLUX_TEXTE.replace(/\n\n$/, '\n');
    const octets = ENCODEUR.encode(tronque);
    const analyseur = new AnalyseurSse();
    const evenements = [...analyseur.pousser(octets), ...analyseur.terminer()];
    expect(evenements).toEqual(EVENEMENTS_ATTENDUS);
  });

  it('un chunk vide (Uint8Array de longueur 0) ne produit aucun événement et ne casse pas la suite', () => {
    const analyseur = new AnalyseurSse();
    expect(analyseur.pousser(new Uint8Array(0))).toEqual([]);
    const evenements = [...analyseur.pousser(OCTETS_FLUX), ...analyseur.terminer()];
    expect(evenements).toEqual(EVENEMENTS_ATTENDUS);
  });

  it('un bloc sans ligne "event:" (commentaire SSE, ligne vide superflue) est ignoré sans lever', () => {
    const flux = ':heartbeat\n\n' + FLUX_TEXTE;
    const analyseur = new AnalyseurSse();
    const evenements = [...analyseur.pousser(ENCODEUR.encode(flux)), ...analyseur.terminer()];
    expect(evenements).toEqual(EVENEMENTS_ATTENDUS);
  });
});
