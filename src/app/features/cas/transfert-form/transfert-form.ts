import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { NomPipe } from '../../../core/annuaire/nom.pipe';
import { Bouton } from '../../../ui/bouton/bouton';
import { Carte } from '../../../ui/carte/carte';
import { CasStore } from '../cas.store';

/**
 * Donations, legs et contrats d'assurance-vie (avec leurs primes) — trois canaux fiscaux
 * indépendants d'une dévolution civile (décision D6, voir `Devolu_back_source/.claude/TODO.md`) :
 * ils restent saisissables même quand `personnes`/`liens_enfant` ne décrivent aucune dévolution
 * calculable.
 */
@Component({
  selector: 'dv-transfert-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Bouton, Carte, FormsModule, NomPipe],
  templateUrl: './transfert-form.html',
})
export class TransfertForm {
  protected readonly cas = inject(CasStore);

  protected ajouterDonation(): void {
    const [premiere] = this.cas.personnes();
    if (premiere) {
      this.cas.ajouterDonation(premiere.ref, premiere.ref);
    }
  }

  protected ajouterLegs(): void {
    const [premiere] = this.cas.personnes();
    if (premiere) {
      this.cas.ajouterLegs(premiere.ref, premiere.ref);
    }
  }

  protected ajouterContrat(): void {
    const [premiere] = this.cas.personnes();
    if (premiere) {
      this.cas.ajouterContrat(premiere.ref);
    }
  }

  protected basculerBeneficiaire(contratRef: string, personneRef: string, coche: boolean): void {
    const contrat = this.cas.contrats().find((c) => c.ref === contratRef);
    if (!contrat) {
      return;
    }
    const actuels = contrat.beneficiaires ?? [];
    const beneficiaires = coche
      ? [...actuels, personneRef]
      : actuels.filter((ref) => ref !== personneRef);
    this.cas.majContrat(contratRef, { beneficiaires });
  }
}
