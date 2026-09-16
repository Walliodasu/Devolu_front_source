import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AnnuaireStore } from './annuaire.store';

const CLE_STOCKAGE = 'devolu.annuaire';

describe('AnnuaireStore', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  describe('mutations', () => {
    it('nommer() associe un prénom à une ref, lisible via le signal prenoms', () => {
      const annuaire = TestBed.inject(AnnuaireStore);
      annuaire.nommer('p1', 'Jean');
      expect(annuaire.prenoms()).toEqual({ p1: 'Jean' });
    });

    it('nommer() sur une ref déjà connue remplace le prénom, ne l’ajoute pas en double', () => {
      const annuaire = TestBed.inject(AnnuaireStore);
      annuaire.nommer('p1', 'Jean');
      annuaire.nommer('p1', 'Jean-Baptiste');
      expect(annuaire.prenoms()).toEqual({ p1: 'Jean-Baptiste' });
    });

    it('nommer() sur deux refs distinctes conserve les deux entrées', () => {
      const annuaire = TestBed.inject(AnnuaireStore);
      annuaire.nommer('p1', 'Jean');
      annuaire.nommer('p2', 'Élisabeth');
      expect(annuaire.prenoms()).toEqual({ p1: 'Jean', p2: 'Élisabeth' });
    });

    it('oublier() retire une ref précise sans toucher aux autres', () => {
      const annuaire = TestBed.inject(AnnuaireStore);
      annuaire.nommer('p1', 'Jean');
      annuaire.nommer('p2', 'Élisabeth');
      annuaire.oublier('p1');
      expect(annuaire.prenoms()).toEqual({ p2: 'Élisabeth' });
    });

    it('oublier() sur une ref absente ne lève pas et laisse l’état inchangé', () => {
      const annuaire = TestBed.inject(AnnuaireStore);
      annuaire.nommer('p1', 'Jean');
      annuaire.oublier('ref_inconnue');
      expect(annuaire.prenoms()).toEqual({ p1: 'Jean' });
    });

    it('oublierTout() vide entièrement l’annuaire', () => {
      const annuaire = TestBed.inject(AnnuaireStore);
      annuaire.nommer('p1', 'Jean');
      annuaire.nommer('p2', 'Élisabeth');
      annuaire.oublierTout();
      expect(annuaire.prenoms()).toEqual({});
    });
  });

  describe('persistance sessionStorage (écriture)', () => {
    it('écrit chaque changement d’état dans sessionStorage, sous la clé devolu.annuaire', () => {
      const annuaire = TestBed.inject(AnnuaireStore);
      annuaire.nommer('p1', 'Jean');
      TestBed.tick(); // flush l’effet de persistance (asynchrone par défaut)

      const brut = sessionStorage.getItem(CLE_STOCKAGE);
      expect(brut).not.toBeNull();
      expect(JSON.parse(brut as string)).toEqual({ p1: 'Jean' });
    });

    it('oublierTout() se répercute jusque dans sessionStorage', () => {
      const annuaire = TestBed.inject(AnnuaireStore);
      annuaire.nommer('p1', 'Jean');
      TestBed.tick();
      annuaire.oublierTout();
      TestBed.tick();

      expect(JSON.parse(sessionStorage.getItem(CLE_STOCKAGE) as string)).toEqual({});
    });

    it('n’écrit jamais dans localStorage — un prénom ne doit pas survivre à la fermeture de l’onglet', () => {
      const annuaire = TestBed.inject(AnnuaireStore);
      annuaire.nommer('p1', 'Jean');
      TestBed.tick();

      expect(localStorage.getItem(CLE_STOCKAGE)).toBeNull();
    });
  });

  describe('chargement au démarrage (onInit)', () => {
    it('reprend un annuaire pré-existant dans sessionStorage à la création du store', () => {
      sessionStorage.setItem(CLE_STOCKAGE, JSON.stringify({ p1: 'Jean', p2: 'Élisabeth' }));

      const annuaire = TestBed.inject(AnnuaireStore);

      expect(annuaire.prenoms()).toEqual({ p1: 'Jean', p2: 'Élisabeth' });
    });

    it('démarre sur un annuaire vide quand sessionStorage ne contient rien pour cette clé', () => {
      const annuaire = TestBed.inject(AnnuaireStore);
      expect(annuaire.prenoms()).toEqual({});
    });

    it('démarre sur un annuaire vide si le contenu stocké n’est pas un JSON valide', () => {
      sessionStorage.setItem(CLE_STOCKAGE, '{ceci n’est pas du json');
      const annuaire = TestBed.inject(AnnuaireStore);
      expect(annuaire.prenoms()).toEqual({});
    });

    it('démarre sur un annuaire vide si le contenu stocké est un JSON valide mais de forme inattendue', () => {
      // Un tableau ou une valeur scalaire sont un JSON.parse valide mais pas la forme
      // Record<string, string> attendue.
      sessionStorage.setItem(CLE_STOCKAGE, JSON.stringify(['p1', 'p2']));
      const annuaire = TestBed.inject(AnnuaireStore);
      expect(annuaire.prenoms()).toEqual({});
    });
  });

  describe('dégradation silencieuse quand sessionStorage lève', () => {
    it('la lecture au démarrage tolère un sessionStorage.getItem qui lève, sans planter', () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('sessionStorage indisponible (navigation privée, par exemple)');
      });

      let annuaire: InstanceType<typeof AnnuaireStore> | undefined;
      expect(() => {
        annuaire = TestBed.inject(AnnuaireStore);
      }).not.toThrow();
      expect(annuaire?.prenoms()).toEqual({});
    });

    it('l’écriture tolère un sessionStorage.setItem qui lève, et l’état en mémoire reste correct', () => {
      const annuaire = TestBed.inject(AnnuaireStore);

      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('quota dépassé');
      });

      expect(() => {
        annuaire.nommer('p1', 'Jean');
        TestBed.tick();
      }).not.toThrow();

      // Dégradation vers un annuaire mémoire : la mutation reste visible via le signal, même si
      // la persistance a échoué en silence.
      expect(annuaire.prenoms()).toEqual({ p1: 'Jean' });
    });
  });
});
