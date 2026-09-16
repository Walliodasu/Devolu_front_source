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

  // Scénarios ajoutés en vérification indépendante (F5) : au-delà des découpages déjà couverts
  // ci-dessus, on vérifie ici que `extraire()` — une boucle `while`, pas un `if` — traite bien un
  // nombre arbitraire d'événements complets d'un coup, qu'un second événement démarré sans
  // séparateur pousser reste bien en attente, et qu'un `detail` JSON contenant une séquence
  // textuelle `\n\n` échappée (jamais des octets `0x0A` bruts — `json.dumps` échappe toujours un
  // vrai saut de ligne en deux caractères `\`+`n`, RFC 8259 §7) ne trompe jamais la recherche du
  // séparateur réel.

  it('trois événements complets livrés dans un seul chunk sont tous les trois extraits (pas seulement le premier)', () => {
    const flux =
      'event: question\ndata: {"code":"a","texte":"Q1","fondement_article":"CGI-1","origine":"elicitor"}\n\n' +
      'event: question\ndata: {"code":"b","texte":"Q2","fondement_article":"CGI-2","origine":"elicitor"}\n\n' +
      'event: question\ndata: {"code":"c","texte":"Q3","fondement_article":"CGI-3","origine":"elicitor"}\n\n';
    const analyseur = new AnalyseurSse();
    const evenements = analyseur.pousser(ENCODEUR.encode(flux));
    expect(evenements.map((e) => e.nom)).toEqual(['question', 'question', 'question']);
    expect(evenements.map((e) => JSON.parse(e.donnees).code)).toEqual(['a', 'b', 'c']);
  });

  it('un chunk contient un événement complet immédiatement suivi du début (sans séparateur) d’un second : seul le premier est extrait, le second attend la suite', () => {
    const premier = 'event: session\ndata: {"session_id":"s-1"}\n\n';
    const debutSecond = 'event: question\ndata: {"code":"x"'; // pas de "\n\n" : événement volontairement incomplet
    const analyseur = new AnalyseurSse();

    const evenements = analyseur.pousser(ENCODEUR.encode(premier + debutSecond));
    expect(evenements).toEqual([{ nom: 'session', donnees: '{"session_id":"s-1"}' }]);

    // La suite du second événement arrive dans un chunk ultérieur : il doit alors ressortir
    // complet, preuve que le fragment était bien resté dans le tampon plutôt que perdu ou coupé.
    const suite = ',"texte":"Quel âge ?","fondement_article":"CGI-669","origine":"elicitor"}\n\n';
    const reste = analyseur.pousser(ENCODEUR.encode(suite));
    expect(reste).toEqual([
      {
        nom: 'question',
        donnees:
          '{"code":"x","texte":"Quel âge ?","fondement_article":"CGI-669","origine":"elicitor"}',
      },
    ]);
  });

  it('un "detail" JSON portant un saut de paragraphe échappé ("\\n\\n" en texte, jamais en octets bruts) n’est jamais pris pour la frontière d’un bloc', () => {
    // Ce que produirait `json.dumps({"detail": "Premier paragraphe.\n\nSecond paragraphe."})`
    // côté backend : le vrai saut de ligne du texte Python devient DEUX caractères ASCII sur le
    // fil, `\` puis `n` (jamais l'octet 0x0A) — la RFC JSON l'exige. Le littéral ci-dessous imite
    // donc exactement le texte réel du fil, pas une supposition.
    const detailAvecFauxSeparateur =
      '{"type":"https://devolu.app/erreurs/erreur-domaine",' +
      '"title":"Erreur de domaine",' +
      '"detail":"Premier paragraphe.\\n\\nSecond paragraphe qui ne doit jamais devenir un événement séparé."}';
    const flux = `event: erreur\ndata: ${detailAvecFauxSeparateur}\n\n`;
    // Le texte contient bien la sous-chaîne à quatre caractères '\','n','\','n' — vérifié avant de
    // tester, pour que ce test échoue pour la bonne raison s'il échoue.
    expect(flux).toContain('\\n\\n');

    const analyseur = new AnalyseurSse();
    const evenements = [...analyseur.pousser(ENCODEUR.encode(flux)), ...analyseur.terminer()];

    expect(evenements).toEqual([{ nom: 'erreur', donnees: detailAvecFauxSeparateur }]);
    expect((JSON.parse(evenements[0].donnees) as { detail: string }).detail).toBe(
      'Premier paragraphe.\n\nSecond paragraphe qui ne doit jamais devenir un événement séparé.',
    );
  });

  it('un flux réellement vide (aucun octet poussé, done: true immédiat) ne produit aucun événement et ne lève pas', () => {
    const analyseur = new AnalyseurSse();
    expect(analyseur.terminer()).toEqual([]);
  });
});
