import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Bascule } from './bascule';

describe('Bascule (dv-bascule)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  function creer(actif = false, aide: string | null = null) {
    const fixture = TestBed.createComponent(Bascule);
    fixture.componentRef.setInput('dvLibelle', 'Le défunt était marié');
    fixture.componentRef.setInput('dvActif', actif);
    fixture.componentRef.setInput('dvAide', aide);
    fixture.detectChanges();
    return fixture;
  }

  function interrupteur(fixture: ReturnType<typeof creer>): HTMLButtonElement {
    return (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;
  }

  // role="switch" + aria-checked plutôt qu'un bouton nu : c'est ce couple qui fait annoncer
  // « interrupteur, activé » plutôt que « bouton », et qui dit l'état sans le voir.
  it('expose un role switch dont aria-checked reflète l’état', () => {
    const inactif = interrupteur(creer(false));
    expect(inactif.getAttribute('role')).toBe('switch');
    expect(inactif.getAttribute('aria-checked')).toBe('false');

    expect(interrupteur(creer(true)).getAttribute('aria-checked')).toBe('true');
  });

  it('émet dvActifChange avec l’état inverse au clic', () => {
    const fixture = creer(false);
    const emis: boolean[] = [];
    fixture.componentInstance.dvActifChange.subscribe((v) => emis.push(v));

    interrupteur(fixture).click();
    fixture.detectChanges();

    expect(emis).toEqual([true]);
  });

  it('émet false quand on désactive', () => {
    const fixture = creer(true);
    const emis: boolean[] = [];
    fixture.componentInstance.dvActifChange.subscribe((v) => emis.push(v));

    interrupteur(fixture).click();
    fixture.detectChanges();

    expect(emis).toEqual([false]);
  });

  // Contrôle piloté : sans nouvelle valeur d'entrée, l'interrupteur ne bouge pas de lui-même.
  // Un état interne qui avancerait seul divergerait silencieusement du store à la première
  // émission rejetée par l'appelant.
  it('ne change pas d’état de lui-même — seule une nouvelle entrée le déplace', () => {
    const fixture = creer(false);

    interrupteur(fixture).click();
    fixture.detectChanges();
    expect(interrupteur(fixture).getAttribute('aria-checked')).toBe('false');

    fixture.componentRef.setInput('dvActif', true);
    fixture.detectChanges();
    expect(interrupteur(fixture).getAttribute('aria-checked')).toBe('true');
  });

  // Un <button> natif est actionné par l'Espace et l'Entrée sans une ligne de code clavier ; le
  // vérifier revient à vérifier que c'est bien un bouton, et non un <div (click)> qui, lui,
  // n'aurait ni activation clavier ni place dans l'ordre de tabulation.
  it('est un vrai bouton, donc atteignable et actionnable au clavier', () => {
    const bouton = interrupteur(creer());

    expect(bouton.tagName).toBe('BUTTON');
    expect(bouton.type).toBe('button');
    expect(bouton.getAttribute('tabindex')).toBeNull();
  });

  it('rend le libellé cliquable en l’incluant dans la zone du bouton', () => {
    const bouton = interrupteur(creer());

    expect(bouton.textContent).toContain('Le défunt était marié');
  });

  it('relie le texte d’aide par aria-describedby, et n’invente pas l’attribut sans aide', () => {
    const avec = creer(false, 'Ouvre les droits du conjoint survivant.');
    const id = interrupteur(avec).getAttribute('aria-describedby');
    expect(id).toBeTruthy();
    expect((avec.nativeElement as HTMLElement).querySelector(`#${id}`)?.textContent).toContain(
      'Ouvre les droits du conjoint survivant.',
    );

    expect(interrupteur(creer(false, null)).hasAttribute('aria-describedby')).toBe(false);
  });

  // Deux bascules sur un même écran ne doivent pas partager l'identifiant de leur texte d'aide,
  // sinon `aria-describedby` renvoie les deux au premier des deux textes.
  it('donne à chaque instance un identifiant d’aide distinct', () => {
    const a = interrupteur(creer(false, 'Aide A')).getAttribute('aria-describedby');
    const b = interrupteur(creer(false, 'Aide B')).getAttribute('aria-describedby');

    expect(a).not.toBe(b);
  });
});
