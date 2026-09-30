import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AnnuaireStore } from '../../../core/annuaire/annuaire.store';
import { reinitialiserCompteursRef } from '../../../core/annuaire/ref.factory';
import { CasStore } from '../cas.store';
import { ArbreFamilial } from './arbre-familial';

/**
 * Les détails qu'un sommet doit porter lui-même, sans qu'il faille rouvrir le formulaire : le
 * signe † pour un décès, un remplissage distinct pour le défunt, un anneau pour le conjoint, un
 * badge « H » pour le handicap. Réclamé par Wassim après un premier jet où ces détails —
 * présents dans les données depuis F3 — n'apparaissaient nulle part sur l'arbre lui-même.
 */
describe('ArbreFamilial', () => {
  let store: InstanceType<typeof CasStore>;
  let annuaire: InstanceType<typeof AnnuaireStore>;

  function creer() {
    const fixture = TestBed.createComponent(ArbreFamilial);
    fixture.detectChanges();
    return fixture;
  }

  function groupeDe(fixture: ReturnType<typeof creer>, ref: string): SVGGElement {
    const groupes = Array.from(fixture.nativeElement.querySelectorAll('svg > g')) as SVGGElement[];
    const groupe = groupes.find((g) => g.querySelector('title')?.textContent?.startsWith(ref));
    if (!groupe) {
      throw new Error(
        `Aucun sommet trouvé pour la ref "${ref}" — vérifier dvPrenom/le contenu du <title>.`,
      );
    }
    return groupe;
  }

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

  it('affiche le message d’état vide sans personnes', () => {
    const fixture = creer();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      "L'arbre se dessine au fur et à mesure",
    );
    expect(fixture.nativeElement.querySelector('svg')).toBeNull();
  });

  it('marque le défunt d’un remplissage distinct ET du signe †, jamais l’un sans l’autre', () => {
    const defunt = store.assurerDefunt();
    annuaire.nommer(defunt, 'Paul');
    const fixture = creer();

    const groupe = groupeDe(fixture, 'Paul');
    expect(groupe.querySelector('circle.fill-bordeaux-alerte')).not.toBeNull();
    expect(groupe.querySelector('text.fill-bordeaux-alerte')?.textContent?.trim()).toBe('†');
  });

  it('ne marque ni couleur ni croix pour une personne vivante ordinaire', () => {
    const defunt = store.assurerDefunt();
    annuaire.nommer(defunt, 'Paul');
    const enfant = store.ajouterEnfant();
    annuaire.nommer(enfant, 'Alice');
    const fixture = creer();

    const groupe = groupeDe(fixture, 'Alice');
    expect(groupe.querySelector('circle.fill-parchemin-profond')).not.toBeNull();
    expect(groupe.querySelector('circle.fill-bordeaux-alerte')).toBeNull();
    expect(groupe.querySelector('text.fill-bordeaux-alerte')).toBeNull();
  });

  it('un parent prédécédé (représentation) porte le signe † SANS prendre la couleur du défunt', () => {
    // C'est la distinction qui compte : la couleur d'alerte est réservée au défunt lui-même, pour
    // rester un repère unique dans l'arbre — un parent prédécédé se signale par † seul, sur un
    // remplissage neutre.
    const defunt = store.assurerDefunt();
    annuaire.nommer(defunt, 'Paul');
    const bruno = store.ajouterEnfant();
    annuaire.nommer(bruno, 'Bruno');
    store.majPersonne(bruno, { vivant: false });
    const fixture = creer();

    const groupe = groupeDe(fixture, 'Bruno');
    expect(groupe.querySelector('text.fill-bordeaux-alerte')?.textContent?.trim()).toBe('†');
    expect(groupe.querySelector('circle.fill-bordeaux-alerte')).toBeNull();
    expect(groupe.querySelector('circle.fill-encre-douce')).not.toBeNull();
  });

  it('affiche le badge « H » seulement pour une personne en situation de handicap', () => {
    const defunt = store.assurerDefunt();
    annuaire.nommer(defunt, 'Paul');
    const alice = store.ajouterEnfant();
    annuaire.nommer(alice, 'Alice');
    store.majPersonne(alice, { handicap: true });
    const bruno = store.ajouterEnfant();
    annuaire.nommer(bruno, 'Bruno');
    const fixture = creer();

    const groupeAlice = groupeDe(fixture, 'Alice');
    expect(groupeAlice.querySelector('circle.fill-laiton-fort')).not.toBeNull();
    expect(groupeAlice.textContent).toContain('H');

    const groupeBruno = groupeDe(fixture, 'Bruno');
    expect(groupeBruno.querySelector('circle.fill-laiton-fort')).toBeNull();
  });

  it('entoure le conjoint d’un anneau, absent pour les autres personnes', () => {
    const defunt = store.assurerDefunt();
    annuaire.nommer(defunt, 'Paul');
    store.definirSituationConjugale('marie');
    const conjointRef = store.conjointRef()!;
    annuaire.nommer(conjointRef, 'Claire');
    const enfant = store.ajouterEnfant('deux');
    annuaire.nommer(enfant, 'Alice');
    const fixture = creer();

    expect(
      groupeDe(fixture, 'Claire').querySelector('circle[data-role="anneau-conjoint"]'),
    ).not.toBeNull();
    expect(
      groupeDe(fixture, 'Alice').querySelector('circle[data-role="anneau-conjoint"]'),
    ).toBeNull();
  });

  it('le <title> résume les détails en français, pour l’info-bulle et les lecteurs d’écran', () => {
    const defunt = store.assurerDefunt();
    annuaire.nommer(defunt, 'Paul');
    store.definirSituationConjugale('marie');
    const conjointRef = store.conjointRef()!;
    annuaire.nommer(conjointRef, 'Claire');
    store.majPersonne(conjointRef, { handicap: true });
    const fixture = creer();

    const titre = groupeDe(fixture, 'Claire').querySelector('title')?.textContent ?? '';
    expect(titre).toContain('conjoint du défunt');
    expect(titre).toContain('en situation de handicap');
    expect(titre).toContain('vivant');
  });

  it('affiche une légende expliquant chaque symbole', () => {
    store.assurerDefunt();
    const fixture = creer();
    const texte = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(texte).toContain('Le défunt');
    expect(texte).toContain('Décédé(e)');
    expect(texte).toContain('Conjoint du défunt');
    expect(texte).toContain('Handicap');
    expect(texte).toContain('Vivant(e)');
    expect(texte).toContain('Pacs');
  });
});
