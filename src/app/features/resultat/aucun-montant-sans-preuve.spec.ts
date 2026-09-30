import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { CasStore } from '../cas/cas.store';
import { EXEMPLES } from '../cas/fixtures/exemples';
import { REPONSE_CAS_01_SOCLE } from './resultat.fixture';
import { Resultat } from './resultat';

// Le test-clé de F4 (voir CLAUDE.md racine, backend : « chaque montant remonte à un article de
// loi versionné » ; `.claude/TODO.md`, section F4 : « aucun montant rendu sans provenance (test
// structurel sur le composant) »). `MontantPreuve` (`preuve/montant-preuve.ts`, host
// `<dv-montant-preuve>`) est le SEUL mécanisme autorisé à afficher un montant en euros — c'est lui
// qui attache la ou les `LigneCalcul` au clic.
//
// Approche retenue : un vrai test DOM sur le rendu final, pas un grep du texte source des
// gabarits. Un scan de fichiers sources (`node:fs`) a été essayé en premier et abandonné : le
// projet de test Angular/Vitest n'a pas les types Node (`tsconfig.spec.json` ne référence pas
// `@types/node`, volontairement absent des dépendances) — voir la tentative dans l'historique de
// ce fichier. Le test DOM ci-dessous est de toute façon plus fidèle à ce qui compte réellement :
// non pas "aucun gabarit ne contient la chaîne dvMontant", mais "aucun montant en euros n'apparaît
// jamais dans le HTML rendu hors du composant de preuve" — il détecterait aussi bien un contournement
// par un autre pipe ou une concaténation de chaîne manuelle.
const BASE = `${environment.apiBaseUrl}/v1`;

/** Parcourt tous les nœuds texte du sous-arbre et retourne ceux qui contiennent le symbole "€"
 * (seul `MontantPipe` en produit dans cette application — voir `ui/montant.pipe.ts`) dont
 * l'élément parent n'est pas descendant d'un `<dv-montant-preuve>`. */
function textesEuroHorsMecanismeDePreuve(racine: HTMLElement): string[] {
  const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  const infractions: string[] = [];
  let noeud: Node | null = marcheur.nextNode();
  while (noeud !== null) {
    const texte = noeud.textContent ?? '';
    if (texte.includes('€') && !noeud.parentElement?.closest('dv-montant-preuve')) {
      infractions.push(texte.trim());
    }
    noeud = marcheur.nextNode();
  }
  return infractions;
}

/** Compte tous les nœuds texte contenant "€", où qu'ils soient — sert à prouver que la détection
 * ci-dessus n'est pas vide (le rendu contient bel et bien des montants). */
function compterTextesEuro(racine: HTMLElement): number {
  const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  let compte = 0;
  let noeud: Node | null = marcheur.nextNode();
  while (noeud !== null) {
    if ((noeud.textContent ?? '').includes('€')) {
      compte += 1;
    }
    noeud = marcheur.nextNode();
  }
  return compte;
}

describe('Aucun montant rendu sans provenance (test structurel, F4)', () => {
  let httpMock: HttpTestingController;

  afterEach(() => {
    httpMock.verify();
  });

  it('sur le cas de référence 01-socle, tout montant en euros affiché est dans <dv-montant-preuve>', () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    const exemple = EXEMPLES.find((e) => e.id === '01')!;
    TestBed.inject(CasStore).chargerExemple(exemple.requete(), exemple.prenoms());
    const fixture = TestBed.createComponent(Resultat);
    fixture.detectChanges();

    (
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Calculer les droits'),
      ) as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    httpMock.expectOne(`${BASE}/simulation`).flush(REPONSE_CAS_01_SOCLE);
    fixture.detectChanges();

    // Preuve que la détection n'est pas vide : sans ça, ce test passerait toujours, qu'importe le
    // bug (voir `annuaire-aucune-fuite.spec.ts` pour la même discipline sur un autre test-clé).
    expect(compterTextesEuro(fixture.nativeElement)).toBeGreaterThan(0);

    expect(textesEuroHorsMecanismeDePreuve(fixture.nativeElement)).toEqual([]);
  });
});
