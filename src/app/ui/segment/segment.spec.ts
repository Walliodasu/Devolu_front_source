import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { OptionSegment, Segment } from './segment';

const OPTIONS: readonly OptionSegment[] = [
  { valeur: 'marie', libelle: 'Marié' },
  { valeur: 'pacse', libelle: 'Pacsé' },
  { valeur: 'celibataire', libelle: 'Célibataire' },
];

describe('Segment (dv-segment)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  function creer(valeur = 'marie', libelle: string | null = 'Situation du défunt') {
    const fixture = TestBed.createComponent(Segment);
    fixture.componentRef.setInput('dvOptions', OPTIONS);
    fixture.componentRef.setInput('dvValeur', valeur);
    fixture.componentRef.setInput('dvLibelle', libelle);
    fixture.detectChanges();
    return fixture;
  }

  function boutons(fixture: ReturnType<typeof creer>): HTMLButtonElement[] {
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
  }

  it('rend une option par choix, toutes visibles simultanément', () => {
    const fixture = creer();

    expect(boutons(fixture).map((b) => b.textContent?.trim())).toEqual([
      'Marié',
      'Pacsé',
      'Célibataire',
    ]);
  });

  // `aria-pressed` est ce qui distingue, pour un lecteur d'écran, le choix retenu des autres :
  // sans lui, les trois boutons s'annoncent identiquement et le contrôle ne dit plus son état.
  it('marque le choix courant avec aria-pressed, et lui seul', () => {
    const fixture = creer('pacse');

    expect(boutons(fixture).map((b) => b.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'false',
    ]);
  });

  it('émet dvValeurChange avec la valeur choisie au clic', () => {
    const fixture = creer('marie');
    const emises: string[] = [];
    fixture.componentInstance.dvValeurChange.subscribe((v) => emises.push(v));

    boutons(fixture)[2].click();
    fixture.detectChanges();

    expect(emises).toEqual(['celibataire']);
  });

  // Un clic sur l'option déjà active n'est pas un changement : réémettre provoquerait un cycle
  // d'écriture inutile chez l'appelant à chaque clic répété.
  it('n’émet rien quand on reclique sur l’option déjà sélectionnée', () => {
    const fixture = creer('marie');
    const emises: string[] = [];
    fixture.componentInstance.dvValeurChange.subscribe((v) => emises.push(v));

    boutons(fixture)[0].click();
    fixture.detectChanges();

    expect(emises).toEqual([]);
  });

  // De vrais <button type="button"> : chacun est un arrêt de tabulation et s'actionne au clavier
  // sans code ajouté. `type="button"` est indispensable — dans un <form>, des boutons sans type
  // valent `submit` et chaque changement d'option enverrait le formulaire.
  it('utilise des boutons de type button, jamais des div cliquables', () => {
    const fixture = creer();

    for (const bouton of boutons(fixture)) {
      expect(bouton.tagName).toBe('BUTTON');
      expect(bouton.type).toBe('button');
      expect(bouton.hasAttribute('disabled')).toBe(false);
    }
  });

  it('étiquette le groupe par son libellé, et n’invente pas d’aria-labelledby sans libellé', () => {
    const avec = creer('marie', 'Situation du défunt');
    const groupe = (avec.nativeElement as HTMLElement).querySelector('[role="group"]');
    const idLibelle = groupe?.getAttribute('aria-labelledby');
    expect(idLibelle).toBeTruthy();
    expect(
      (avec.nativeElement as HTMLElement).querySelector(`#${idLibelle}`)?.textContent,
    ).toContain('Situation du défunt');

    const sans = creer('marie', null);
    expect(
      (sans.nativeElement as HTMLElement)
        .querySelector('[role="group"]')
        ?.hasAttribute('aria-labelledby'),
    ).toBe(false);
  });

  it('suit la valeur imposée de l’extérieur (contrôle piloté, pas d’état interne)', () => {
    const fixture = creer('marie');

    fixture.componentRef.setInput('dvValeur', 'celibataire');
    fixture.detectChanges();

    expect(boutons(fixture).map((b) => b.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'true',
    ]);
  });
});
