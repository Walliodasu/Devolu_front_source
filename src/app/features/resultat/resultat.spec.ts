import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { problemeInterceptor } from '../../core/api/probleme.interceptor';
import { SimulationResponse } from '../../core/api/devolu-api';
import { TYPE_CONFIGURATION_NON_GEREE } from '../../core/api/probleme.types';
import { depuisApi } from '../../domain/montant';
import { MontantPipe } from '../../ui/montant.pipe';
import { REPONSE_CAS_01_SOCLE } from './resultat.fixture';
import { Resultat } from './resultat';

const BASE = `${environment.apiBaseUrl}/v1`;
const PIPE = new MontantPipe();

/** Isole le texte du montant affiché par le widget `<dv-montant-preuve dvLibelle="...">` dont le
 * `dvLibelle` correspond, à l'intérieur de `conteneur` (typiquement une `<tr>`) — plutôt qu'un
 * `toContain` sur tout le texte de la ligne, qui peut matcher une sous-chaîne d'un AUTRE montant
 * de la même ligne par accident (ex. "0,00 €" est une sous-chaîne de "125 000,00 €"). */
function montantAfficheParLibelle(
  conteneur: HTMLElement | undefined,
  libelle: string,
): string | undefined {
  const widgets = Array.from(conteneur?.querySelectorAll('dv-montant-preuve') ?? []);
  const widget = widgets.find(
    (w) => w.querySelector('.sr-only')?.textContent?.trim() === `${libelle} :`,
  );
  const spanMontant = widget?.querySelector('button > span:not(.sr-only)');
  return spanMontant?.textContent ?? undefined;
}

describe('Resultat', () => {
  let httpMock: HttpTestingController;

  function creerComposant() {
    // `withInterceptors([problemeInterceptor])` : sans lui, `Resultat` ne recevrait jamais le
    // `ProblemeDetail` typé que `app.config.ts` garantit en production — seulement une
    // `HttpErrorResponse` brute (voir `probleme.interceptor.spec.ts`, même montage).
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([problemeInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Resultat);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    httpMock.verify();
  });

  it('affiche un message d’attente et n’appelle pas l’API avant le clic sur « Calculer »', () => {
    const fixture = creerComposant();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      "Complétez le cas dans l'écran de saisie",
    );
  });

  it(
    'cas de référence 01-socle : affiche le total des droits (31 388,70 €) et ' +
      "l'exonération totale du conjoint (0 €, CGI art. 796-0 bis)",
    () => {
      const fixture = creerComposant();
      (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
      fixture.detectChanges();

      httpMock.expectOne(`${BASE}/simulation`).flush(REPONSE_CAS_01_SOCLE);
      fixture.detectChanges();

      // Le total des droits : cherché précisément dans la ligne "Total des droits dus", pas
      // n'importe où dans la page (un `toContain` global serait vrai même si le chiffre
      // apparaissait au mauvais endroit).
      const dts = Array.from(fixture.nativeElement.querySelectorAll('dt')) as HTMLElement[];
      const dtTotal = dts.find((dt) => dt.textContent?.includes('Total des droits dus'));
      const ddTotal = dtTotal?.nextElementSibling as HTMLElement | null | undefined;
      expect(ddTotal?.textContent).toContain(PIPE.transform(depuisApi('31388.70')));

      // Le conjoint (claire) : droits dus nuls — cherché dans sa ligne du TABLEAU DE FISCALITÉ
      // précisément (scope : `dv-carte` dont le titre contient "Fiscalité"), jamais dans le
      // tableau de dévolution civile juste au-dessus, qui contient aussi une ligne "claire" (sa
      // quote-part, 1/4) : un `querySelectorAll('tbody tr')` non scopé matcherait cette ligne-là
      // en premier et validerait le test pour la mauvaise raison — bug trouvé en écrivant ce test.
      const cartes = Array.from(
        fixture.nativeElement.querySelectorAll('dv-carte'),
      ) as HTMLElement[];
      const carteFiscalite = cartes.find((carte) =>
        carte.querySelector('h3')?.textContent?.includes('Fiscalité'),
      );
      const lignesTableau = Array.from(
        carteFiscalite?.querySelectorAll('tbody tr') ?? [],
      ) as HTMLElement[];
      expect(lignesTableau.length).toBe(3); // preuve que le scope trouve bien les 3 héritiers

      // Ciblé sur le widget "Droits dus" précisément (pas un `toContain` sur toute la ligne) :
      // "0,00 €" est une sous-chaîne de "125 000,00 €" (la part brute de claire, elle-même non
      // nulle) — un `toContain` non ciblé aurait validé ce test pour la mauvaise raison. Trouvé en
      // écrivant ce test, corrigé ici plutôt que de laisser passer une assertion qui ne prouve pas
      // ce qu'elle prétend prouver.
      const ligneClaire = lignesTableau.find((tr) => tr.textContent?.includes('claire'));
      expect(montantAfficheParLibelle(ligneClaire, 'Droits dus')).toBe(
        PIPE.transform(depuisApi('0')),
      );

      const ligneAlice = lignesTableau.find((tr) => tr.textContent?.includes('alice'));
      expect(montantAfficheParLibelle(ligneAlice, 'Droits dus')).toBe(
        PIPE.transform(depuisApi('15694.35')),
      );
    },
  );

  it('un avertissement non nul est affiché en clair, jamais masqué', () => {
    const fixture = creerComposant();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();

    const reponseDegradee: SimulationResponse = {
      ...REPONSE_CAS_01_SOCLE,
      devolution: null,
      liquidation: null,
      avertissement:
        "La dévolution civile n'a pas pu être calculée pour cette configuration (aucun " +
        'descendant reconnu) — la fiscalité reste néanmoins calculable ci-dessous.',
    };
    httpMock.expectOne(`${BASE}/simulation`).flush(reponseDegradee);
    fixture.detectChanges();

    const alerte = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement | null;
    expect(alerte).not.toBeNull();
    expect(alerte?.textContent).toContain("n'a pas pu être calculée");
    // La dégradation `devolution`/`liquidation` à `null` (décrite par `SimulationResponse` dans
    // openapi.d.ts) ne doit jamais faire planter le rendu — seules les sections dévolution civile
    // et masse civile disparaissent, la fiscalité (toujours non nulle) reste affichée.
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Fiscalité (droits de mutation)',
    );
  });

  it('un ProblemeDetail « aveu d’ignorance » est rendu comme une explication, jamais comme une panne', () => {
    const fixture = creerComposant();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();

    httpMock.expectOne(`${BASE}/simulation`).flush(
      {
        type: TYPE_CONFIGURATION_NON_GEREE,
        title: 'Configuration juridique hors périmètre',
        status: 422,
        detail: "Le régime matrimonial 'communaute_universelle' n'est pas couvert.",
      },
      {
        status: 422,
        statusText: 'Unprocessable Content',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    fixture.detectChanges();

    const texte = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texte).toContain('Configuration juridique hors périmètre');
    expect(texte).toContain("n'est pas une panne");
    expect(texte).not.toContain('erreur inattendue');
  });
});
