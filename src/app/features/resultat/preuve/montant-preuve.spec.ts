import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { depuisApi } from '../../../domain/montant';
import { MontantPipe } from '../../../ui/montant.pipe';
import { LigneCalculOut } from '../resultat.types';
import { MontantPreuve } from './montant-preuve';

// Formateur pris directement du pipe applicatif (jamais un littéral " 87 500,00 € " recopié à la
// main dans ce fichier) : `Intl.NumberFormat('fr-FR', ...)` sépare les milliers avec une espace
// fine insécable (U+202F), pas l'espace ASCII ordinaire — un littéral aurait fait échouer ce test
// silencieusement pour la mauvaise raison (vérifié empiriquement avant d'écrire ce fichier).
const PIPE = new MontantPipe();

const LIGNES: readonly LigneCalculOut[] = [
  {
    libelle: 'Abattement ligne directe',
    montant: '100000',
    operation: '-',
    article: 'CGI art. 779, I',
    article_version: '2026-01-01',
    detail: 'Abattement de 100 000 € applicable entre parent et enfant.',
    url_source: 'https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000026292566',
  },
  {
    libelle: 'Tranche 0 – 8 072 € à 5 %',
    montant: '403.60',
    operation: '+',
    article: 'CGI art. 777, Tableau I',
    article_version: '2026-01-01',
    detail: 'Première tranche du barème progressif.',
    url_source: null,
  },
];

describe('MontantPreuve', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  function creer(lignes: readonly LigneCalculOut[] = LIGNES) {
    const fixture = TestBed.createComponent(MontantPreuve);
    fixture.componentRef.setInput('dvMontant', depuisApi('87500'));
    fixture.componentRef.setInput('dvLignes', lignes);
    fixture.detectChanges();
    return fixture;
  }

  it('affiche le montant formaté, replié par défaut (aucune LigneCalcul visible)', () => {
    const fixture = creer();
    const texte = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(texte).toContain(PIPE.transform(depuisApi('87500')));
    expect(texte).not.toContain('Abattement ligne directe');
    const bouton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(bouton.getAttribute('aria-expanded')).toBe('false');
  });

  it('le clic déplie les LigneCalcul : libellé, détail, article, version, lien Légifrance', () => {
    const fixture = creer();
    const bouton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

    bouton.click();
    fixture.detectChanges();

    const texte = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texte).toContain('Abattement ligne directe');
    expect(texte).toContain('Abattement de 100 000 € applicable entre parent et enfant.');
    // Date de version en format français (« 01/01/2026 »), plus l'ISO brut de l'API.
    expect(texte).toContain('en vigueur au 01/01/2026');
    expect(bouton.getAttribute('aria-expanded')).toBe('true');

    // La première ligne a un `url_source` : un vrai lien Légifrance.
    const lien = fixture.nativeElement.querySelector('a[href]') as HTMLAnchorElement | null;
    expect(lien?.getAttribute('href')).toBe(
      'https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000026292566',
    );
    // La seconde n'en a pas : `BadgeArticle` doit rester du texte, jamais un lien mort — un seul
    // <a> doit donc exister malgré deux LigneCalcul.
    expect(fixture.nativeElement.querySelectorAll('a[href]').length).toBe(1);
  });

  it('un second clic replie de nouveau', () => {
    const fixture = creer();
    const bouton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

    bouton.click();
    fixture.detectChanges();
    bouton.click();
    fixture.detectChanges();

    expect(bouton.getAttribute('aria-expanded')).toBe('false');
    expect((fixture.nativeElement as HTMLElement).textContent ?? '').not.toContain(
      'Abattement ligne directe',
    );
  });

  it('sans LigneCalcul, affiche un message explicite plutôt qu’une liste vide muette', () => {
    const fixture = creer([]);
    const bouton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

    bouton.click();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent ?? '').toContain(
      'Aucune ligne de calcul disponible',
    );
  });
});
