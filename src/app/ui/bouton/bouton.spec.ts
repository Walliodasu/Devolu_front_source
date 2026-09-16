import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Bouton, VarianteBouton } from './bouton';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Bouton],
  template: `
    <button dvBouton class="mt-2" type="button">Ajouter une personne</button>
    <button dvBouton dvVariante="secondaire" type="button">Annuler</button>
    <button dvBouton dvVariante="discret" type="button">Retirer</button>
  `,
})
class HoteDeTest {}

describe('Bouton (button[dvBouton])', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  function creer(variante?: VarianteBouton) {
    const fixture = TestBed.createComponent(Bouton);
    if (variante) {
      fixture.componentRef.setInput('dvVariante', variante);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('est primaire par défaut — aucun écran n’a à préciser sa variante principale', () => {
    expect(creer().className).toContain('bg-laiton-fort');
  });

  it('donne à chaque variante un poids visuel distinct', () => {
    const secondaire = creer('secondaire').className;
    expect(secondaire).toContain('border-filet-fort');
    expect(secondaire).not.toContain('bg-laiton-fort');

    // La variante discrète n'a ni aplat ni bordure au repos : c'est tout son intérêt pour un
    // « Retirer » qui ne doit pas peser autant que la validation du formulaire.
    const discret = creer('discret').className;
    expect(discret).not.toContain('bg-laiton-fort');
    expect(discret).not.toContain('border-filet-fort');
  });

  it('garde un anneau de focus et une cible d’au moins 2,5 rem dans toutes les variantes', () => {
    for (const variante of ['primaire', 'secondaire', 'discret'] as const) {
      const classes = creer(variante).className;
      expect(classes).toContain('focus-visible:outline-laiton-fort');
      expect(classes).toContain('min-h-10');
    }
  });

  // `host: { '[class]': ... }` pourrait, s'il écrasait l'attribut `class` du template, effacer les
  // classes de positionnement posées par les écrans appelants — `features/cas/cas.html` écrit
  // `<button dvBouton class="mt-2">`. Angular fusionne les deux ; ce test empêche qu'un
  // remaniement du composant transforme cette fusion en écrasement silencieux.
  it('n’écrase pas les classes statiques posées par l’appelant', () => {
    const fixture = TestBed.createComponent(HoteDeTest);
    fixture.detectChanges();
    const premier = (fixture.nativeElement as HTMLElement).querySelector(
      'button',
    ) as HTMLButtonElement;

    expect(premier.classList.contains('mt-2')).toBe(true);
    expect(premier.classList.contains('bg-laiton-fort')).toBe(true);
  });
});
