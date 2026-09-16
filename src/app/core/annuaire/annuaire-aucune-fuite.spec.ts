import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { DevolutionApi, SimulationRequest } from '../api/devolu-api';
import { AnnuaireStore } from './annuaire.store';

// Le test le plus important de tout ce lot (F2, décision D5) : la promesse d'ADR-005 tient si et
// seulement si AUCUNE requête sortante ne peut jamais contenir un prénom de l'annuaire. Ce fichier
// le vérifie empiriquement — en capturant une vraie requête HTTP et en inspectant son contenu
// sérialisé — plutôt que de se fier à une relecture de `devolu-api.ts`.

const BASE = `${environment.apiBaseUrl}/v1`;

/**
 * Détecte si un texte sérialisé contient l'un des prénoms de l'annuaire. Extraite en fonction
 * nommée (plutôt qu'inlinée dans chaque `expect`) pour que le test « preuve que la détection n'est
 * pas vide », ci-dessous, exerce EXACTEMENT la même logique que le test-clé — sans ça, un bug dans
 * l'assertion elle-même pourrait la faire toujours passer sans que rien ne le remarque.
 */
function contientUnPrenomDeLAnnuaire(
  texte: string,
  prenoms: Readonly<Record<string, string>>,
): boolean {
  return Object.values(prenoms).some((prenom) => texte.includes(prenom));
}

// Le cas : deux personnes, chacune avec un vrai prénom composé (accents, tiret — les formes qui
// casseraient le plus facilement un remplacement naïf) associé à sa ref dans l'annuaire. La
// requête ci-dessous ne prend QUE `ref`/`vivant`/`handicap` de cette liste, jamais `prenom` — lisez
// `REQUETE` : le champ `prenom` n'y apparaît nulle part, par construction, pas par discipline.
const PERSONNES_DU_CAS: readonly { ref: string; prenom: string; vivant: boolean }[] = [
  { ref: 'p1', prenom: 'Jean-Baptiste', vivant: false },
  { ref: 'p2', prenom: 'Élisabeth', vivant: true },
];

const REQUETE: SimulationRequest = {
  defunt: 'p1',
  as_of: '2026-09-16',
  famille: {
    personnes: PERSONNES_DU_CAS.map(({ ref, vivant }) => ({ ref, vivant, handicap: false })),
  },
  option_conjoint: 'sans_objet',
};

type AppelApi = (api: DevolutionApi, requete: SimulationRequest) => Observable<unknown>;

const ROUTES: readonly (readonly [string, string, AppelApi])[] = [
  ['simuler', 'simulation', (api, r) => api.simuler(r)],
  ['devolution', 'devolution', (api, r) => api.devolution(r)],
  ['liquidation', 'liquidation', (api, r) => api.liquidation(r)],
  ['droits', 'droits', (api, r) => api.droits(r)],
];

describe('Aucun prénom de l’annuaire ne quitte jamais le navigateur (test-clé D5)', () => {
  let api: DevolutionApi;
  let httpMock: HttpTestingController;
  let annuaire: InstanceType<typeof AnnuaireStore>;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    api = TestBed.inject(DevolutionApi);
    httpMock = TestBed.inject(HttpTestingController);
    annuaire = TestBed.inject(AnnuaireStore);

    for (const { ref, prenom } of PERSONNES_DU_CAS) {
      annuaire.nommer(ref, prenom);
    }
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it.each(ROUTES)(
    '%s() : le corps et l’URL capturés ne contiennent aucun prénom de l’annuaire',
    (_nom, segment, appel) => {
      appel(api, REQUETE).subscribe();

      const requeteCapturee = httpMock.expectOne(`${BASE}/${segment}`);
      // Sérialisation complète : corps JSON tel qu'il partirait réellement sur le fil, PLUS
      // l'URL avec ses éventuels paramètres, PLUS les en-têtes — un prénom qui se serait glissé
      // dans l'un ou l'autre doit être détecté, peu importe où. Les en-têtes ont été oubliés dans
      // une première version de ce test (vérification indépendante de F2, 2026-09-16) : une fuite
      // jouet ajoutant un en-tête `X-Debug-Fuite` contenant un prénom faisait passer la suite au
      // vert malgré la fuite, alors que la docstring de ce fichier promettait explicitement de
      // couvrir « un en-tête » (voir `Devolu_back_source/.claude/TODO.md`, section F2).
      const enTetes = requeteCapturee.request.headers
        .keys()
        .map((cle) => `${cle}:${requeteCapturee.request.headers.getAll(cle)?.join(',')}`)
        .join(' ');
      const serialise = `${requeteCapturee.request.urlWithParams} ${JSON.stringify(requeteCapturee.request.body)} ${enTetes}`;

      expect(contientUnPrenomDeLAnnuaire(serialise, annuaire.prenoms())).toBe(false);
      // Assertion redondante mais explicite (la docstring de ce fichier promet ces deux noms
      // précis) : si `contientUnPrenomDeLAnnuaire` avait un bug qui la rendait vide, ces deux
      // lignes échoueraient quand même sur un `toContain` direct.
      expect(serialise).not.toContain('Jean-Baptiste');
      expect(serialise).not.toContain('Élisabeth');

      requeteCapturee.flush({});
    },
  );

  it('la détection n’est pas une tautologie : elle repère bien un prénom si un corps en contenait un', () => {
    // Preuve que `contientUnPrenomDeLAnnuaire` — la fonction utilisée ci-dessus — sait réellement
    // distinguer un corps propre d'un corps corrompu, et ne renvoie pas simplement `false` tout le
    // temps. Simule le bug qu'on redoute (un commentaire de debug, un futur champ mal peuplé) sans
    // toucher à `devolu-api.ts` : c'est un test de la fonction de détection elle-même.
    const prenoms = { p1: 'Jean-Baptiste', p2: 'Élisabeth' };
    const corpsCorrompu = JSON.stringify({
      defunt: 'p1',
      note_debug: 'Dossier concernant Jean-Baptiste et son épouse',
    });

    expect(contientUnPrenomDeLAnnuaire(corpsCorrompu, prenoms)).toBe(true);
  });

  it('un corps qui ne contient que des refs, sans aucun prénom connu, est bien jugé propre', () => {
    const prenoms = { p1: 'Jean-Baptiste', p2: 'Élisabeth' };
    const corpsPropre = JSON.stringify(REQUETE);

    expect(contientUnPrenomDeLAnnuaire(corpsPropre, prenoms)).toBe(false);
  });
});
