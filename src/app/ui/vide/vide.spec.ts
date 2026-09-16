import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Vide } from './vide';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Vide],
  template: `
    <dv-vide dvTitre="Aucun bien déclaré">
      <button type="button" id="action">Ajouter un bien</button>
    </dv-vide>
  `,
})
class HoteDeTest {}

describe('Vide (dv-vide)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  function creer(titre = 'Aucun bien déclaré', aide: string | null = null) {
    const fixture = TestBed.createComponent(Vide);
    fixture.componentRef.setInput('dvTitre', titre);
    fixture.componentRef.setInput('dvAide', aide);
    fixture.detectChanges();
    return fixture;
  }

  it('affiche le constat', () => {
    expect((creer().nativeElement as HTMLElement).textContent).toContain('Aucun bien déclaré');
  });

  it('affiche l’aide quand elle est fournie, et rien à sa place sinon', () => {
    const avec = creer('Aucun bien déclaré', 'Ajoutez-en un pour que le calcul ait un objet.');
    expect((avec.nativeElement as HTMLElement).textContent).toContain(
      'Ajoutez-en un pour que le calcul ait un objet.',
    );

    // Un seul paragraphe sans aide : celui du titre. Un second, vide, laisserait une marge
    // suspendue sous le texte.
    expect((creer().nativeElement as HTMLElement).querySelectorAll('p').length).toBe(1);
  });

  it('projette l’action qui sort de l’état vide', () => {
    const fixture = TestBed.createComponent(HoteDeTest);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('#action')?.textContent).toBe(
      'Ajouter un bien',
    );
  });
});
