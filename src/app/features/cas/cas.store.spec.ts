import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { reinitialiserCompteursRef } from '../../core/annuaire/ref.factory';
import { CasStore } from './cas.store';

describe('CasStore', () => {
  let store: InstanceType<typeof CasStore>;

  beforeEach(() => {
    sessionStorage.clear();
    reinitialiserCompteursRef();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    store = TestBed.inject(CasStore);
    store.reinitialiser();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('ajoute une personne avec une ref opaque, vivante, sans handicap par défaut', () => {
    const ref = store.ajouterPersonne();
    expect(ref).toBe('p1');
    expect(store.personnes()).toEqual([
      { ref: 'p1', vivant: true, date_naissance: null, handicap: false },
    ]);
  });

  it('definirDefunt passe la personne désignée à vivant: false', () => {
    const ref = store.ajouterPersonne();
    store.definirDefunt(ref);
    expect(store.defunt()).toBe(ref);
    expect(store.personnes()[0]?.vivant).toBe(false);
  });

  it('retirerPersonne purge tous les liens, biens, donations, legs et contrats qui la référencent', () => {
    const p1 = store.ajouterPersonne();
    const p2 = store.ajouterPersonne();
    store.ajouterLienEnfant(p2, p1);
    store.ajouterLienConjoint(p1, p2, 'communaute_reduite_acquets');
    const bienRef = store.ajouterBien(p1);
    store.ajouterDonation(p1, p2);
    store.ajouterLegs(p1, p2);
    const contratRef = store.ajouterContrat(p1);
    store.majContrat(contratRef, { beneficiaires: [p2] });
    store.definirDefunt(p1);

    store.retirerPersonne(p1);

    expect(store.personnes().map((p) => p.ref)).toEqual([p2]);
    expect(store.defunt()).toBeNull();
    expect(store.liensEnfant()).toEqual([]);
    expect(store.liensConjoint()).toEqual([]);
    expect(store.biens().find((b) => b.ref === bienRef)).toBeUndefined();
    expect(store.donations()).toEqual([]);
    expect(store.legs()).toEqual([]);
    // Le contrat reste (son souscripteur p1 a disparu, donc il est bien retiré aussi) — vérifié
    // séparément : le bénéficiaire p2 restant, lui, doit rester intact.
    expect(store.contrats().find((c) => c.ref === contratRef)).toBeUndefined();
  });

  it('retirerPersonne du tiers d’un démembrement efface le démembrement mais garde le bien du propriétaire restant', () => {
    const p1 = store.ajouterPersonne();
    const p2 = store.ajouterPersonne();
    const bienRef = store.ajouterBien(p1);
    store.definirDemembrement(bienRef, {
      role_defunt: 'nu_proprietaire',
      tiers_ref: p2,
      age_usufruitier: 70,
    });

    store.retirerPersonne(p2);

    const bien = store.biens().find((b) => b.ref === bienRef);
    expect(bien).toBeDefined();
    expect(bien?.proprietaire).toBe(p1);
    expect(bien?.demembrement).toBeNull();
  });

  it('retirerPersonne retire p2 d’un tableau de bénéficiaires sans supprimer le contrat', () => {
    const p1 = store.ajouterPersonne();
    const p2 = store.ajouterPersonne();
    const contratRef = store.ajouterContrat(p1);
    store.majContrat(contratRef, { beneficiaires: [p2] });

    store.retirerPersonne(p2);

    const contrat = store.contrats().find((c) => c.ref === contratRef);
    expect(contrat).toBeDefined();
    expect(contrat?.beneficiaires).toEqual([]);
  });

  it('requete() assemble le SimulationRequest depuis l’état courant', () => {
    const p1 = store.ajouterPersonne();
    store.definirDefunt(p1);
    store.definirAsOf('2026-01-01');
    store.definirOptionConjoint('quart_pp');

    const requete = store.requete();

    expect(requete.defunt).toBe(p1);
    expect(requete.as_of).toBe('2026-01-01');
    expect(requete.option_conjoint).toBe('quart_pp');
    expect(requete.famille.personnes).toHaveLength(1);
  });

  it('reinitialiser vide entièrement le cas', () => {
    store.ajouterPersonne();
    store.ajouterPersonne();
    store.reinitialiser();
    expect(store.personnes()).toEqual([]);
    expect(store.defunt()).toBeNull();
  });

  it('chargerRequete recharge un SimulationRequest complet tel quel', () => {
    store.chargerRequete({
      defunt: 'paul',
      as_of: '2026-09-15',
      famille: {
        personnes: [
          { ref: 'paul', vivant: false, date_naissance: null, handicap: false },
          { ref: 'alice', vivant: true, date_naissance: null, handicap: false },
        ],
        liens_enfant: [{ enfant: 'alice', parent: 'paul' }],
      },
      biens: [],
      donations: [],
      legs: [],
      contrats: [],
      option_conjoint: 'sans_objet',
    });

    expect(store.defunt()).toBe('paul');
    expect(store.personnes()).toHaveLength(2);
    expect(store.liensEnfant()).toEqual([{ enfant: 'alice', parent: 'paul' }]);
  });
});
