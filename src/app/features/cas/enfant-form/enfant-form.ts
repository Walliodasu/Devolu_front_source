import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { AnnuaireStore } from '../../../core/annuaire/annuaire.store';
import { Bascule } from '../../../ui/bascule/bascule';
import { Bouton } from '../../../ui/bouton/bouton';
import { Segment } from '../../../ui/segment/segment';
import { CasStore } from '../cas.store';
import { FiliationEnfant } from '../cas.types';
import { PrenomPipe } from '../prenom.pipe';

const OPTIONS_FILIATION = [
  { valeur: 'deux', libelle: 'Des deux' },
  { valeur: 'defunt', libelle: 'Du défunt seulement' },
  { valeur: 'conjoint', libelle: 'Du conjoint seulement' },
] as const;

/**
 * Un enfant du foyer, et — s'il est prédécédé — toute sa descendance saisie au même endroit.
 *
 * C'est ici que la **représentation** (art. 751 et suivants) devient visible dès la saisie : cocher
 * « décédé(e) avant le défunt » déplie ses propres enfants, qui viennent à sa place. Les cas de
 * référence 03 et 04 sont exactement ça, et c'est ce qu'aucun simulateur gratuit ne montre — le
 * rendre tangible au moment où l'utilisateur décrit sa famille, plutôt que seulement dans le
 * résultat, est tout l'objet de la refonte du parcours.
 *
 * La descendance est rendue **à plat** (`CasStore.lignesRepresentation`, chaque ligne portant sa
 * profondeur) plutôt que par un composant qui s'inclurait lui-même : l'ordre du DOM suit alors
 * exactement l'ordre visuel, donc l'ordre de tabulation aussi.
 */
@Component({
  selector: 'dv-enfant-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Bascule, Bouton, Segment, PrenomPipe],
  templateUrl: './enfant-form.html',
})
export class EnfantForm {
  protected readonly cas = inject(CasStore);
  private readonly annuaire = inject(AnnuaireStore);

  readonly ref = input.required<string>();

  protected readonly optionsFiliation = OPTIONS_FILIATION;

  protected readonly personne = computed(() =>
    this.cas.personnes().find((p) => p.ref === this.ref()),
  );
  /** La question « de qui est-il l'enfant ? » n'a de sens que s'il y a deux parents possibles. */
  protected readonly filiationSePose = computed(() => this.cas.conjointRef() !== null);
  protected readonly filiation = computed(() => this.cas.filiationDe(this.ref()));
  protected readonly predecede = computed(() => this.personne()?.vivant === false);
  protected readonly lignes = computed(() => this.cas.lignesRepresentation(this.ref()));

  protected prenomDe(ref: string): string {
    return this.annuaire.prenoms()[ref] ?? '';
  }

  protected nommer(ref: string, prenom: string): void {
    const valeur = prenom.trim();
    if (valeur) {
      this.annuaire.nommer(ref, valeur);
    } else {
      this.annuaire.oublier(ref);
    }
  }

  protected estPredecede(ref: string): boolean {
    return this.cas.personnes().find((p) => p.ref === ref)?.vivant === false;
  }

  protected estHandicape(ref: string): boolean {
    return this.cas.personnes().find((p) => p.ref === ref)?.handicap === true;
  }

  protected definirPredecede(ref: string, predecede: boolean): void {
    this.cas.majPersonne(ref, { vivant: !predecede });
  }

  protected definirHandicap(ref: string, handicap: boolean): void {
    this.cas.majPersonne(ref, { handicap });
  }

  protected definirFiliation(valeur: string): void {
    this.cas.definirFiliation(this.ref(), valeur as FiliationEnfant);
  }
}
