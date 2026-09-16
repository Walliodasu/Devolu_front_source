import { nouvelleRef, PrefixeRef, reinitialiserCompteursRef, REF_PATTERN } from './ref.factory';

const TOUS_LES_PREFIXES: readonly PrefixeRef[] = ['p', 'bien', 'don', 'legs', 'contrat', 'prime'];

describe('REF_PATTERN', () => {
  // Doit rester identique, caractère pour caractère, au `REF_PATTERN` backend
  // (`Devolu_back_source/src/devolu/domain/values.py`, décision D5) : `^[a-z][a-z0-9_]*$`, vérifié
  // en lisant ce fichier directement plutôt qu'en le supposant — voir le commentaire de
  // `ref.factory.ts`. Aucune dérive constatée au 2026-09-16.
  it('accepte toute forme conforme : minuscule initiale, puis minuscules/chiffres/underscore', () => {
    expect(REF_PATTERN.test('p1')).toBe(true);
    expect(REF_PATTERN.test('bien12')).toBe(true);
    expect(REF_PATTERN.test('p')).toBe(true);
    expect(REF_PATTERN.test('a_b_c9')).toBe(true);
  });

  it.each([
    ['P1', 'majuscule initiale'],
    ['1p', 'chiffre initial'],
    ['p-1', 'tiret, non autorisé'],
    ['p 1', 'espace'],
    ['', 'chaîne vide'],
    ['p1\n', 'caractère de contrôle en fin de chaîne'],
    ['pÉlise', 'accent, non autorisé'],
  ])('rejette "%s" (%s)', (valeur) => {
    expect(REF_PATTERN.test(valeur)).toBe(false);
  });

  it('n’exclut PAS une chaîne qui ressemblerait à un prénom en minuscules ("jean") — ce n’est pas son rôle', () => {
    // Documenté délibérément plutôt que corrigé : `REF_PATTERN` ne peut pas et ne doit pas deviner
    // qu'une chaîne "ressemble" à un prénom — la garantie D5 vient de ce que le code applicatif ne
    // dérive JAMAIS une ref à partir d'un prénom saisi (voir `nouvelleRef`, qui ne prend même pas
    // de prénom en paramètre), pas d'une liste noire de mots dans le motif.
    expect(REF_PATTERN.test('jean')).toBe(true);
  });
});

describe('nouvelleRef', () => {
  beforeEach(() => {
    reinitialiserCompteursRef();
  });

  it('génère une ref conforme à REF_PATTERN pour chaque préfixe existant', () => {
    for (const prefixe of TOUS_LES_PREFIXES) {
      const ref = nouvelleRef(prefixe);
      expect(REF_PATTERN.test(ref)).toBe(true);
      expect(ref.startsWith(prefixe)).toBe(true);
    }
  });

  it('numérote à partir de 1, pas de 0', () => {
    expect(nouvelleRef('p')).toBe('p1');
  });

  it('incrémente à chaque appel pour un même préfixe', () => {
    expect(nouvelleRef('p')).toBe('p1');
    expect(nouvelleRef('p')).toBe('p2');
    expect(nouvelleRef('p')).toBe('p3');
  });

  it('tient un compteur indépendant par préfixe — "bien1" n’attend pas "p1"', () => {
    expect(nouvelleRef('p')).toBe('p1');
    expect(nouvelleRef('bien')).toBe('bien1');
    expect(nouvelleRef('p')).toBe('p2');
    expect(nouvelleRef('bien')).toBe('bien2');
    expect(nouvelleRef('don')).toBe('don1');
  });

  it('ne dérive jamais la ref du prénom — la fonction ne reçoit d’ailleurs aucun prénom en entrée', () => {
    // Test de forme de signature plutôt que de comportement : `nouvelleRef` n'accepte qu'un
    // `PrefixeRef`, ce qui rend structurellement impossible de lui faire produire une ref
    // nominative — contrairement à un design alternatif qui aurait pris un prénom en paramètre.
    const ref = nouvelleRef('p');
    expect(ref).toBe('p1');
  });
});

describe('reinitialiserCompteursRef', () => {
  it('remet chaque compteur à zéro — un nouvel appel reparties donc de 1', () => {
    nouvelleRef('p');
    nouvelleRef('p');
    nouvelleRef('bien');
    reinitialiserCompteursRef();

    expect(nouvelleRef('p')).toBe('p1');
    expect(nouvelleRef('bien')).toBe('bien1');
  });

  it('n’a d’effet que sur les compteurs, jamais sur un état partagé au-delà (fonction pure sur le module)', () => {
    reinitialiserCompteursRef();
    reinitialiserCompteursRef(); // idempotent, ne doit pas lever
    expect(nouvelleRef('legs')).toBe('legs1');
  });
});
