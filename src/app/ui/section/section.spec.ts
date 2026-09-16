import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Section } from './section';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Section],
  template: `
    <dv-section [dvNumero]="3" dvTitre="Biens du défunt">
      <p id="projete">Contenu projeté</p>
    </dv-section>
  `,
})
class HoteDeTest {}

describe('Section (dv-section)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  function creer(numero = 3, titre = 'Biens du défunt', sousTitre: string | null = null) {
    const fixture = TestBed.createComponent(Section);
    fixture.componentRef.setInput('dvNumero', numero);
    fixture.componentRef.setInput('dvTitre', titre);
    fixture.componentRef.setInput('dvSousTitre', sousTitre);
    fixture.detectChanges();
    return fixture;
  }

  it('affiche le titre dans un h2 et le numéro en marge', () => {
    const fixture = creer();
    const hote = fixture.nativeElement as HTMLElement;

    expect(hote.querySelector('h2')?.textContent).toContain('Biens du défunt');
    expect(hote.textContent).toContain('03');
  });

  it('complète le numéro à deux chiffres pour que la colonne de marge ne se décale pas', () => {
    expect((creer(9).nativeElement as HTMLElement).textContent).toContain('09');
    expect((creer(10).nativeElement as HTMLElement).textContent).toContain('10');
  });

  // Le numéro visible est `aria-hidden` : sans cela un lecteur d'écran annoncerait « 03 » puis
  // « Section 3 — Biens du défunt », soit deux fois le même rang.
  it('n’annonce le rang qu’une fois : numéro masqué, préfixe lisible dans le titre', () => {
    const fixture = creer();
    const hote = fixture.nativeElement as HTMLElement;

    const numero = hote.querySelector('[aria-hidden="true"]');
    expect(numero?.textContent?.trim()).toBe('03');
    expect(hote.querySelector('h2 .sr-only')?.textContent).toContain('Section 3');
  });

  it('n’affiche aucun sous-titre quand il n’y en a pas, et l’affiche sinon', () => {
    expect((creer().nativeElement as HTMLElement).querySelectorAll('p').length).toBe(0);
    expect(
      (creer(3, 'Biens', 'Ce qui compose la masse').nativeElement as HTMLElement).textContent,
    ).toContain('Ce qui compose la masse');
  });

  it('projette son contenu', () => {
    const fixture = TestBed.createComponent(HoteDeTest);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('#projete')?.textContent).toBe(
      'Contenu projeté',
    );
  });
});
