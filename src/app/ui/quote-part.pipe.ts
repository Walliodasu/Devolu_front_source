import { Pipe, PipeTransform } from '@angular/core';

/**
 * Une quote-part civile, telle que le backend la sérialise : une fraction exacte en texte
 * (`"3/8"`, jamais une valeur décimale — décision D4/ADR-004, voir `domain.values.QuotePart`
 * côté backend). Ce pipe n'en change jamais la valeur, seulement la présentation : `"3/8"` →
 * `"3⁄8"` (barre de fraction typographique, U+2044, plutôt que la barre oblique ASCII).
 */
@Pipe({ name: 'dvQuotePart' })
export class QuotePartPipe implements PipeTransform {
  transform(quotePart: string): string {
    const [numerateur, denominateur] = quotePart.split('/');
    if (numerateur === undefined || denominateur === undefined) {
      return quotePart;
    }
    return `${numerateur}⁄${denominateur}`;
  }
}
