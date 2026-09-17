import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AnnuaireStore } from '../../core/annuaire/annuaire.store';
import { reinitialiserCompteursRef } from '../../core/annuaire/ref.factory';
import { CasStore } from './cas.store';
import { EXEMPLES } from './fixtures/exemples';

/**
 * Les gestes du parcours de saisie — la couche que la refonte a ajoutée par-dessus les primitives
 * structurelles. Ce sont eux qui portent les règles d'*affichage* tirées du droit (quand poser la
 * question de l'article 757, ce que signifie une absence de réponse), donc ceux dont une
 * régression se verrait le moins et coûterait le plus.
 */
describe('CasStore — les gestes du parcours', () => {
  let store: InstanceType<typeof CasStore>;
  let annuaire: InstanceType<typeof AnnuaireStore>;

  beforeEach(() => {
    sessionStorage.clear();
    reinitialiserCompteursRef();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    store = TestBed.inject(CasStore);
    annuaire = TestBed.inject(AnnuaireStore);
    store.reinitialiser();
    annuaire.oublierTout();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  describe('ajouterEnfant', () => {
    it('crée la personne ET son lien de filiation en un seul geste', () => {
      const defunt = store.assurerDefunt();
      const enfant = store.ajouterEnfant();

      // Tout le point de la refonte : l'ancien écran demandait ces deux actes séparément.
      expect(store.personnes().some((p) => p.ref === enfant)).toBe(true);
      expect(store.liensEnfant()).toContainEqual({ enfant, parent: defunt });
      expect(store.enfantsDuFoyer()).toEqual([enfant]);
    });

    it('rattache l’enfant aux DEUX parents quand il y a un conjoint', () => {
      const defunt = store.assurerDefunt();
      store.definirSituationConjugale('marie');
      const conjoint = store.conjointRef()!;

      const enfant = store.ajouterEnfant('deux');

      expect(store.liensEnfant()).toContainEqual({ enfant, parent: defunt });
      expect(store.liensEnfant()).toContainEqual({ enfant, parent: conjoint });
      expect(store.filiationDe(enfant)).toBe('deux');
    });
  });

  describe('le bel-enfant (cas de référence 12)', () => {
    it('un enfant du seul conjoint est exprimable et ne devient jamais enfant du défunt', () => {
      const defunt = store.assurerDefunt();
      store.definirSituationConjugale('marie');
      const conjoint = store.conjointRef()!;

      const belEnfant = store.ajouterEnfant('conjoint');

      expect(store.liensEnfant()).toContainEqual({ enfant: belEnfant, parent: conjoint });
      expect(store.liensEnfant()).not.toContainEqual({ enfant: belEnfant, parent: defunt });
      // Il appartient au foyer affiché, mais pas à la descendance du défunt.
      expect(store.enfantsDuFoyer()).toContain(belEnfant);
      expect(store.enfantsDuDefunt()).not.toContain(belEnfant);
    });

    it('bascule correctement d’une filiation à l’autre sans laisser de lien orphelin', () => {
      store.assurerDefunt();
      store.definirSituationConjugale('marie');
      const enfant = store.ajouterEnfant('deux');

      store.definirFiliation(enfant, 'defunt');
      expect(store.filiationDe(enfant)).toBe('defunt');
      expect(store.liensEnfant().filter((l) => l.enfant === enfant)).toHaveLength(1);

      store.definirFiliation(enfant, 'conjoint');
      expect(store.filiationDe(enfant)).toBe('conjoint');
      expect(store.liensEnfant().filter((l) => l.enfant === enfant)).toHaveLength(1);
    });
  });

  describe('la représentation', () => {
    it('un enfant prédécédé ouvre un emplacement pour ses propres enfants', () => {
      store.assurerDefunt();
      const enfant = store.ajouterEnfant();

      // Tant qu'il est vivant, aucune souche à remplir.
      expect(store.lignesRepresentation(enfant)).toEqual([]);

      store.majPersonne(enfant, { vivant: false });
      const lignes = store.lignesRepresentation(enfant);
      expect(lignes).toHaveLength(1);
      expect(lignes[0]).toMatchObject({ type: 'ajout', parentRef: enfant, profondeur: 0 });
    });

    it('descend sur deux niveaux, comme le cas de référence 04', () => {
      store.assurerDefunt();
      const bruno = store.ajouterEnfant();
      store.majPersonne(bruno, { vivant: false });

      const tom = store.ajouterDescendant(bruno);
      store.majPersonne(tom, { vivant: false });
      const nina = store.ajouterDescendant(tom);

      const lignes = store.lignesRepresentation(bruno);
      const personnes = lignes.filter((l) => l.type === 'personne');
      expect(personnes.map((l) => (l.type === 'personne' ? l.ref : ''))).toEqual([tom, nina]);
      // Nina est un cran plus profond que Tom : c'est ce décalage qui rend la souche lisible.
      const profondeurTom = personnes.find(
        (l) => l.type === 'personne' && l.ref === tom,
      )!.profondeur;
      const profondeurNina = personnes.find(
        (l) => l.type === 'personne' && l.ref === nina,
      )!.profondeur;
      expect(profondeurNina).toBeGreaterThan(profondeurTom);
    });

    it('retirer un enfant prédécédé emporte toute sa descendance, jamais des orphelins', () => {
      store.assurerDefunt();
      const bruno = store.ajouterEnfant();
      store.majPersonne(bruno, { vivant: false });
      const tom = store.ajouterDescendant(bruno);
      const nina = store.ajouterDescendant(tom);

      store.retirerDescendance(bruno);

      const refs = store.personnes().map((p) => p.ref);
      expect(refs).not.toContain(bruno);
      expect(refs).not.toContain(tom);
      expect(refs).not.toContain(nina);
      expect(store.liensEnfant()).toEqual([]);
    });
  });

  describe('la question de l’article 757', () => {
    it('ne se pose pas sans conjoint marié survivant', () => {
      store.assurerDefunt();
      store.ajouterEnfant();
      expect(store.question757SePose()).toBe(false);

      // Un pacsé n'ouvre aucun droit ab intestat : la question n'existe pas davantage.
      store.definirSituationConjugale('pacse');
      expect(store.question757SePose()).toBe(false);
    });

    it('ne se pose pas si le conjoint est prédécédé', () => {
      store.assurerDefunt();
      store.definirSituationConjugale('marie');
      store.ajouterEnfant('deux');
      expect(store.question757SePose()).toBe(true);

      store.definirConjointVivant(false);
      expect(store.question757SePose()).toBe(false);
    });

    it('ne se pose pas si un enfant n’est pas issu des deux époux (art. 757 al. 2)', () => {
      store.assurerDefunt();
      store.definirSituationConjugale('marie');
      store.ajouterEnfant('deux');
      expect(store.question757SePose()).toBe(true);

      // Un seul enfant non commun suffit à faire disparaître l'option : le conjoint n'a plus que
      // le quart en pleine propriété, sans choix. Aligné sur `_tous_enfants_communs` côté backend.
      store.ajouterEnfant('defunt');
      expect(store.question757SePose()).toBe(false);
    });
  });

  describe('option_conjoint transmis à l’API', () => {
    it('vaut « non_exercee » quand la question se pose sans réponse — jamais « sans_objet »', () => {
      store.assurerDefunt();
      store.definirSituationConjugale('marie');
      store.ajouterEnfant('deux');

      expect(store.question757SePose()).toBe(true);
      // `sans_objet` serait le pire défaut : le backend le traite exactement comme `quart_pp`
      // (`r1_devolution.py`), ce qui trancherait une option juridique en silence. `non_exercee`
      // fait au contraire renvoyer les deux branches.
      expect(store.requete().option_conjoint).toBe('non_exercee');
    });

    it('vaut « sans_objet » quand la question ne se pose pas', () => {
      store.assurerDefunt();
      store.ajouterEnfant();
      expect(store.question757SePose()).toBe(false);
      expect(store.requete().option_conjoint).toBe('sans_objet');
    });

    it('transmet le choix de l’utilisateur quand il a répondu', () => {
      store.assurerDefunt();
      store.definirSituationConjugale('marie');
      store.ajouterEnfant('deux');
      store.definirOptionConjoint('usufruit_total');
      expect(store.requete().option_conjoint).toBe('usufruit_total');
    });
  });

  describe('situation conjugale', () => {
    it('passer de marié à pacsé conserve la personne et son prénom', () => {
      store.assurerDefunt();
      store.definirSituationConjugale('marie');
      const conjoint = store.conjointRef()!;
      annuaire.nommer(conjoint, 'Claire');

      store.definirSituationConjugale('pacse');

      expect(store.conjointRef()).toBe(conjoint);
      expect(annuaire.prenoms()[conjoint]).toBe('Claire');
      expect(store.situationConjugale()).toBe('pacse');
    });

    it('revenir à « ni l’un ni l’autre » retire le conjoint et purge ses liens', () => {
      store.assurerDefunt();
      store.definirSituationConjugale('marie');
      const conjoint = store.conjointRef()!;

      store.definirSituationConjugale('aucun');

      expect(store.conjointRef()).toBeNull();
      expect(store.personnes().some((p) => p.ref === conjoint)).toBe(false);
      expect(store.liensConjoint()).toEqual([]);
    });
  });

  describe('chargerExemple', () => {
    it('remplit le cas ET l’annuaire, pour que l’écran montre des prénoms', () => {
      const exemple = EXEMPLES.find((e) => e.id === '01')!;
      store.chargerExemple(exemple.requete(), exemple.prenoms());

      expect(store.defunt()).toBe('paul');
      expect(store.personnes().length).toBeGreaterThan(1);
      expect(annuaire.prenoms()['paul']).toBe('Paul');
      expect(annuaire.prenoms()['claire']).toBe('Claire');
    });

    it('le cas 12 chargé décrit bien un bel-enfant, pas un enfant du défunt', () => {
      const exemple = EXEMPLES.find((e) => e.id === '12')!;
      store.chargerExemple(exemple.requete(), exemple.prenoms());

      // theo est légataire, sans lien de filiation : il ne doit apparaître ni comme enfant du
      // défunt, ni disparaître de l'écran — il ressort comme personne non rattachée.
      expect(store.enfantsDuDefunt()).not.toContain('theo');
      expect(store.personnesNonRattachees().map((p) => p.ref)).toContain('theo');
    });

    it('les neuf exemples se chargent sans lever et produisent un défunt cohérent', () => {
      expect(EXEMPLES).toHaveLength(9);
      for (const exemple of EXEMPLES) {
        store.reinitialiser();
        expect(() => store.chargerExemple(exemple.requete(), exemple.prenoms())).not.toThrow();
        const refs = store.personnes().map((p) => p.ref);
        expect(refs).toContain(store.defunt());
      }
    });
  });
});
