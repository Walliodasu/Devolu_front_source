import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { AnnuaireStore } from '../../../core/annuaire/annuaire.store';
import { NomPipe } from '../../../core/annuaire/nom.pipe';
import { Bouton } from '../../../ui/bouton/bouton';
import { Champ } from '../../../ui/champ/champ';
import { CasStore } from '../cas.store';

/**
 * Une ligne du formulaire « personnes » : `ref` (opaque, affichée en dernier recours via
 * `dvNom`), vivant/décédé, date de naissance optionnelle, handicap, et le prénom — qui n'est
 * **jamais** stocké dans `CasStore` (voir `cas.store.ts`) : cette ligne écrit le prénom
 * exclusivement dans `AnnuaireStore.nommer(ref, prenom)`, la seule table qui l'associe à `ref`
 * (décision D5).
 */
@Component({
  selector: 'dv-personne-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Bouton, Champ, NomPipe],
  templateUrl: './personne-form.html',
})
export class PersonneForm {
  private readonly cas = inject(CasStore);
  private readonly annuaire = inject(AnnuaireStore);

  readonly ref = input.required<string>();

  protected readonly prenom = computed(() => this.annuaire.prenoms()[this.ref()] ?? '');
  protected readonly personne = computed(() =>
    this.cas.personnes().find((p) => p.ref === this.ref()),
  );
  protected readonly estDefunt = computed(() => this.cas.defunt() === this.ref());

  protected surChangementPrenom(prenom: string): void {
    const valeur = prenom.trim();
    if (valeur) {
      this.annuaire.nommer(this.ref(), valeur);
    } else {
      this.annuaire.oublier(this.ref());
    }
  }

  protected surChangementVivant(vivant: boolean): void {
    this.cas.majPersonne(this.ref(), { vivant });
  }

  protected surChangementDateNaissance(dateNaissance: string): void {
    this.cas.majPersonne(this.ref(), { date_naissance: dateNaissance || null });
  }

  protected surChangementHandicap(handicap: boolean): void {
    this.cas.majPersonne(this.ref(), { handicap });
  }

  protected marquerCommeDefunt(): void {
    this.cas.definirDefunt(this.ref());
  }

  protected retirer(): void {
    this.cas.retirerPersonne(this.ref());
  }
}
