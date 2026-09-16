import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { NomPipe } from '../../../core/annuaire/nom.pipe';
import { Bouton } from '../../../ui/bouton/bouton';
import { Carte } from '../../../ui/carte/carte';
import { CasStore } from '../cas.store';
import { RegimeMatrimonial } from '../cas.types';

/**
 * Les trois types de liens familiaux du schéma (`liens_enfant`, `liens_conjoint`, `liens_pacs`) :
 * chaque sélecteur ne propose jamais que des `ref` déjà présentes dans `CasStore.personnes()` —
 * une référence pendante est donc structurellement impossible depuis cet écran, sans qu'il soit
 * besoin d'une validation a posteriori qui dupliquerait cette garantie.
 */
@Component({
  selector: 'dv-lien-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Bouton, Carte, FormsModule, NomPipe],
  templateUrl: './lien-form.html',
})
export class LienForm {
  protected readonly cas = inject(CasStore);

  protected readonly enfantChoisi = signal<string>('');
  protected readonly parentChoisi = signal<string>('');
  protected readonly epouxAChoisi = signal<string>('');
  protected readonly epouxBChoisi = signal<string>('');
  protected readonly regimeChoisi = signal<RegimeMatrimonial>('communaute_reduite_acquets');
  protected readonly partenaireAChoisi = signal<string>('');
  protected readonly partenaireBChoisi = signal<string>('');

  protected ajouterLienEnfant(): void {
    if (this.enfantChoisi() && this.parentChoisi()) {
      this.cas.ajouterLienEnfant(this.enfantChoisi(), this.parentChoisi());
      this.enfantChoisi.set('');
      this.parentChoisi.set('');
    }
  }

  protected ajouterLienConjoint(): void {
    if (this.epouxAChoisi() && this.epouxBChoisi() && this.epouxAChoisi() !== this.epouxBChoisi()) {
      this.cas.ajouterLienConjoint(this.epouxAChoisi(), this.epouxBChoisi(), this.regimeChoisi());
      this.epouxAChoisi.set('');
      this.epouxBChoisi.set('');
    }
  }

  protected ajouterLienPacs(): void {
    if (
      this.partenaireAChoisi() &&
      this.partenaireBChoisi() &&
      this.partenaireAChoisi() !== this.partenaireBChoisi()
    ) {
      this.cas.ajouterLienPacs(this.partenaireAChoisi(), this.partenaireBChoisi());
      this.partenaireAChoisi.set('');
      this.partenaireBChoisi.set('');
    }
  }
}
