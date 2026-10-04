import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';

import { AnnuaireStore } from '../../core/annuaire/annuaire.store';
import { nouvelleRef } from '../../core/annuaire/ref.factory';
import {
  Bien,
  Contrat,
  Demembrement,
  Donation,
  FiliationEnfant,
  Legs,
  LienConjoint,
  LienEnfant,
  LienPacs,
  LigneRepresentation,
  OptionConjoint,
  Personne,
  Prime,
  RegimeMatrimonial,
  SimulationRequest,
  SituationConjugale,
} from './cas.types';

interface EtatCas {
  readonly defunt: string | null;
  readonly asOf: string;
  /**
   * `null` signifie **inconnu** : la question de l'article 757 se pose peut-être, mais
   * l'utilisateur n'y a pas répondu. C'est un état distinct de `'sans_objet'` (« la question ne se
   * pose pas », un fait connu) — voir la docstring de `requete` pour ce qui est effectivement
   * transmis à l'API dans chaque cas.
   */
  readonly optionConjoint: OptionConjoint | null;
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
  optionConjoint: null,
  personnes: [],
  liensEnfant: [],
  liensConjoint: [],
  liensPacs: [],
  biens: [],
  donations: [],
  legs: [],
  contrats: [],
};

/** L'autre extrémité d'un lien conjugal (mariage ou PACS) impliquant `ref`, s'il en existe un. */
function conjointDe(
  ref: string | null,
  liensConjoint: readonly LienConjoint[],
  liensPacs: readonly LienPacs[],
): string | null {
  if (ref === null) {
    return null;
  }
  for (const lien of liensConjoint) {
    if (lien.epoux_a === ref) return lien.epoux_b;
    if (lien.epoux_b === ref) return lien.epoux_a;
  }
  for (const lien of liensPacs) {
    if (lien.partenaire_a === ref) return lien.partenaire_b;
    if (lien.partenaire_b === ref) return lien.partenaire_a;
  }
  return null;
}

/** Les enfants directs de `parent`, dans l'ordre où les liens ont été saisis. */
function enfantsDirects(parent: string, liensEnfant: readonly LienEnfant[]): readonly string[] {
  const vus = new Set<string>();
  const refs: string[] = [];
  for (const lien of liensEnfant) {
    if (lien.parent === parent && !vus.has(lien.enfant)) {
      vus.add(lien.enfant);
      refs.push(lien.enfant);
    }
  }
  return refs;
}

/**
 * Convertit la réponse « de qui est-il l'enfant ? » en liens de filiation concrets. `'conjoint'`
 * sans conjoint saisi ne produit **aucun** lien plutôt qu'un lien inventé vers le défunt : mieux
 * vaut une personne visiblement non rattachée qu'une filiation fausse et silencieuse.
 */
function liensDeFiliation(
  enfant: string,
  filiation: FiliationEnfant,
  defunt: string | null,
  conjoint: string | null,
): readonly LienEnfant[] {
  const parents: string[] = [];
  if (filiation !== 'conjoint' && defunt !== null) parents.push(defunt);
  if (filiation !== 'defunt' && conjoint !== null) parents.push(conjoint);
  return parents.map((parent) => ({ enfant, parent }));
}

/**
 * L'état du cas en cours de saisie (F3), en signaux, typé sur les schémas générés depuis
 * `openapi.d.ts` — jamais un `FormGroup`/`FormControl` (`@angular/forms`) : ce projet a choisi les
 * signaux comme unique mécanisme d'état réactif (zoneless, voir `app.config.ts`), et un formulaire
 * réactif classique réintroduirait une seconde source de vérité (le `FormGroup` d'un côté, l'état
 * métier de l'autre) sans bénéfice ici — aucune validation asynchrone, aucun contrôle personnalisé
 * complexe ne justifie le coût de `ReactiveFormsModule`.
 *
 * **Aucun prénom ici** : `Personne.ref` est la seule identité que ce store connaît. Le prénom saisi
 * pour l'affichage vit exclusivement dans `AnnuaireStore` (`core/annuaire/`, décision D5).
 *
 * Deux niveaux d'API cohabitent délibérément :
 *
 * - les **primitives structurelles** (`ajouterPersonne`, `ajouterLienEnfant`, `majBien`…), qui
 *   collent au schéma de l'API et servent aux fixtures, aux tests et aux écrans techniques ;
 * - les **gestes du parcours** (`ajouterEnfant`, `definirSituationConjugale`,
 *   `ajouterDescendant`…), qui parlent famille et composent les primitives. L'écran de saisie
 *   n'utilise que ceux-là : « ajouter un enfant » est *un* geste, jamais « créer une personne »
 *   puis « créer un lien » comme le faisait le formulaire d'origine, qui transcrivait le schéma.
 *
 * `providedIn: 'root'` — comme `AnnuaireStore` : ce POC n'a besoin que d'un seul cas en cours de
 * saisie à la fois, pas d'une instance par composant.
 */
/** Hors mariage, un bien ne peut être commun : il redevient propre. Sans ça, quitter « Marié(e) »
 * laissait un bien commun que l'écran ne permettait plus de corriger (le choix de nature n'est
 * proposé qu'aux mariés), et le calcul s'arrêtait faute de régime matrimonial. */
function sansBienCommun<T extends { propre_ou_commun?: string }>(biens: readonly T[]): T[] {
  return biens.map((b) =>
    b.propre_ou_commun === 'commun' ? { ...b, propre_ou_commun: 'propre' } : b,
  );
}

export const CasStore = signalStore(
  { providedIn: 'root' },
  withState<EtatCas>(ETAT_INITIAL),

  // --- Lecture de la famille ------------------------------------------------------------------
  withComputed((store) => ({
    /** La `ref` du conjoint ou partenaire du défunt, mariage ou PACS confondus. */
    conjointRef: computed(() =>
      conjointDe(store.defunt(), store.liensConjoint(), store.liensPacs()),
    ),
    /** Les enfants dont le défunt est parent, dans l'ordre de saisie. */
    enfantsDuDefunt: computed(() => {
      const defunt = store.defunt();
      return defunt === null ? [] : enfantsDirects(defunt, store.liensEnfant());
    }),
    situationConjugale: computed<SituationConjugale>(() => {
      const defunt = store.defunt();
      if (defunt === null) return 'aucun';
      if (store.liensConjoint().some((l) => l.epoux_a === defunt || l.epoux_b === defunt)) {
        return 'marie';
      }
      if (store.liensPacs().some((l) => l.partenaire_a === defunt || l.partenaire_b === defunt)) {
        return 'pacse';
      }
      return 'aucun';
    }),
    regimeMatrimonial: computed<RegimeMatrimonial>(() => {
      const defunt = store.defunt();
      const lien = store.liensConjoint().find((l) => l.epoux_a === defunt || l.epoux_b === defunt);
      return lien?.regime ?? 'communaute_reduite_acquets';
    }),
  })),

  withComputed((store) => ({
    conjoint: computed(() => store.personnes().find((p) => p.ref === store.conjointRef()) ?? null),
    /** Enfants du défunt **et** enfants du seul conjoint : le foyer tel que l'écran le présente. */
    enfantsDuFoyer: computed(() => {
      const conjointRef = store.conjointRef();
      const duConjoint =
        conjointRef === null ? [] : enfantsDirects(conjointRef, store.liensEnfant());
      const toutes = new Set([...store.enfantsDuDefunt(), ...duConjoint]);
      // Ordonnés comme `personnes` plutôt que comme les liens : c'est l'ordre dans lequel
      // l'utilisateur a créé les gens, donc celui qu'il s'attend à retrouver à l'écran.
      return store
        .personnes()
        .map((p) => p.ref)
        .filter((ref) => toutes.has(ref));
    }),
  })),

  withComputed((store) => ({
    conjointSurvivant: computed(() => store.conjoint()?.vivant === true),
    /**
     * L'option de l'article 757 n'existe que si le conjoint **marié** survit et que *tous* les
     * enfants du défunt sont aussi les siens (art. 757 al. 1 ; à défaut, al. 2 : le quart en
     * pleine propriété, sans choix). Aligné sur `r1_devolution.py::_tous_enfants_communs` côté
     * backend — c'est une règle d'*affichage* (poser ou non la question), jamais un calcul : rien
     * ici ne décide de la dévolution, qui reste entièrement serveur.
     */
    question757SePose: computed(() => {
      const conjointRef = store.conjointRef();
      const conjoint = store.conjoint();
      if (
        store.situationConjugale() !== 'marie' ||
        conjointRef === null ||
        conjoint?.vivant !== true
      ) {
        return false;
      }
      const enfants = store.enfantsDuDefunt();
      if (enfants.length === 0) {
        return false;
      }
      const duConjoint = new Set(enfantsDirects(conjointRef, store.liensEnfant()));
      return enfants.every((ref) => duConjoint.has(ref));
    }),
    /**
     * Les personnes que l'écran ne range dans aucune de ses sections : ni défunt, ni conjoint, ni
     * enfant du foyer, ni descendant d'un enfant. Elles existent — un cas de référence chargé peut
     * en contenir (le bel-enfant `theo` du cas 12 n'a aucun lien de filiation saisi) — et rester
     * invisibles les rendrait impossibles à corriger ou à retirer tout en pesant sur le calcul.
     */
    personnesNonRattachees: computed(() => {
      const defunt = store.defunt();
      const conjointRef = store.conjointRef();
      const liens = store.liensEnfant();
      const rattachees = new Set<string>(store.enfantsDuFoyer());
      // Tout descendant (à n'importe quelle profondeur) d'un enfant du foyer est déjà affiché
      // dans la section « enfants », sous la souche de son auteur.
      const aVisiter = [...rattachees];
      while (aVisiter.length > 0) {
        const courant = aVisiter.pop()!;
        for (const enfant of enfantsDirects(courant, liens)) {
          if (!rattachees.has(enfant)) {
            rattachees.add(enfant);
            aVisiter.push(enfant);
          }
        }
      }
      return store
        .personnes()
        .filter((p) => p.ref !== defunt && p.ref !== conjointRef && !rattachees.has(p.ref));
    }),
  })),

  withComputed((store) => ({
    /**
     * Le `SimulationRequest` assemblé depuis l'état courant — recalculé à chaque changement,
     * jamais construit à la main ailleurs dans le code (une seule fonction de sérialisation).
     *
     * **`option_conjoint` quand l'utilisateur n'a pas répondu.** Le schéma `SimulationRequest`
     * (voir `openapi.d.ts`) n'accepte pas `null` : il faut donc choisir une valeur. `'sans_objet'`
     * serait le pire choix quand la question se pose, parce que le backend le traite *exactement*
     * comme `'quart_pp'` (`r1_devolution.py` : `if option_conjoint in ("quart_pp",
     * "sans_objet")`) — un choix juridique tranché en silence à la place de l'utilisateur, ce que
     * `CLAUDE.md` interdit explicitement. `'non_exercee'`, lui, est le nom que l'API donne
     * elle-même à « l'option existe mais le cas ne dit pas laquelle » (décision D7) et fait
     * retourner **les deux** variantes plutôt qu'une. C'est donc lui que l'état « inconnu »
     * produit quand la question se pose, et `'sans_objet'` — un fait, pas un défaut — quand elle
     * ne se pose pas.
     *
     * Cohérence avec `features/conversation/requeteConversation()`, qui remappe `'sans_objet'` en
     * `null` : ce remappage ne s'applique désormais plus qu'aux cas où la question ne se pose pas
     * (pas de conjoint marié survivant, ou pas d'enfants communs), c'est-à-dire exactement ceux où
     * l'élicitor backend ne pose de toute façon aucune question — il devient inoffensif au lieu
     * d'être indispensable. Aucun double emploi : les deux traitent le même défaut, ici à la
     * source et là en dernier recours.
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
      option_conjoint:
        store.optionConjoint() ?? (store.question757SePose() ? 'non_exercee' : 'sans_objet'),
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

    function creerPersonne(patch?: Partial<Omit<Personne, 'ref'>>): string {
      const ref = nouvelleRef('p');
      const personne: Personne = {
        ref,
        vivant: true,
        date_naissance: null,
        handicap: false,
        ...patch,
      };
      patchState(store, (etat) => ({ personnes: [...etat.personnes, personne] }));
      return ref;
    }

    function retirer(ref: string): void {
      patchState(store, (etat) => ({
        personnes: etat.personnes.filter((p) => p.ref !== ref),
      }));
      purgerRef(ref);
    }

    function charger(requete: SimulationRequest): void {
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
    }

    return {
      // --- Personnes -------------------------------------------------------------------------
      /** Ajoute une personne vide et retourne sa `ref` fraîchement générée (jamais dérivée d'un
       * prénom — voir `ref.factory.ts`). L'appelant associe ensuite un prénom via
       * `AnnuaireStore.nommer(ref, prenom)`, jamais stocké ici. */
      ajouterPersonne(): string {
        return creerPersonne();
      },
      retirerPersonne(ref: string): void {
        retirer(ref);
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
      /**
       * Garantit qu'un défunt existe et retourne sa `ref` — idempotent, appelé à l'ouverture de
       * l'écran de saisie. Le parcours commence par « qui est décédé ? » : sans personne à nommer,
       * la toute première question de l'écran n'aurait aucun support où écrire.
       */
      assurerDefunt(): string {
        const existant = store.defunt();
        if (existant !== null) {
          return existant;
        }
        const ref = creerPersonne({ vivant: false });
        patchState(store, { defunt: ref });
        return ref;
      },
      definirAsOf(asOf: string): void {
        patchState(store, { asOf });
      },
      /** `null` = l'utilisateur n'a pas répondu (voir `EtatCas.optionConjoint` et `requete`). */
      definirOptionConjoint(option: OptionConjoint | null): void {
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

      // --- Gestes du parcours : le conjoint ----------------------------------------------------
      /**
       * Répond à la question « le défunt était-il marié, pacsé, ni l'un ni l'autre ? ». Passer de
       * marié à pacsé (ou l'inverse) **conserve** la même personne : c'est un changement de nature
       * du lien, pas un changement de personne, et reperdre le prénom déjà saisi serait une
       * surprise. Passer à `'aucun'` retire en revanche la personne du conjoint et, avec elle,
       * tout ce qui la référence (`purgerRef`) : les enfants dont elle était le seul parent
       * apparaîtront alors comme non rattachés, jamais silencieusement rattachés au défunt.
       */
      definirSituationConjugale(situation: SituationConjugale): void {
        const defunt = store.defunt();
        if (defunt === null) {
          return;
        }
        const actuelle = store.situationConjugale();
        if (actuelle === situation) {
          return;
        }
        const existant = store.conjointRef();

        if (situation === 'aucun') {
          if (existant !== null) {
            retirer(existant);
          }
          patchState(store, (etat) => ({
            optionConjoint: null,
            biens: sansBienCommun(etat.biens),
          }));
          return;
        }

        const ref = existant ?? creerPersonne();
        patchState(store, (etat) => ({
          liensConjoint:
            situation === 'marie'
              ? [
                  ...etat.liensConjoint.filter((l) => l.epoux_a !== defunt && l.epoux_b !== defunt),
                  { epoux_a: defunt, epoux_b: ref, regime: store.regimeMatrimonial() },
                ]
              : etat.liensConjoint.filter((l) => l.epoux_a !== defunt && l.epoux_b !== defunt),
          liensPacs:
            situation === 'pacse'
              ? [
                  ...etat.liensPacs.filter(
                    (l) => l.partenaire_a !== defunt && l.partenaire_b !== defunt,
                  ),
                  { partenaire_a: defunt, partenaire_b: ref },
                ]
              : etat.liensPacs.filter(
                  (l) => l.partenaire_a !== defunt && l.partenaire_b !== defunt,
                ),
          // Le PACS n'ouvre aucun droit ab intestat (voir `LienPacs`) : la question de l'art. 757
          // ne se pose plus, la réponse éventuellement donnée pour un mariage n'a plus de sens.
          optionConjoint: situation === 'marie' ? etat.optionConjoint : null,
          biens: situation === 'marie' ? etat.biens : sansBienCommun(etat.biens),
        }));
      },
      definirRegimeMatrimonial(regime: RegimeMatrimonial): void {
        const defunt = store.defunt();
        patchState(store, (etat) => ({
          liensConjoint: etat.liensConjoint.map((l) =>
            l.epoux_a === defunt || l.epoux_b === defunt ? { ...l, regime } : l,
          ),
        }));
      },
      /** « Le conjoint a-t-il survécu au défunt ? ». Un conjoint prédécédé n'a plus d'option à
       * exercer : la réponse à la question de l'art. 757 est effacée plutôt que conservée pour
       * une configuration où elle ne veut plus rien dire. */
      definirConjointVivant(vivant: boolean): void {
        const ref = store.conjointRef();
        if (ref === null) {
          return;
        }
        patchState(store, (etat) => ({
          personnes: etat.personnes.map((p) => (p.ref === ref ? { ...p, vivant } : p)),
          optionConjoint: vivant ? etat.optionConjoint : null,
        }));
      },

      // --- Gestes du parcours : les enfants ----------------------------------------------------
      /**
       * Ajoute un enfant au foyer : crée la personne **et** son ou ses liens de filiation en un
       * seul geste. C'est le cœur de la refonte du parcours — l'ancien écran demandait de créer
       * une « personne », puis d'aller construire séparément un « lien enfant/parent » dans une
       * rubrique FILIATION, ce que personne ne fait spontanément.
       */
      ajouterEnfant(filiation: FiliationEnfant = 'deux'): string {
        const ref = creerPersonne();
        const liens = liensDeFiliation(ref, filiation, store.defunt(), store.conjointRef());
        patchState(store, (etat) => ({ liensEnfant: [...etat.liensEnfant, ...liens] }));
        return ref;
      },
      /** De qui cet enfant est-il l'enfant, tel que l'état actuel le dit. */
      filiationDe(ref: string): FiliationEnfant {
        const defunt = store.defunt();
        const conjointRef = store.conjointRef();
        const parents = store.liensEnfant().filter((l) => l.enfant === ref);
        const duDefunt = defunt !== null && parents.some((l) => l.parent === defunt);
        const duConjoint = conjointRef !== null && parents.some((l) => l.parent === conjointRef);
        if (duDefunt && duConjoint) return 'deux';
        return duConjoint ? 'conjoint' : 'defunt';
      },
      definirFiliation(ref: string, filiation: FiliationEnfant): void {
        const defunt = store.defunt();
        const conjointRef = store.conjointRef();
        const liens = liensDeFiliation(ref, filiation, defunt, conjointRef);
        patchState(store, (etat) => ({
          liensEnfant: [
            ...etat.liensEnfant.filter(
              (l) => l.enfant !== ref || (l.parent !== defunt && l.parent !== conjointRef),
            ),
            ...liens,
          ],
        }));
      },
      /** Ajoute un enfant à `parentRef` — la représentation, saisie de la même façon qu'un enfant
       * du défunt : un prénom, pas un lien à construire. */
      ajouterDescendant(parentRef: string): string {
        const ref = creerPersonne();
        patchState(store, (etat) => ({
          liensEnfant: [...etat.liensEnfant, { enfant: ref, parent: parentRef }],
        }));
        return ref;
      },
      /**
       * Retire une personne **et toute sa descendance** : retirer un enfant prédécédé sans ses
       * représentants laisserait ces derniers orphelins dans le cas, comptés dans aucune souche
       * mais toujours transmis à l'API.
       */
      retirerDescendance(ref: string): void {
        const liens = store.liensEnfant();
        const aRetirer: string[] = [ref];
        const vus = new Set<string>([ref]);
        // Parcours en largeur sur un tableau qui s'allonge pendant qu'on le parcourt : l'itérateur
        // d'un tableau relit sa longueur à chaque pas, il visite donc bien les éléments ajoutés
        // après son démarrage. `vus` garantit la terminaison même sur un cas incohérent où une
        // personne serait son propre ancêtre.
        for (const courant of aRetirer) {
          for (const enfant of enfantsDirects(courant, liens)) {
            if (!vus.has(enfant)) {
              vus.add(enfant);
              aRetirer.push(enfant);
            }
          }
        }
        // Les descendants d'abord, la racine en dernier : `purgerRef` s'appuie sur les liens
        // encore présents, et l'ordre inverse couperait la branche avant de l'avoir parcourue.
        for (const personne of aRetirer.reverse()) {
          retirer(personne);
        }
      },
      /**
       * La descendance de `ref`, aplatie en lignes prêtes à rendre (voir `LigneRepresentation`).
       * Chaque personne prédécédée est suivie de ses propres descendants puis d'un emplacement
       * « ajouter un enfant », au bon niveau d'indentation.
       *
       * Garde anti-cycle (`vus`) : une saisie ou une fixture incohérente peut faire d'une personne
       * son propre ancêtre ; sans elle, ce parcours boucle indéfiniment et fige l'onglet. Même
       * précaution que `arbre.layout.ts`, pour la même raison.
       */
      lignesRepresentation(ref: string): readonly LigneRepresentation[] {
        const liens = store.liensEnfant();
        const personnes = store.personnes();
        const lignes: LigneRepresentation[] = [];
        const vus = new Set<string>([ref]);

        const descendre = (parent: string, profondeur: number): void => {
          for (const enfant of enfantsDirects(parent, liens)) {
            if (vus.has(enfant)) {
              continue;
            }
            vus.add(enfant);
            lignes.push({
              cle: `personne:${enfant}`,
              type: 'personne',
              ref: enfant,
              profondeur,
            });
            descendre(enfant, profondeur + 1);
          }
          const vivant = personnes.find((p) => p.ref === parent)?.vivant ?? true;
          if (!vivant) {
            lignes.push({ cle: `ajout:${parent}`, type: 'ajout', parentRef: parent, profondeur });
          }
        };

        descendre(ref, 0);
        return lignes;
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
       * utilisé par les tests de fixtures et par `chargerExemple`. */
      chargerRequete(requete: SimulationRequest): void {
        charger(requete);
      },
      /**
       * Charge un cas d'exemple **et** l'annuaire qui va avec : sans les prénoms, l'écran
       * afficherait « Personne sans prénom » partout et la démonstration ne montrerait rien. Les
       * prénoms restent, comme toujours, dans `AnnuaireStore` seul (décision D5) — ils ne
       * traversent pas `EtatCas` et ne partent donc jamais à l'API.
       */
      chargerExemple(requete: SimulationRequest, prenoms: Readonly<Record<string, string>>): void {
        // `charger(...)` et non `this.chargerRequete(...)` : dans un `signalStore`, les méthodes
        // sont détachées de l'objet littéral qui les déclare, donc `this` n'y est pas une
        // référence fiable au store.
        charger(requete);
        annuaire.oublierTout();
        for (const [ref, prenom] of Object.entries(prenoms)) {
          annuaire.nommer(ref, prenom);
        }
      },
    };
  }),
);
