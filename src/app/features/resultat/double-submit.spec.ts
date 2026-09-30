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

const BASE = `${environment.apiBaseUrl}/v1`;

/**
 * Régression F4 (trouvée en vérification indépendante) : deux clics rapprochés sur « Calculer »,
 * SANS laisser Angular re-rendre le `[disabled]` entre les deux — ce qui simule fidèlement une
 * vraie situation de double-clic en mode zoneless, où la mise à jour du DOM après une écriture de
 * signal est asynchrone et suit toujours l'écriture, ne la précède jamais. Sans garde de
 * réentrance dans `calculer()` (`resultat.ts`), ce scénario déclenchait deux requêtes HTTP en vol
 * simultanément, et la réponse arrivant en dernier gagnait — même si elle correspondait à une
 * requête plus ancienne.
 */
describe('Résultat — pas de double-soumission de calculer()', () => {
  it('deux clics rapprochés ne déclenchent qu’une seule requête HTTP', () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    const httpMock = TestBed.inject(HttpTestingController);
    // Un cas prêt à calculer : l'écran propose alors « Calculer les droits ».
    const exemple = EXEMPLES.find((e) => e.id === '01')!;
    TestBed.inject(CasStore).chargerExemple(exemple.requete(), exemple.prenoms());
    const fixture = TestBed.createComponent(Resultat);
    fixture.detectChanges();

    const bouton = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((b) => b.textContent?.includes('Calculer les droits')) as HTMLButtonElement;
    // Deux clics synchrones, sans détection de changements entre les deux : le pire cas plausible
    // d'un double-clic utilisateur avant que le [disabled] ne soit committé au DOM réel.
    bouton.click();
    bouton.click();
    fixture.detectChanges();

    const requete = httpMock.expectOne(`${BASE}/simulation`);
    requete.flush(REPONSE_CAS_01_SOCLE);
    httpMock.verify();
  });
});
