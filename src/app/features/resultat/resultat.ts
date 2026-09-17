import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { NomPipe } from '../../core/annuaire/nom.pipe';
import { DevolutionApi, SimulationResponse } from '../../core/api/devolu-api';
import {
  estAveuDIgnorance,
  estProblemeDetail,
  ProblemeDetail,
} from '../../core/api/probleme.types';
import { depuisApi } from '../../domain/montant';
import { Bouton } from '../../ui/bouton/bouton';
import { Carte } from '../../ui/carte/carte';
import { MentionsLegales } from '../../ui/mentions-legales/mentions-legales';
import { QuotePartPipe } from '../../ui/quote-part.pipe';
import { Tableau } from '../../ui/tableau/tableau';
import { CasStore } from '../cas/cas.store';
import { DemandeCalcul } from './demande-calcul';
import { MontantPreuve } from './preuve/montant-preuve';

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
    message: 'Une erreur inattendue est survenue pendant le calcul. Réessayez plus tard.',
  };
}

/**
 * L'écran résultat (F4, UC-04) — « la signature du produit » : droits par héritier, masse civile,
 * assiette fiscale, quotes-parts exactes, et le mécanisme de preuve (`preuve/montant-preuve.ts`)
 * sur chaque montant. Consomme `CasStore` exactement comme `features/cas/` le construit (F3),
 * jamais de duplication d'état — voir la docstring de `Cas`, qui annonçait déjà cet écran.
 *
 * Déclenchement du calcul : un bouton explicite (« Calculer »), jamais automatique à l'entrée sur
 * la route. `CasStore.requete()` peut représenter un cas encore incomplet pendant la saisie (F3
 * n'exclut pas de naviguer vers /resultat avant d'avoir fini) — tirer une requête à chaque
 * activation de route multiplierait les 422 de validation pour rien. Choix documenté ici plutôt
 * que déduit implicitement d'un `ngOnInit`.
 */
@Component({
  selector: 'dv-resultat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Bouton, Carte, MentionsLegales, MontantPreuve, NomPipe, QuotePartPipe, Tableau],
  templateUrl: './resultat.html',
})
export class Resultat {
  private readonly api = inject(DevolutionApi);
  private readonly cas = inject(CasStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly demandeCalcul = inject(DemandeCalcul);

  protected readonly depuisApi = depuisApi;
  protected readonly estAveuDIgnorance = estAveuDIgnorance;

  private readonly etat = signal<EtatResultat>({ type: 'attente' });

  constructor() {
    // Un calcul demandé explicitement depuis la fin du parcours de saisie (« Calculer les
    // droits ») se poursuit ici, sur la route d'arrivée. Ce n'est **pas** un déclenchement à
    // l'activation de route — la demande se consomme, donc revenir sur cet écran plus tard ne
    // relance rien (voir `DemandeCalcul`). La règle « jamais de requête que personne n'a
    // demandée », posée en F4, reste intacte.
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

  protected calculer(): void {
    // Garde de réentrance : le [disabled] du bouton (resultat.html) lit `enChargement()`, mais sa
    // mise à jour du DOM réel est asynchrone en mode zoneless (le rendu suit l'écriture du signal,
    // il ne la précède jamais). Un second clic avant ce rendu — double-clic rapide, répétition
    // clavier sur un bouton focalisé — passerait donc à travers un `[disabled]` pas encore commité
    // et déclencherait une seconde requête HTTP en vol simultanément à la première. Sans cette
    // garde, la réponse qui arrive en dernier gagnerait, même si elle correspond à une requête plus
    // ancienne : trouvé et corrigé en vérification indépendante de F4 (voir .claude/TODO.md).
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
}
