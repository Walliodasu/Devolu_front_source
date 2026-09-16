import { effect } from '@angular/core';
import { patchState, signalStore, withHooks, withMethods, withState } from '@ngrx/signals';

/** Clé `sessionStorage` — volontairement pas `localStorage` : un prénom ne doit pas survivre à la
 * fermeture de l'onglet (voir ADR-005). */
const CLE_STOCKAGE = 'devolu.annuaire';

interface EtatAnnuaire {
  prenoms: Readonly<Record<string, string>>;
}

const ETAT_INITIAL: EtatAnnuaire = {
  prenoms: {},
};

/**
 * Charge l'annuaire persisté au démarrage. Toute anomalie (stockage indisponible, JSON invalide,
 * forme inattendue) dégrade silencieusement vers un annuaire vide plutôt que de faire planter
 * l'application pour une fonctionnalité de confort d'affichage — le pire cas est un `ref` affiché
 * brut au lieu d'un prénom, jamais une page blanche.
 */
function chargerDepuisStockage(): Readonly<Record<string, string>> {
  try {
    const brut = sessionStorage.getItem(CLE_STOCKAGE);
    if (brut === null) {
      return {};
    }
    const valeur: unknown = JSON.parse(brut);
    if (valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur)) {
      return valeur as Record<string, string>;
    }
    return {};
  } catch {
    return {};
  }
}

/**
 * L'annuaire local `ref → prénom` (décision D5, ADR-005) : la **seule** table de tout le front qui
 * associe une identité nominative à une `ref` opaque. Elle vit exclusivement dans ce store et dans
 * `sessionStorage` — jamais dans `core/api/devolu-api.ts`, jamais sérialisée dans le corps, l'URL
 * ou les en-têtes d'une requête sortante (voir `annuaire.store.spec.ts`, qui le prouve
 * empiriquement en inspectant une vraie requête capturée plutôt que de se fier à une relecture de
 * code).
 *
 * Le prénom n'est là que pour l'affichage (`nom.pipe.ts`) : aucune logique métier ni calcul ne le
 * lit jamais.
 */
export const AnnuaireStore = signalStore(
  { providedIn: 'root' },
  withState<EtatAnnuaire>(ETAT_INITIAL),
  withMethods((store) => ({
    /** Associe (ou remplace) le prénom affiché pour une `ref` donnée. */
    nommer(ref: string, prenom: string): void {
      patchState(store, (etat) => ({
        prenoms: { ...etat.prenoms, [ref]: prenom },
      }));
    },
    /** Retire une `ref` de l'annuaire — elle s'affichera de nouveau sous sa forme opaque. */
    oublier(ref: string): void {
      patchState(store, (etat) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { [ref]: _supprime, ...reste } = etat.prenoms;
        return { prenoms: reste };
      });
    },
    /** Vide entièrement l'annuaire (nouveau cas, déconnexion, etc.). */
    oublierTout(): void {
      patchState(store, { prenoms: {} });
    },
  })),
  withHooks({
    onInit(store) {
      patchState(store, { prenoms: chargerDepuisStockage() });

      // Persiste chaque changement d'état — y compris celui ci-dessus, qui réécrit simplement ce
      // qui vient d'être lu (sans effet pratique, sauf à réparer une entrée `sessionStorage`
      // corrompue en la remplaçant par `{}`). Le stockage est un aparté délibérément silencieux :
      // une panne d'écriture (quota dépassé, navigation privée avec `sessionStorage` désactivé)
      // dégrade vers un annuaire mémoire pour la session courante plutôt que de faire planter
      // l'application.
      effect(() => {
        const prenoms = store.prenoms();
        try {
          sessionStorage.setItem(CLE_STOCKAGE, JSON.stringify(prenoms));
        } catch {
          // Volontairement silencieux — voir le commentaire ci-dessus.
        }
      });
    },
  }),
);
