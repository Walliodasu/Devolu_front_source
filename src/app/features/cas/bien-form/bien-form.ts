import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { NomPipe } from '../../../core/annuaire/nom.pipe';
import { Bouton } from '../../../ui/bouton/bouton';
import { Champ } from '../../../ui/champ/champ';
import { CasStore } from '../cas.store';
import { RoleDefunt } from '../cas.types';

/**
 * Une ligne « bien », avec son démembrement optionnel. Le démembrement n'existe que si l'un des
 * trois rôles est choisi — `definirDemembrement(ref, null)` retire l'objet entier plutôt que de
 * laisser un `Demembrement` à moitié rempli, pour rester conforme au schéma à tout moment (jamais
 * un état intermédiaire que l'API rejetterait).
 */
@Component({
  selector: 'dv-bien-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Bouton, Champ, FormsModule, NomPipe],
  templateUrl: './bien-form.html',
})
export class BienForm {
  protected readonly cas = inject(CasStore);

  readonly ref = input.required<string>();

  protected readonly bien = computed(() => this.cas.biens().find((b) => b.ref === this.ref()));
  protected readonly aUnDemembrement = computed(() => this.bien()?.demembrement != null);

  protected surChangementProprietaire(proprietaire: string): void {
    this.cas.majBien(this.ref(), { proprietaire });
  }

  protected surChangementValeur(valeur: string): void {
    this.cas.majBien(this.ref(), { valeur_pleine_propriete: valeur });
  }

  protected surChangementNature(nature: 'propre' | 'commun'): void {
    this.cas.majBien(this.ref(), { propre_ou_commun: nature });
  }

  protected activerDemembrement(actif: boolean): void {
    this.cas.definirDemembrement(
      this.ref(),
      actif ? { role_defunt: 'usufruitier', tiers_ref: null, age_usufruitier: null } : null,
    );
  }

  protected surChangementRoleDefunt(role: RoleDefunt): void {
    const demembrement = this.bien()?.demembrement;
    if (demembrement) {
      this.cas.definirDemembrement(this.ref(), { ...demembrement, role_defunt: role });
    }
  }

  protected surChangementTiers(tiersRef: string): void {
    const demembrement = this.bien()?.demembrement;
    if (demembrement) {
      this.cas.definirDemembrement(this.ref(), { ...demembrement, tiers_ref: tiersRef || null });
    }
  }

  protected surChangementAgeUsufruitier(age: string): void {
    const demembrement = this.bien()?.demembrement;
    if (demembrement) {
      this.cas.definirDemembrement(this.ref(), {
        ...demembrement,
        age_usufruitier: age ? Number(age) : null,
      });
    }
  }

  protected retirer(): void {
    this.cas.retirerBien(this.ref());
  }
}
