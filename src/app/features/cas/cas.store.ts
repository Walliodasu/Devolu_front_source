import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';

import { AnnuaireStore } from '../../core/annuaire/annuaire.store';
import { nouvelleRef } from '../../core/annuaire/ref.factory';
import {
  Bien,
  Contrat,
  Demembrement,
  Donation,
  Legs,
  LienConjoint,
  LienEnfant,
  LienPacs,
  OptionConjoint,
  Personne,
  Prime,
  RegimeMatrimonial,
  SimulationRequest,
} from './cas.types';

interface EtatCas {
  readonly defunt: string | null;
  readonly asOf: string;
  readonly optionConjoint: OptionConjoint;
  readonly personnes: readonly Personne[];
  readonly liensEnfant: readonly LienEnfant[];
  readonly liensConjoint: readonly LienConjoint[];
  readonly liensPacs: readonly LienPacs[];
  readonly biens: readonly Bien[];
  readonly donations: readonly Donation[];
  readonly legs: readonly Legs[];
  readonly contrats: readonly Contrat[];
}

/** `as_of` par défaut : aujourd'hui, au format `AAAA-MM-JJ` attendu par l'API (`Format: date`). */
function dateDuJour(): string {
  return new Date().toISOString().slice(0, 10);
}

const ETAT_INITIAL: EtatCas = {
  defunt: null,
  asOf: dateDuJour(),
  optionConjoint: 'sans_objet',
  personnes: [],
  liensEnfant: [],
  liensConjoint: [],
  liensPacs: [],
  biens: [],
  donations: [],
  legs: [],
  contrats: [],
};

/**
 * L'état du cas en cours de saisie (F3), en signaux, typé sur les schémas générés depuis
 * `openapi.d.ts` — jamais un `FormGroup`/`FormControl` (`@angular/forms`) : ce projet a choisi les
 * signaux comme unique mécanisme d'état réactif (zoneless, voir `app.config.ts`), et un formulaire
 * réactif classique réintroduirait une seconde source de vérité (le `FormGroup` d'un côté, l'état
 * métier de l'autre) sans bénéfice ici — aucune validation asynchrone, aucun contrôle personnalisé
 * complexe ne justifie le coût de `ReactiveFormsModule`.
 *
 * **Aucun prénom ici** : `Personne.ref` est la seule identité que ce store connaît. Le prénom saisi
 * pour l'affichage vit exclusivement dans `AnnuaireStore` (`core/annuaire/`, décision D5) — voir
 * `personne-form.ts`, qui écrit dans les deux stores séparément.
 *
 * `providedIn: 'root'` — comme `AnnuaireStore` : ce POC n'a besoin que d'un seul cas en cours de
 * saisie à la fois, pas d'une instance par composant.
 */
export const CasStore = signalStore(
  { providedIn: 'root' },
  withState<EtatCas>(ETAT_INITIAL),
  withComputed((store) => ({
    /**
     * Le `SimulationRequest` assemblé depuis l'état courant — recalculé à chaque changement,
     * jamais construit à la main ailleurs dans le code (une seule fonction de sérialisation).
     */
    requete: computed<SimulationRequest>(() => ({
      defunt: store.defunt() ?? '',
      as_of: store.asOf(),
      famille: {
        personnes: [...store.personnes()],
        liens_enfant: [...store.liensEnfant()],
        liens_conjoint: [...store.liensConjoint()],
        liens_pacs: [...store.liensPacs()],
      },
      biens: [...store.biens()],
      donations: [...store.donations()],
      legs: [...store.legs()],
      contrats: [...store.contrats()],
      option_conjoint: store.optionConjoint(),
    })),
  })),
  withMethods((store) => {
    const annuaire = inject(AnnuaireStore);

    /** Purge toute trace de `ref` disparue — un ref retiré ne doit jamais rester pendant nulle
     * part ailleurs dans l'état (liens, biens, donations, legs, contrats, défunt). */
    function purgerRef(ref: string): void {
      patchState(store, (etat) => ({
        defunt: etat.defunt === ref ? null : etat.defunt,
        liensEnfant: etat.liensEnfant.filter((l) => l.enfant !== ref && l.parent !== ref),
        liensConjoint: etat.liensConjoint.filter((l) => l.epoux_a !== ref && l.epoux_b !== ref),
        liensPacs: etat.liensPacs.filter((l) => l.partenaire_a !== ref && l.partenaire_b !== ref),
        // Un bien n'a qu'un seul propriétaire réel : si `ref` est le tiers d'un démembrement, le
        // bien reste (son propriétaire, lui, existe toujours) — seul le démembrement devenu
        // orphelin est effacé, jamais le bien entier (sans quoi retirer un usufruitier ferait
        // disparaître à tort le patrimoine du nu-propriétaire restant, ou inversement).
        biens: etat.biens
          .filter((b) => b.proprietaire !== ref)
          .map((b) => (b.demembrement?.tiers_ref === ref ? { ...b, demembrement: null } : b)),
        donations: etat.donations.filter((d) => d.consentie_par !== ref && d.consentie_a !== ref),
        legs: etat.legs.filter((l) => l.consenti_par !== ref && l.consenti_a !== ref),
        contrats: etat.contrats
          .filter((c) => c.souscripteur !== ref)
          .map((c) => ({
            ...c,
            beneficiaires: c.beneficiaires?.filter((b) => b !== ref),
          })),
      }));
      annuaire.oublier(ref);
    }

    return {
      // --- Personnes -------------------------------------------------------------------------
      /** Ajoute une personne vide et retourne sa `ref` fraîchement générée (jamais dérivée d'un
       * prénom — voir `ref.factory.ts`). L'appelant associe ensuite un prénom via
       * `AnnuaireStore.nommer(ref, prenom)`, jamais stocké ici. */
      ajouterPersonne(): string {
        const ref = nouvelleRef('p');
        const personne: Personne = { ref, vivant: true, date_naissance: null, handicap: false };
        patchState(store, (etat) => ({ personnes: [...etat.personnes, personne] }));
        return ref;
      },
      retirerPersonne(ref: string): void {
        patchState(store, (etat) => ({
          personnes: etat.personnes.filter((p) => p.ref !== ref),
        }));
        purgerRef(ref);
      },
      majPersonne(ref: string, patch: Partial<Omit<Personne, 'ref'>>): void {
        patchState(store, (etat) => ({
          personnes: etat.personnes.map((p) => (p.ref === ref ? { ...p, ...patch } : p)),
        }));
      },

      // --- Identification du cas ---------------------------------------------------------------
      /** Désigne `ref` comme défunt — le passe aussi à `vivant: false` : un défunt vivant est une
       * contradiction structurelle, pas une règle de calcul (aucune arithmétique fiscale ici). */
      definirDefunt(ref: string | null): void {
        patchState(store, (etat) => ({
          defunt: ref,
          personnes:
            ref === null
              ? etat.personnes
              : etat.personnes.map((p) => (p.ref === ref ? { ...p, vivant: false } : p)),
        }));
      },
      definirAsOf(asOf: string): void {
        patchState(store, { asOf });
      },
      definirOptionConjoint(option: OptionConjoint): void {
        patchState(store, { optionConjoint: option });
      },

      // --- Liens -------------------------------------------------------------------------------
      ajouterLienEnfant(enfant: string, parent: string): void {
        patchState(store, (etat) => ({
          liensEnfant: [...etat.liensEnfant, { enfant, parent }],
        }));
      },
      retirerLienEnfant(index: number): void {
        patchState(store, (etat) => ({
          liensEnfant: etat.liensEnfant.filter((_, i) => i !== index),
        }));
      },
      ajouterLienConjoint(epouxA: string, epouxB: string, regime: RegimeMatrimonial): void {
        patchState(store, (etat) => ({
          liensConjoint: [...etat.liensConjoint, { epoux_a: epouxA, epoux_b: epouxB, regime }],
        }));
      },
      retirerLienConjoint(index: number): void {
        patchState(store, (etat) => ({
          liensConjoint: etat.liensConjoint.filter((_, i) => i !== index),
        }));
      },
      ajouterLienPacs(partenaireA: string, partenaireB: string): void {
        patchState(store, (etat) => ({
          liensPacs: [...etat.liensPacs, { partenaire_a: partenaireA, partenaire_b: partenaireB }],
        }));
      },
      retirerLienPacs(index: number): void {
        patchState(store, (etat) => ({
          liensPacs: etat.liensPacs.filter((_, i) => i !== index),
        }));
      },

      // --- Biens -------------------------------------------------------------------------------
      ajouterBien(proprietaire: string): string {
        const ref = nouvelleRef('bien');
        const bien: Bien = {
          ref,
          proprietaire,
          valeur_pleine_propriete: '0',
          propre_ou_commun: 'propre',
          demembrement: null,
        };
        patchState(store, (etat) => ({ biens: [...etat.biens, bien] }));
        return ref;
      },
      retirerBien(ref: string): void {
        patchState(store, (etat) => ({ biens: etat.biens.filter((b) => b.ref !== ref) }));
      },
      majBien(ref: string, patch: Partial<Omit<Bien, 'ref'>>): void {
        patchState(store, (etat) => ({
          biens: etat.biens.map((b) => (b.ref === ref ? { ...b, ...patch } : b)),
        }));
      },
      definirDemembrement(ref: string, demembrement: Demembrement | null): void {
        patchState(store, (etat) => ({
          biens: etat.biens.map((b) => (b.ref === ref ? { ...b, demembrement } : b)),
        }));
      },
      // --- Donations / legs / contrats ---------------------------------------------------------
      ajouterDonation(consentiePar: string, consentieA: string): string {
        const ref = nouvelleRef('don');
        const donation: Donation = {
          ref,
          consentie_par: consentiePar,
          consentie_a: consentieA,
          date: dateDuJour(),
          montant: '0',
        };
        patchState(store, (etat) => ({ donations: [...etat.donations, donation] }));
        return ref;
      },
      retirerDonation(ref: string): void {
        patchState(store, (etat) => ({
          donations: etat.donations.filter((d) => d.ref !== ref),
        }));
      },
      majDonation(ref: string, patch: Partial<Omit<Donation, 'ref'>>): void {
        patchState(store, (etat) => ({
          donations: etat.donations.map((d) => (d.ref === ref ? { ...d, ...patch } : d)),
        }));
      },

      /** `Legs` n'a pas de `ref` dans le schéma API (voir `openapi.d.ts`) — retrait et mise à jour
       * se font donc par position dans la liste, jamais par identité. */
      ajouterLegs(consentiPar: string, consentiA: string): void {
        const legs: Legs = { consenti_par: consentiPar, consenti_a: consentiA, montant: '0' };
        patchState(store, (etat) => ({ legs: [...etat.legs, legs] }));
      },
      retirerLegs(index: number): void {
        patchState(store, (etat) => ({ legs: etat.legs.filter((_, i) => i !== index) }));
      },
      majLegs(index: number, patch: Partial<Legs>): void {
        patchState(store, (etat) => ({
          legs: etat.legs.map((l, i) => (i === index ? { ...l, ...patch } : l)),
        }));
      },

      ajouterContrat(souscripteur: string): string {
        const ref = nouvelleRef('contrat');
        const contrat: Contrat = { ref, souscripteur, primes: [], beneficiaires: [] };
        patchState(store, (etat) => ({ contrats: [...etat.contrats, contrat] }));
        return ref;
      },
      retirerContrat(ref: string): void {
        patchState(store, (etat) => ({
          contrats: etat.contrats.filter((c) => c.ref !== ref),
        }));
      },
      majContrat(ref: string, patch: Partial<Omit<Contrat, 'ref' | 'primes'>>): void {
        patchState(store, (etat) => ({
          contrats: etat.contrats.map((c) => (c.ref === ref ? { ...c, ...patch } : c)),
        }));
      },
      ajouterPrime(contratRef: string): string {
        const ref = nouvelleRef('prime');
        const prime: Prime = {
          ref,
          montant: '0',
          date_versement: dateDuJour(),
          age_souscripteur_au_versement: 0,
        };
        patchState(store, (etat) => ({
          contrats: etat.contrats.map((c) =>
            c.ref === contratRef ? { ...c, primes: [...(c.primes ?? []), prime] } : c,
          ),
        }));
        return ref;
      },
      majPrime(contratRef: string, primeRef: string, patch: Partial<Omit<Prime, 'ref'>>): void {
        patchState(store, (etat) => ({
          contrats: etat.contrats.map((c) =>
            c.ref === contratRef
              ? {
                  ...c,
                  primes: (c.primes ?? []).map((p) =>
                    p.ref === primeRef ? { ...p, ...patch } : p,
                  ),
                }
              : c,
          ),
        }));
      },
      retirerPrime(contratRef: string, primeRef: string): void {
        patchState(store, (etat) => ({
          contrats: etat.contrats.map((c) =>
            c.ref === contratRef
              ? { ...c, primes: (c.primes ?? []).filter((p) => p.ref !== primeRef) }
              : c,
          ),
        }));
      },

      // --- Cycle de vie du formulaire -----------------------------------------------------------
      /** Remet le cas à zéro — utilisé par le bouton « nouveau cas » et par les tests. N'oublie
       * jamais l'annuaire tout seul : appeler `AnnuaireStore.oublierTout()` séparément si voulu,
       * cette méthode ne touche qu'à l'état structurel du cas. */
      reinitialiser(): void {
        patchState(store, { ...ETAT_INITIAL, asOf: dateDuJour() });
      },
      /** Charge un `SimulationRequest` déjà construit (fixture, cas repris) tel quel dans le store —
       * utilisé par les tests de fixtures et par un futur bouton « charger un exemple ». */
      chargerRequete(requete: SimulationRequest): void {
        patchState(store, {
          defunt: requete.defunt,
          asOf: requete.as_of,
          optionConjoint: requete.option_conjoint,
          personnes: requete.famille.personnes,
          liensEnfant: requete.famille.liens_enfant ?? [],
          liensConjoint: requete.famille.liens_conjoint ?? [],
          liensPacs: requete.famille.liens_pacs ?? [],
          biens: requete.biens ?? [],
          donations: requete.donations ?? [],
          legs: requete.legs ?? [],
          contrats: requete.contrats ?? [],
        });
      },
    };
  }),
);
