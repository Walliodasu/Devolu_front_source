import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { NomPipe } from '../../core/annuaire/nom.pipe';
import { Bouton } from '../../ui/bouton/bouton';
import { Carte } from '../../ui/carte/carte';
import { Champ } from '../../ui/champ/champ';
import { ArbreFamilial } from './arbre/arbre-familial';
import { BienForm } from './bien-form/bien-form';
import { CasStore } from './cas.store';
import { OptionConjoint } from './cas.types';
import { LienForm } from './lien-form/lien-form';
import { PersonneForm } from './personne-form/personne-form';
import { TransfertForm } from './transfert-form/transfert-form';

/**
 * Page de saisie du cas (F3) : assemble un `SimulationRequest` complet dans `CasStore`, sans
 * connaître elle-même la moindre règle de calcul — la validation ici ne porte que sur la forme
 * (une `ref` choisie existe toujours dans `personnes`), jamais sur le fond fiscal ou civil.
 *
 * Pas d'`output()` de soumission : `CasStore` est `providedIn: 'root'`, donc l'écran F4 (pas
 * encore construit) n'aura qu'à injecter le même store et lire `requete()` — la manière dont
 * `AnnuaireStore` sert déjà de canal entre F2 et cet écran.
 */
@Component({
  selector: 'dv-cas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ArbreFamilial,
    BienForm,
    Bouton,
    Carte,
    Champ,
    FormsModule,
    LienForm,
    NomPipe,
    PersonneForm,
    TransfertForm,
  ],
  templateUrl: './cas.html',
})
export class Cas {
  protected readonly cas = inject(CasStore);

  protected ajouterPersonne(): void {
    this.cas.ajouterPersonne();
  }

  protected ajouterBien(): void {
    const [premiere] = this.cas.personnes();
    if (premiere) {
      this.cas.ajouterBien(premiere.ref);
    }
  }

  protected surChangementDefunt(ref: string): void {
    this.cas.definirDefunt(ref || null);
  }

  protected surChangementAsOf(asOf: string): void {
    this.cas.definirAsOf(asOf);
  }

  protected surChangementOptionConjoint(option: OptionConjoint): void {
    this.cas.definirOptionConjoint(option);
  }
}
