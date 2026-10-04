import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { PrenomPipe } from '../prenom.pipe';
import { Bascule } from '../../../ui/bascule/bascule';
import { Bouton } from '../../../ui/bouton/bouton';
import { Champ } from '../../../ui/champ/champ';
import { Segment } from '../../../ui/segment/segment';
import { CasStore } from '../cas.store';
import { RoleDefunt } from '../cas.types';

const OPTIONS_NATURE = [
  { valeur: 'propre', libelle: 'Bien propre' },
  { valeur: 'commun', libelle: 'Bien commun' },
] as const;

const OPTIONS_ROLE = [
  { valeur: 'nu_proprietaire', libelle: 'Le défunt était nu-propriétaire' },
  { valeur: 'usufruitier', libelle: 'Le défunt était usufruitier' },
] as const;

// Séparateurs écrits par code : une espace fine littérale est invisible à la relecture.
const ESPACE_FINE = String.fromCharCode(0x202f);
const ESPACES = new RegExp(`[\\s${String.fromCharCode(0xa0)}${ESPACE_FINE}]`, 'g');

/** « 800000 » → « 800 000 » (espace fine insécable) : présentation de la saisie seulement — la
 * chaîne envoyée à l'API reste la valeur brute, jamais recalculée côté navigateur. */
export function grouperMilliers(valeur: string | number): string {
  const [entier, decimales] = String(valeur).split('.');
  const groupe = entier.replace(/\B(?=(\d{3})+(?!\d))/g, ESPACE_FINE);
  return decimales ? `${groupe},${decimales}` : groupe;
}

/** L'inverse, pour ce que l'utilisateur tape : espaces retirées, virgule décimale en point. */
export function normaliserSaisie(saisie: string): string {
  return saisie.replace(ESPACES, '').replace(',', '.');
}

/**
 * Une ligne « bien », avec son démembrement optionnel. Le démembrement n'existe que si l'un des
 * trois rôles est choisi — `definirDemembrement(ref, null)` retire l'objet entier plutôt que de
 * laisser un `Demembrement` à moitié rempli, pour rester conforme au schéma à tout moment (jamais
 * un état intermédiaire que l'API rejetterait).
 */
@Component({
  selector: 'dv-bien-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Bascule, Bouton, Champ, FormsModule, PrenomPipe, Segment],
  templateUrl: './bien-form.html',
})
export class BienForm {
  protected readonly cas = inject(CasStore);
  protected readonly optionsNature = OPTIONS_NATURE;
  protected readonly optionsRole = OPTIONS_ROLE;
  protected readonly grouperMilliers = grouperMilliers;

  readonly ref = input.required<string>();

  protected readonly bien = computed(() => this.cas.biens().find((b) => b.ref === this.ref()));
  protected readonly aUnDemembrement = computed(() => this.bien()?.demembrement != null);

  protected surChangementProprietaire(proprietaire: string): void {
    this.cas.majBien(this.ref(), { proprietaire });
  }

  protected surChangementValeur(valeur: string): void {
    this.cas.majBien(this.ref(), { valeur_pleine_propriete: normaliserSaisie(valeur) });
  }

  protected surChangementNature(nature: string): void {
    this.cas.majBien(this.ref(), { propre_ou_commun: nature as 'propre' | 'commun' });
  }

  protected activerDemembrement(actif: boolean): void {
    this.cas.definirDemembrement(
      this.ref(),
      actif ? { role_defunt: 'nu_proprietaire', tiers_ref: null, age_usufruitier: null } : null,
    );
  }

  protected surChangementRoleDefunt(role: string): void {
    const demembrement = this.bien()?.demembrement;
    if (demembrement) {
      this.cas.definirDemembrement(this.ref(), {
        ...demembrement,
        role_defunt: role as RoleDefunt,
      });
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
