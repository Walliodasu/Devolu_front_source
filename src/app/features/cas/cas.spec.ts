import { provideHttpClient } from '@angular/common/http';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AnnuaireStore } from '../../core/annuaire/annuaire.store';
import { reinitialiserCompteursRef } from '../../core/annuaire/ref.factory';
import { Cas } from './cas';
import { CasStore } from './cas.store';
import { EXEMPLES } from './fixtures/exemples';

/**
 * L'écran de saisie vu depuis le DOM : ce qu'un utilisateur peut faire et ce qu'on lui dit quand il
 * ne peut pas encore. Un bouton grisé sans explication est une impasse — ces tests verrouillent le
 * fait qu'on dise toujours *ce qui manque*.
 */
describe('Cas', () => {
  let store: InstanceType<typeof CasStore>;
  let annuaire: InstanceType<typeof AnnuaireStore>;

  function creer() {
    const fixture = TestBed.createComponent(Cas);
    fixture.detectChanges();
    return fixture;
  }

  function boutonCalculer(fixture: ReturnType<typeof creer>): HTMLButtonElement {
    const boutons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    return boutons.find((b) => b.textContent?.includes('Calculer les droits'))!;
  }

  beforeEach(() => {
    sessionStorage.clear();
    reinitialiserCompteursRef();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter([]), provideHttpClient()],
    });
    store = TestBed.inject(CasStore);
    annuaire = TestBed.inject(AnnuaireStore);
    store.reinitialiser();
    annuaire.oublierTout();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('crée le défunt dès l’ouverture, pour qu’il y ait quelqu’un à nommer', () => {
    creer();
    expect(store.defunt()).not.toBeNull();
    expect(store.personnes()).toHaveLength(1);
  });

  it('refuse de calculer un cas vide et dit précisément ce qui manque', () => {
    const fixture = creer();
    const texte = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(boutonCalculer(fixture).disabled).toBe(true);
    expect(texte).toContain('le prénom de la personne décédée');
    expect(texte).toContain('au moins un héritier');
  });

  it('autorise le calcul dès que le cas est minimalement décrit', () => {
    const fixture = creer();
    annuaire.nommer(store.defunt()!, 'Paul');
    store.ajouterEnfant();
    fixture.detectChanges();

    expect(boutonCalculer(fixture).disabled).toBe(false);
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('il manque encore');
  });

  it('n’affiche jamais une ref opaque à la place d’un prénom manquant', () => {
    const fixture = creer();
    store.ajouterEnfant();
    fixture.detectChanges();

    const texte = (fixture.nativeElement as HTMLElement).textContent ?? '';
    // `p1`, `p2`… n'appartiennent qu'à la frontière avec l'API (décision D5) : jamais à l'écran.
    expect(texte).not.toMatch(/\bp\d+\b/);
  });

  it('rend les neuf cas d’exemple sans lever — biens, démembrement, donations, legs, primes compris', () => {
    // Le chemin de démonstration : c'est le premier bouton qu'on presse pour montrer l'outil. Il
    // traverse aussi `bien-form` et `transfert-form`, que les autres tests ne rendent pas (ils
    // n'apparaissent qu'une fois qu'il existe un bien ou une donation).
    for (const exemple of EXEMPLES) {
      store.reinitialiser();
      annuaire.oublierTout();
      store.chargerExemple(exemple.requete(), exemple.prenoms());

      const fixture = creer();
      expect(() => fixture.detectChanges()).not.toThrow();
      const texte = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(texte).toContain('Décrire la succession');
      fixture.destroy();
    }
  });

  it('la question de l’article 757 n’apparaît que quand elle se pose vraiment', () => {
    const fixture = creer();
    annuaire.nommer(store.defunt()!, 'Paul');
    store.ajouterEnfant();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(
      'Le conjoint survivant recueille',
    );

    store.definirSituationConjugale('marie');
    store.definirFiliation(store.enfantsDuFoyer()[0], 'deux');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Le conjoint survivant recueille',
    );
  });
});
