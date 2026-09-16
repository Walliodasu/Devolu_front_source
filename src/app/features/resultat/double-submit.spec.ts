import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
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
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Resultat);
    fixture.detectChanges();

    const bouton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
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
