import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AnnuaireStore } from './annuaire.store';
import { NomPipe } from './nom.pipe';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NomPipe],
  template: `{{ ref | dvNom }}`,
})
class HoteDeTest {
  ref = 'p1';
}

describe('NomPipe (dvNom)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('retourne le prénom stocké dans l’annuaire pour une ref connue', () => {
    const annuaire = TestBed.runInInjectionContext(() => TestBed.inject(AnnuaireStore));
    annuaire.nommer('p1', 'Jean');
    const pipe = TestBed.runInInjectionContext(() => new NomPipe());

    expect(pipe.transform('p1')).toBe('Jean');
  });

  it('retombe sur la ref brute quand aucun prénom n’est enregistré', () => {
    TestBed.runInInjectionContext(() => TestBed.inject(AnnuaireStore));
    const pipe = TestBed.runInInjectionContext(() => new NomPipe());

    expect(pipe.transform('ref_jamais_nommee')).toBe('ref_jamais_nommee');
  });

  // Le test qui justifie `pure: false`. Un pipe pur n'est réévalué par Angular que si la
  // *référence* de son argument change entre deux détections de changement — ici, `ref` reste
  // `'p1'` d'un cycle à l'autre, seul l'annuaire change sous le pipe. Avec `pure: true` (ou en
  // supprimant l'option, qui vaut `true` par défaut), Angular afficherait `p1` indéfiniment après
  // le premier rendu, malgré l'appel à `nommer()` : ce test échouerait. Vérifié en le faisant
  // échouer volontairement avec `pure: true` avant de le remettre à `false`.
  it('réagit à un prénom ajouté après un premier rendu, sans que la ref elle-même change', () => {
    const fixture = TestBed.createComponent(HoteDeTest);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toBe('p1');

    const annuaire = TestBed.inject(AnnuaireStore);
    annuaire.nommer('p1', 'Jean');
    fixture.detectChanges(); // le binding `ref` n'a pas changé, seul l'annuaire a changé

    expect(fixture.nativeElement.textContent).toBe('Jean');
  });

  it('réagit de la même façon à un oubli — le rendu retombe sur la ref brute', () => {
    const annuaire = TestBed.inject(AnnuaireStore);
    annuaire.nommer('p1', 'Jean');

    const fixture = TestBed.createComponent(HoteDeTest);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toBe('Jean');

    annuaire.oublier('p1');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toBe('p1');
  });
});
