import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { SimulationResponse } from '../../core/api/devolu-api';
import { problemeInterceptor } from '../../core/api/probleme.interceptor';
import { TYPE_CONFIGURATION_NON_GEREE } from '../../core/api/probleme.types';
import { depuisApi } from '../../domain/montant';
import { MontantPipe } from '../../ui/montant.pipe';
import { CasStore } from '../cas/cas.store';
import { EXEMPLES } from '../cas/fixtures/exemples';
import { REPONSE_CAS_01_SOCLE } from './resultat.fixture';
import { Resultat } from './resultat';

const BASE = `${environment.apiBaseUrl}/v1`;
const PIPE = new MontantPipe();

/** Le texte du montant affiché par le `<dv-montant-preuve>` dont le libellé (annoncé aux lecteurs
 * d'écran) vaut `libelle` — ciblé, plutôt qu'un `toContain` sur toute la page : « 0,00 € » est une
 * sous-chaîne de « 125 000,00 € ». */
function montantAffiche(racine: HTMLElement, libelle: string): string | undefined {
  const widgets = Array.from(racine.querySelectorAll('dv-montant-preuve'));
  const widget = widgets.find(
    (w) => w.querySelector('.sr-only')?.textContent?.trim() === `${libelle} :`,
  );
  return widget?.querySelector('button > span:not(.sr-only)')?.textContent ?? undefined;
}

describe('Resultat', () => {
  let httpMock: HttpTestingController;

  /** Monte l'écran. `avecCas` charge le cas de référence 01 et ses prénoms, comme le ferait un clic
   * sur « Charger » dans la saisie. */
  function creer(avecCas = true) {
    sessionStorage.clear();
    // `withInterceptors([problemeInterceptor])` : sans lui, un `ProblemeDetail` resterait une
    // `HttpErrorResponse` brute (voir `probleme.interceptor.spec.ts`, même montage).
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(withInterceptors([problemeInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    if (avecCas) {
      const exemple = EXEMPLES.find((e) => e.id === '01')!;
      TestBed.inject(CasStore).chargerExemple(exemple.requete(), exemple.prenoms());
    }
    const fixture = TestBed.createComponent(Resultat);
    fixture.detectChanges();
    return fixture;
  }

  function calculer(fixture: ReturnType<typeof creer>, reponse: unknown, options?: object) {
    const bouton = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((b) => b.textContent?.includes('Calculer les droits')) as HTMLButtonElement;
    bouton.click();
    fixture.detectChanges();
    httpMock.expectOne(`${BASE}/simulation`).flush(reponse as object, options);
    fixture.detectChanges();
  }

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('sans cas saisi, invite à en décrire un et n’appelle jamais l’API', () => {
    const fixture = creer(false);
    const texte = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texte).toContain('Aucun cas à calculer pour l');
    // `httpMock.verify()` (afterEach) échoue si une requête est partie.
  });

  it('avec un cas prêt, attend un clic explicite avant d’appeler l’API', () => {
    const fixture = creer();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Le cas est prêt à être calculé',
    );
  });

  it(
    'cas de référence 01-socle : le total (31 388,70 €) en tête, et le conjoint exonéré ' +
      '(0 €, CGI art. 796-0 bis)',
    () => {
      const fixture = creer();
      calculer(fixture, REPONSE_CAS_01_SOCLE);
      const racine = fixture.nativeElement as HTMLElement;

      // Le chiffre qui compte, dans la section d'en-tête — pas n'importe où dans la page.
      const sectionTotal = racine.querySelector('#titre-total')?.closest('section') as HTMLElement;
      expect(montantAffiche(sectionTotal, 'Total des droits de succession')).toBe(
        PIPE.transform(depuisApi('31388.70')),
      );

      // La fiche de Claire : droits nuls, exonération dite en toutes lettres.
      const fiches = Array.from(racine.querySelectorAll('article'));
      const ficheClaire = fiches.find(
        (f) => f.querySelector('h3')?.textContent?.trim() === 'Claire',
      );
      expect(ficheClaire).toBeDefined();
      expect(montantAffiche(ficheClaire!, 'Droits dus — Claire')).toBe(
        PIPE.transform(depuisApi('0')),
      );
      expect(ficheClaire!.textContent).toContain('Exonéré(e)');

      const ficheAlice = fiches.find((f) => f.querySelector('h3')?.textContent?.trim() === 'Alice');
      expect(montantAffiche(ficheAlice!, 'Droits dus — Alice')).toBe(
        PIPE.transform(depuisApi('15694.35')),
      );
    },
  );

  it('ne montre jamais un code d’API brut à la place d’un libellé', () => {
    const fixture = creer();
    calculer(fixture, REPONSE_CAS_01_SOCLE);
    const texte = (fixture.nativeElement as HTMLElement).textContent ?? '';
    // Le titre de la dévolution était « Dévolution civile — quart_pp » avant la refonte.
    expect(texte).not.toContain('quart_pp');
    expect(texte).not.toContain('sans_objet');
    expect(texte).toContain('Le conjoint recueille ¼ en pleine propriété');
  });

  it('un avertissement non nul est affiché en clair, jamais masqué', () => {
    const fixture = creer();
    const reponseDegradee: SimulationResponse = {
      ...REPONSE_CAS_01_SOCLE,
      devolution: null,
      liquidation: null,
      avertissement:
        "La dévolution civile n'a pas pu être calculée pour cette configuration (aucun " +
        'descendant reconnu) — la fiscalité reste néanmoins calculable ci-dessous.',
    };
    calculer(fixture, reponseDegradee);

    const alerte = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement | null;
    expect(alerte).not.toBeNull();
    expect(alerte?.textContent).toContain("n'a pas pu être calculée");
    // `devolution`/`liquidation` à `null` ne font jamais planter le rendu : seules leurs sections
    // disparaissent, les droits (toujours présents) restent affichés.
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Les droits de succession, héritier par héritier',
    );
  });

  it('rien de chiffrable (usufruit sans date de naissance) : aucun « 0 € » présenté comme un total', () => {
    const fixture = creer();
    const reponseVide: SimulationResponse = {
      ...REPONSE_CAS_01_SOCLE,
      liquidation: null,
      fiscalite: { ...REPONSE_CAS_01_SOCLE.fiscalite, total: '0', par_heritier: [] },
      avertissement: "le conjoint 'claire' recueille l'usufruit de la totalité : …",
    };
    calculer(fixture, reponseVide);
    const racine = fixture.nativeElement as HTMLElement;

    expect(racine.querySelector('#titre-total')).toBeNull();
    expect(racine.textContent).toContain("n'a pas pu aller jusqu'au bout");
    expect(racine.querySelector('[role="alert"]')?.textContent).toContain('usufruit');
  });

  it('résultat partiel (succession non chiffrée, assurance-vie chiffrée) : intitulé comme tel', () => {
    const fixture = creer();
    const partiel: SimulationResponse = {
      ...REPONSE_CAS_01_SOCLE,
      liquidation: null,
      avertissement: "le conjoint 'claire' recueille l'usufruit de la totalité : …",
    };
    calculer(fixture, partiel);
    const titre = (fixture.nativeElement as HTMLElement).querySelector('#titre-total');
    expect(titre?.textContent).toContain("legs et l'assurance-vie seulement");
  });

  it('un 422 de validation dit quoi corriger, avec les prénoms', () => {
    const fixture = creer();
    calculer(
      fixture,
      {
        type: 'https://devolu.app/erreurs/requete-invalide',
        title: 'Requête invalide',
        status: 422,
        detail: 'Le corps de la requête ne respecte pas le schéma attendu.',
        erreurs: [
          {
            type: 'value_error',
            loc: ['body'],
            msg: "Value error, la date de naissance de 'claire' est postérieure à la date du décès",
          },
        ],
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    const texte = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texte).toContain('Une donnée du cas est à corriger');
    expect(texte).toContain('La date de naissance de Claire est postérieure à la date du décès');
  });

  it('un refus générique de pydantic nomme le champ en français', () => {
    const fixture = creer();
    calculer(
      fixture,
      {
        type: 'https://devolu.app/erreurs/requete-invalide',
        title: 'Requête invalide',
        status: 422,
        detail: 'Le corps de la requête ne respecte pas le schéma attendu.',
        erreurs: [
          {
            type: 'less_than_equal',
            loc: ['body', 'biens', 0, 'demembrement', 'age_usufruitier'],
            msg: 'Input should be less than or equal to 130',
          },
        ],
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    const texte = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texte).toContain("L'âge de l'usufruitier dépasse la valeur admise");
    expect(texte).not.toContain('Input should be');
  });

  it('un ProblemeDetail « aveu d’ignorance » est une explication, jamais une panne', () => {
    const fixture = creer();
    calculer(
      fixture,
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

    const texte = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texte).toContain('Configuration juridique hors périmètre');
    expect(texte).toContain("n'est pas une panne");
    expect(texte).not.toContain('ne répond pas');
  });
});
