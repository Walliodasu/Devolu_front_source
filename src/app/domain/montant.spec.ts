import { depuisApi, estNul, Montant, sontEgaux } from './montant';

describe('depuisApi', () => {
  it('est l’identité au runtime — seule la vue du compilateur change', () => {
    expect(depuisApi('31388.70')).toBe('31388.70');
  });
});

describe('sontEgaux', () => {
  it('déclare égaux deux montants identiques caractère pour caractère', () => {
    expect(sontEgaux(depuisApi('31388.70'), depuisApi('31388.70'))).toBe(true);
  });

  it('déclare différents deux montants numériquement égaux mais écrits différemment', () => {
    // Volontaire : la comparaison est une égalité de chaîne exacte (voir la docstring de
    // `sontEgaux`), jamais une comparaison numérique — "0" et "0.00" ne sont pas la même chaîne
    // renvoyée par le backend, même si un lecteur humain les jugerait équivalents.
    expect(sontEgaux(depuisApi('0'), depuisApi('0.00'))).toBe(false);
    expect(sontEgaux(depuisApi('100000'), depuisApi('100000.00'))).toBe(false);
  });

  it('distingue deux montants qui ne diffèrent que par le signe', () => {
    expect(sontEgaux(depuisApi('100'), depuisApi('-100'))).toBe(false);
  });
});

describe('estNul', () => {
  // Formats effectivement produits par le backend (voir openapi.d.ts, p. ex.
  // `DroitsHeritierOut.part_brute: string`) : un `Decimal` pydantic sérialise en point décimal,
  // jamais en virgule ni en séparateur de milliers. Les formes à virgule sont testées ici parce
  // que la docstring de `estNul` les annonce explicitement ("quelle que soit son écriture"), pas
  // parce que l'API les produit un jour.
  it.each([
    ['0', true],
    ['0.00', true],
    ['0,00', true],
    ['-0', true],
    ['-0.00', true],
    ['0.000000000000000000', true], // vingt zéros après la virgule : toujours exactement nul
    ['31388.70', false],
    ['100000', false],
    ['0.01', false],
    ['-0.01', false],
    ['1', false],
  ])('estNul(%s) === %s', (valeur, attendu) => {
    expect(estNul(depuisApi(valeur))).toBe(attendu);
  });

  it('ne confond pas un montant minuscule mais non nul avec zéro', () => {
    // Cas adversarial pour la conversion par `parseFloat` : un `Decimal` qui s'écrirait avec de
    // nombreux zéros avant le premier chiffre significatif doit rester détecté comme non nul.
    // Le plus petit double dénormalisé représentable est de l'ordre de 5e-324 ; un montant en
    // euros n'atteint jamais cette magnitude, donc la conversion ne peut pas sous-passer vers 0
    // pour une valeur réellement non nulle issue du référentiel fiscal.
    expect(estNul(depuisApi('0.0000000000000000001'))).toBe(false); // 1e-19
  });

  it('documente le comportement sur une entrée qui ne devrait jamais atteindre cette fonction', () => {
    // `estNul` ne reçoit en pratique que des `Montant`, donc des valeurs construites par
    // `depuisApi` à partir d'un `Decimal` backend — une chaîne vide n'en fait pas partie. On fixe
    // ici le comportement actuel (pas d'exception, classé "non nul" par défaut puisque
    // `Number.parseFloat('') === NaN` et `NaN === 0` est `false`) pour qu'un futur changement de
    // `parseFloat` vers une autre stratégie de parsing ne le modifie pas silencieusement.
    expect(estNul(depuisApi(''))).toBe(false);
  });

  it('documente une limite connue et sans conséquence pratique du remplacement de virgule', () => {
    // `String.prototype.replace(',', '.')` ne remplace que la PREMIÈRE occurrence. Un montant à
    // la fois séparateur de milliers et décimal à virgule (style "1,234,567.89" côté anglophone,
    // jamais produit par ce backend) donnerait "1.234,567.89", que `parseFloat` tronque à `1.234`
    // dès la virgule restante — la magnitude lue est fausse, mais elle ne franchit jamais la
    // frontière zéro/non-zéro sur les exemples qu'on peut construire, donc `estNul` reste correct
    // en pratique. Sans conséquence ici parce que le seul format réellement émis par l'API est un
    // point décimal simple (voir openapi.d.ts) — test conservé pour ne pas le redécouvrir plus tard.
    expect(estNul(depuisApi('1,234,567.89'))).toBe(false);
  });
});

describe('Montant — garantie de compilation du type marqué', () => {
  it('le compilateur refuse une chaîne brute assignée à Montant sans passer par depuisApi', () => {
    // Vérifié empiriquement (`npx tsc` isolé, hors suite) : cette ligne est une véritable erreur
    // TS2322, donc c'est bien la garantie que `depuisApi` est le seul point d'entrée légitime.
    // @ts-expect-error — une chaîne brute n'est pas un Montant sans passer par depuisApi.
    const interdit: Montant = '5';
    expect(interdit).toBe('5');
  });

  it("ne prouve PAS qu'une addition entre deux Montant est rejetée — elle ne l'est pas", () => {
    // Contrairement à ce qu'affirmait la docstring de montant.ts avant cette revue ("TypeScript
    // refuse `+` entre deux `Montant`"), vérifié empiriquement avec `npx tsc --strict` sur un
    // fichier isolé : `depuisApi('1') + depuisApi('2')` COMPILE sans erreur. La raison : la
    // vérification de type de l'opérateur `+` s'appuie sur le fait que chaque opérande est
    // assignable à `string` (vrai pour un type marqué, qui EST un `string` élargi d'une
    // intersection), pas sur l'identité exacte du type — contrairement à une assignation, que le
    // test précédent montre bien rejetée. Le brand protège donc uniquement la FABRICATION d'un
    // `Montant` (passer par `depuisApi`), pas les opérateurs qu'on lui applique ensuite. La
    // docstring a été corrigée en conséquence (voir montant.ts) ; ce test fige le comportement
    // réel pour qu'une régression future de TypeScript sur ce point soit visible ici.
    const concatenationSilencieuse = depuisApi('300') + depuisApi('45');
    expect(concatenationSilencieuse).toBe('30045'); // concaténation de chaînes, pas 345 €
  });
});
