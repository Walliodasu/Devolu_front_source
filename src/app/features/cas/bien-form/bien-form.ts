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

/** L'inverse, pour ce que l'utilisateur tape : « 350 000 », « 350 000 € », « 1.000.000 » (points
 * de milliers), « 12,5 » → la chaîne décimale envoyée à l'API (« 350000 », « 1000000 », « 12.5 »).
 * `null` pour tout le reste (« abc », « -5000 », « 1.5.2 », vide) : jamais réinterprété en
 * silence — la saisie reste affichée telle quelle, avec un message, et bloque le calcul. */
export function interpreterMontant(saisie: string): string | null {
  const brut = saisie.replace(ESPACES, '').replace(/€$/, '');
  // « 1.000.000 » et « 1.000,50 » : points de milliers, virgule décimale (écriture française).
  const sansPointsDeMilliers = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(brut)
    ? brut.replace(/\./g, '')
    : brut;
  const decimal = sansPointsDeMilliers.replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(decimal) ? decimal : null;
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

  readonly ref = input.required<string>();

  protected readonly bien = computed(() => this.cas.biens().find((b) => b.ref === this.ref()));
  protected readonly aUnDemembrement = computed(() => this.bien()?.demembrement != null);

  /** La valeur telle qu'affichée : groupée par milliers si elle est valide, telle que saisie
   * sinon — pour que l'utilisateur voie ce qu'il a tapé à côté du message d'erreur. */
  protected readonly valeurAffichee = computed(() => {
    const valeur = String(this.bien()?.valeur_pleine_propriete ?? '');
    return interpreterMontant(valeur) === null ? valeur : grouperMilliers(valeur);
  });

  protected readonly erreurValeur = computed(() =>
    interpreterMontant(String(this.bien()?.valeur_pleine_propriete ?? '')) === null
      ? 'Indiquez un montant en euros, par exemple 350 000.'
      : null,
  );

  protected surChangementProprietaire(proprietaire: string): void {
    this.cas.majBien(this.ref(), { proprietaire });
  }

  protected surChangementValeur(champ: HTMLInputElement): void {
    const valeur = champ.value;
    this.cas.majBien(this.ref(), {
      valeur_pleine_propriete: interpreterMontant(valeur) ?? valeur.trim(),
    });
    // Réécrit le champ même si la valeur stockée n'a pas changé (« 1.000.000 » saisi sur un bien
    // qui valait déjà 1000000) : `[value]` n'est réappliqué que sur un changement de signal.
    champ.value = this.valeurAffichee();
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
