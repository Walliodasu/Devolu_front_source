import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { AnnuaireStore } from '../../core/annuaire/annuaire.store';
import { nommerDansTexte } from '../../core/annuaire/nommer-dans-texte';
import { DevolutionApi, SimulationResponse } from '../../core/api/devolu-api';
import {
  estAveuDIgnorance,
  estProblemeDetail,
  ProblemeDetail,
} from '../../core/api/probleme.types';
import { depuisApi, estNul } from '../../domain/montant';
import { BadgeArticle } from '../../ui/badge-article/badge-article';
import { Bouton } from '../../ui/bouton/bouton';
import { Carte } from '../../ui/carte/carte';
import { MentionsLegales } from '../../ui/mentions-legales/mentions-legales';
import { QuotePartPipe } from '../../ui/quote-part.pipe';
import { Tableau } from '../../ui/tableau/tableau';
import { Vide } from '../../ui/vide/vide';
import { ArbreFamilial } from '../cas/arbre/arbre-familial';
import { CasStore } from '../cas/cas.store';
import { DemandeCalcul } from './demande-calcul';
import {
  canalDe,
  demembrementLisible,
  lienLisible,
  roleHeritier,
  varianteLisible,
} from './presentation';
import { MontantPreuve } from './preuve/montant-preuve';
import { DroitsHeritierOut, HeritierDevolutionOut, LigneCalculOut } from './resultat.types';

/**
 * État de l'écran résultat — une machine à 4 états explicite plutôt que plusieurs booléens
 * indépendants (`chargement`/`erreur`/`reponse`), qui pourraient dériver en incohérence (ex.
 * `chargement: true` ET une `reponse` toujours affichée en même temps).
 */
export type EtatResultat =
  | { readonly type: 'attente' }
  | { readonly type: 'chargement' }
  | { readonly type: 'succes'; readonly reponse: SimulationResponse }
  | { readonly type: 'echec'; readonly probleme: ProblemeDetail | null; readonly message: string };

function construireEtatEchec(erreur: unknown): EtatResultat {
  if (estProblemeDetail(erreur)) {
    return { type: 'echec', probleme: erreur, message: erreur.detail ?? erreur.title };
  }
  return {
    type: 'echec',
    probleme: null,
    message: 'Le serveur de calcul ne répond pas. Vérifiez qu’il est démarré, puis réessayez.',
  };
}

/** Une ligne fiscale (un canal de transmission) d'un bénéficiaire. */
interface CanalVue {
  readonly libelle: string;
  readonly droits: DroitsHeritierOut;
  readonly exonere: boolean;
}

/** Le nom, en français, des champs que la validation du backend peut refuser. */
const CHAMPS_LISIBLES: Readonly<Record<string, string>> = {
  valeur_pleine_propriete: "la valeur d'un bien",
  age_usufruitier: "l'âge de l'usufruitier",
  montant: 'un montant de donation, de legs ou de prime',
  age_souscripteur_au_versement: "l'âge du souscripteur au versement d'une prime",
  date_naissance: 'une date de naissance',
  as_of: 'la date du décès',
};

/** Un bénéficiaire, tous canaux réunis — sans jamais additionner leurs montants côté navigateur :
 * un montant reste une chaîne exacte de l'API (`domain/montant.ts`), chaque canal garde le sien. */
interface BeneficiaireVue {
  readonly ref: string;
  readonly role: string;
  readonly quotePart: string | null;
  readonly demembrement: string | null;
  readonly fondement: string | null;
  /** Usufruit de la totalité (art. 757) : aucune part en capital, donc aucun canal fiscal. */
  readonly usufruitier: boolean;
  /** Nue-propriété : la part reçue est la valeur de la nue-propriété (CGI art. 669). */
  readonly nuProprietaire: boolean;
  readonly canaux: readonly CanalVue[];
}

/**
 * L'écran résultat (F4, UC-04) — « la signature du produit ».
 *
 * Il s'ouvre sur le chiffre qui compte (le total des droits), puis dit **qui hérite de quoi**,
 * personne par personne, avec l'arbre familial annoté des quotes-parts ; le détail technique
 * (dévolution, masse, tableau des droits) vient ensuite, pour qui veut vérifier. La version
 * précédente empilait trois cartes de même poids, affichait des codes d'API (« quart_pp ») et
 * enfouissait le total dans la troisième — constaté sur la première capture d'écran réelle.
 *
 * Tout montant passe par `<dv-montant-preuve>` : un clic ouvre son calcul et ses articles. L'arbre
 * du résultat porte des quotes-parts, jamais des euros, pour que cette règle tienne sans exception
 * (voir `aucun-montant-sans-preuve.spec.ts`).
 *
 * Déclenchement du calcul : jamais automatique à l'entrée sur la route (un cas encore incomplet
 * multiplierait les 422) — seulement sur une action explicite : le bouton de cet écran, ou une
 * demande née d'un clic ailleurs et relayée par `DemandeCalcul`.
 */
@Component({
  selector: 'dv-resultat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ArbreFamilial,
    BadgeArticle,
    Bouton,
    Carte,
    MentionsLegales,
    MontantPreuve,
    QuotePartPipe,
    RouterLink,
    Tableau,
    Vide,
  ],
  templateUrl: './resultat.html',
})
export class Resultat {
  private readonly api = inject(DevolutionApi);
  protected readonly cas = inject(CasStore);
  private readonly annuaire = inject(AnnuaireStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly demandeCalcul = inject(DemandeCalcul);

  protected readonly depuisApi = depuisApi;
  protected readonly estAveuDIgnorance = estAveuDIgnorance;
  protected readonly varianteLisible = varianteLisible;
  protected readonly demembrementLisible = demembrementLisible;
  protected readonly lienLisible = lienLisible;

  private readonly etat = signal<EtatResultat>({ type: 'attente' });

  constructor() {
    // Un calcul demandé explicitement ailleurs (« Calculer les droits » en fin de saisie, « Voir
    // le résultat » sur l'accueil) se poursuit ici. Ce n'est pas un déclenchement à l'activation de
    // route : la demande se consomme, revenir sur cet écran plus tard ne relance rien.
    if (this.demandeCalcul.consommer()) {
      this.calculer();
    }
  }

  protected readonly enAttente = computed(() => this.etat().type === 'attente');
  protected readonly enChargement = computed(() => this.etat().type === 'chargement');
  protected readonly succes = computed(() => {
    const e = this.etat();
    return e.type === 'succes' ? e.reponse : null;
  });
  protected readonly echec = computed(() => {
    const e = this.etat();
    return e.type === 'echec' ? e : null;
  });

  /** Le cas en cours de saisie peut-il être calculé tel quel ? (Pour l'état « attente ».) */
  protected readonly casPret = computed(() => {
    const defunt = this.cas.defunt();
    return (
      defunt !== null &&
      this.prenom(defunt) !== null &&
      (this.cas.conjointRef() !== null || this.cas.enfantsDuFoyer().length > 0)
    );
  });

  protected readonly prenomDefunt = computed(() => {
    const defunt = this.cas.defunt();
    return defunt === null ? null : this.prenom(defunt);
  });

  protected readonly dateDeces = computed(() => {
    const [annee, mois, jour] = this.cas.asOf().split('-');
    return jour && mois && annee ? `${jour}/${mois}/${annee}` : this.cas.asOf();
  });

  /** Les bénéficiaires, dans l'ordre de la dévolution puis des autres canaux. */
  protected readonly beneficiaires = computed<readonly BeneficiaireVue[]>(() => {
    const reponse = this.succes();
    if (!reponse) {
      return [];
    }
    const heritiersCivils = new Map<string, HeritierDevolutionOut>(
      (reponse.devolution?.variantes[0]?.heritiers ?? []).map((h) => [h.ref, h]),
    );
    const parRef = new Map<string, DroitsHeritierOut[]>();
    for (const ligne of reponse.fiscalite.par_heritier) {
      const lignes = parRef.get(ligne.heritier_ref) ?? [];
      lignes.push(ligne);
      parRef.set(ligne.heritier_ref, lignes);
    }
    const ordre = [
      ...heritiersCivils.keys(),
      ...[...parRef.keys()].filter((ref) => !heritiersCivils.has(ref)),
    ];

    return ordre
      .filter((ref) => parRef.has(ref) || heritiersCivils.has(ref))
      .map((ref) => {
        const civil = heritiersCivils.get(ref) ?? null;
        const lignes = parRef.get(ref) ?? [];
        const canaux = lignes.map((droits) => ({
          libelle: canalDe(droits.lien_parente, civil !== null),
          droits,
          exonere: droits.lignes.some((l) => l.operation === 'exoneration'),
        }));
        // Un canal à zéro (ex. une succession civile vide à côté d'une assurance-vie) n'apprend
        // rien : on ne l'affiche que s'il est le seul.
        const utiles = canaux.filter(
          (c) => !estNul(depuisApi(c.droits.part_brute)) || !estNul(depuisApi(c.droits.droits_dus)),
        );
        return {
          ref,
          role: civil
            ? roleHeritier(civil, (r) => this.prenomOuDefaut(r))
            : lienLisible(lignes[0]?.lien_parente ?? 'autre'),
          quotePart: civil?.quote_part ?? null,
          demembrement: civil ? demembrementLisible(civil.demembrement) : null,
          fondement: civil?.fondement_article ?? null,
          usufruitier: civil?.demembrement === 'usufruit_total',
          nuProprietaire: civil?.demembrement === 'nue_propriete',
          canaux: utiles.length > 0 ? utiles : canaux,
        };
      });
  });

  /**
   * La preuve du total : une ligne par droit dû, chacun avec l'article qui le fonde. Le backend
   * ne fournit pour `fiscalite.total` que la ligne d'assiette, qui n'explique pas ce total — le
   * total *est* la somme des droits de chacun, c'est donc eux qu'il faut montrer. Les montants et
   * les articles viennent tels quels de l'API ; seul le regroupement est fait ici.
   */
  protected readonly preuveTotal = computed<readonly LigneCalculOut[]>(() => {
    const reponse = this.succes();
    if (!reponse) {
      return [];
    }
    return reponse.fiscalite.par_heritier.map((droits) => {
      const derniere = droits.lignes[droits.lignes.length - 1];
      return {
        libelle: `Droits dus par ${this.prenomOuDefaut(droits.heritier_ref)} (${canalDe(
          droits.lien_parente,
          reponse.devolution?.variantes[0]?.heritiers.some((h) => h.ref === droits.heritier_ref) ??
            false,
        ).toLowerCase()})`,
        montant: droits.droits_dus,
        operation: 'constat',
        article: derniere?.article ?? '—',
        article_version: derniere?.article_version ?? this.cas.asOf(),
        detail: 'Le détail de ce montant est donné sur sa fiche, dans « Qui hérite de quoi ».',
        url_source: derniere?.url_source ?? null,
      };
    });
  });

  /** Sous chaque prénom de l'arbre : la quote-part, ou le canal pour qui n'hérite pas par la loi. */
  protected readonly annotationsArbre = computed<Readonly<Record<string, string>>>(() => {
    const annotations: Record<string, string> = {};
    for (const b of this.beneficiaires()) {
      if (b.quotePart) {
        const [n, d] = b.quotePart.split('/');
        annotations[b.ref] = n && d ? `${n}⁄${d}` : b.quotePart;
      } else if (b.canaux[0]) {
        annotations[b.ref] = b.canaux[0].libelle.toLowerCase();
      }
    }
    return annotations;
  });

  protected readonly deuxBranches = computed(
    () => (this.succes()?.devolution?.variantes.length ?? 0) > 1,
  );

  protected calculer(): void {
    // Garde de réentrance (trouvée en vérification indépendante de F4) : le `[disabled]` du bouton
    // n'est appliqué au DOM qu'après l'écriture du signal ; un double clic plus rapide que le rendu
    // lancerait deux requêtes, et la réponse la plus tardive gagnerait, même périmée.
    if (this.etat().type === 'chargement') {
      return;
    }
    this.etat.set({ type: 'chargement' });
    this.api
      .simuler(this.cas.requete())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (reponse) => this.etat.set({ type: 'succes', reponse }),
        error: (erreur: unknown) => this.etat.set(construireEtatEchec(erreur)),
      });
  }

  /** Calcule l'autre branche de l'option du conjoint (art. 757), sur demande explicite. */
  protected calculerBranche(option: 'quart_pp' | 'usufruit_total'): void {
    this.cas.definirOptionConjoint(option);
    this.calculer();
  }

  /** Un message du moteur (avertissement, aveu d'ignorance) en phrase lisible : prénoms à la
   * place des `ref` (D5), majuscule initiale — le backend écrit ses messages en minuscule. */
  protected phrase(texte: string): string {
    const nomme = nommerDansTexte(texte, this.annuaire.prenoms());
    return nomme.charAt(0).toUpperCase() + nomme.slice(1);
  }

  /** La qualité d'un bénéficiaire dans les tableaux de détail — la même que sur sa fiche
   * (« Arrière-petit-enfant, par représentation de Bruno »), et non le seul lien fiscal
   * (« Enfant »), qui contredisait la fiche. Une ligne d'un autre canal (legs, assurance-vie) garde
   * son propre lien. */
  protected qualite(ref: string, lienParente: string): string {
    const civil = this.succes()?.devolution?.variantes[0]?.heritiers.find((h) => h.ref === ref);
    if (civil && civil.lien_parente === lienParente) {
      return roleHeritier(civil, (r) => this.prenomOuDefaut(r));
    }
    return lienLisible(lienParente);
  }

  /** Un 422 de validation : le premier message du backend (« la date de naissance de 'claire'
   * est postérieure à la date du décès »), avec les prénoms, plutôt que « le corps de la requête
   * ne respecte pas le schéma attendu », qui ne dit pas quoi corriger. */
  protected messageValidation(probleme: ProblemeDetail): string | null {
    const erreurs = probleme['erreurs'];
    if (!Array.isArray(erreurs) || erreurs.length === 0) return null;
    const premiere = erreurs[0] as { type?: unknown; loc?: unknown; msg?: unknown };
    const type = String(premiere.type ?? '');
    // Les validateurs du backend écrivent déjà en français (« la date de naissance de 'claire'
    // est postérieure à la date du décès ») ; les messages génériques de pydantic, en anglais et
    // sans nom de champ, sont remplacés par une phrase qui dit quel champ corriger.
    if (type === 'value_error' && premiere.msg !== undefined) {
      return this.phrase(String(premiere.msg).replace(/^Value error, /, ''));
    }
    const loc = Array.isArray(premiere.loc) ? premiere.loc : [];
    const champ = CHAMPS_LISIBLES[String(loc[loc.length - 1] ?? '')] ?? 'une donnée du cas';
    if (type.startsWith('greater_than')) return this.phrase(`${champ} ne peut pas être négatif`);
    if (type.startsWith('less_than')) return this.phrase(`${champ} dépasse la valeur admise`);
    return this.phrase(`${champ} n'est pas valide`);
  }

  protected prenomOuDefaut(ref: string): string {
    return this.prenom(ref) ?? 'Personne sans prénom';
  }

  private prenom(ref: string): string | null {
    const prenom = this.annuaire.prenoms()[ref]?.trim();
    return prenom ? prenom : null;
  }
}
