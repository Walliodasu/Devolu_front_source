import { ChangeDetectionStrategy, Component } from '@angular/core';

import { depuisApi } from '../../domain/montant';
import { BadgeArticle } from '../../ui/badge-article/badge-article';
import { Bouton } from '../../ui/bouton/bouton';
import { Carte } from '../../ui/carte/carte';
import { Champ } from '../../ui/champ/champ';
import { MentionsLegales } from '../../ui/mentions-legales/mentions-legales';
import { MontantPipe } from '../../ui/montant.pipe';
import { QuotePartPipe } from '../../ui/quote-part.pipe';
import { Tableau } from '../../ui/tableau/tableau';

/**
 * Route interne (`/atelier`, jamais liée depuis la navigation publique) qui rassemble tous les
 * primitifs du design system sur un seul écran — tient lieu de Storybook sans en ajouter la
 * dépendance (voir `.claude/TODO.md`, F1). Les valeurs ci-dessous sont des exemples fixes, jamais
 * connectées à l'API.
 */
@Component({
  selector: 'dv-atelier',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BadgeArticle,
    Bouton,
    Carte,
    Champ,
    MentionsLegales,
    MontantPipe,
    QuotePartPipe,
    Tableau,
  ],
  templateUrl: './atelier.html',
})
export class Atelier {
  protected readonly montantExemple = depuisApi('31388.70');
}
