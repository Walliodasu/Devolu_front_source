import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

import { depuisApi } from '../../domain/montant';
import { BadgeArticle } from '../../ui/badge-article/badge-article';
import { Bascule } from '../../ui/bascule/bascule';
import { Bouton } from '../../ui/bouton/bouton';
import { Carte } from '../../ui/carte/carte';
import { Champ } from '../../ui/champ/champ';
import { MentionsLegales } from '../../ui/mentions-legales/mentions-legales';
import { MontantPipe } from '../../ui/montant.pipe';
import { QuotePartPipe } from '../../ui/quote-part.pipe';
import { OptionSegment, Segment } from '../../ui/segment/segment';
import { Section } from '../../ui/section/section';
import { Tableau } from '../../ui/tableau/tableau';
import { Vide } from '../../ui/vide/vide';

/**
 * Route interne (`/atelier`) qui rassemble tous les primitifs du design system sur un seul écran —
 * tient lieu de Storybook sans en ajouter la dépendance (voir `.claude/TODO.md`, F1). C'est aussi
 * le seul endroit où l'on voit d'un coup d'œil qu'une variante de bouton, un état d'erreur ou un
 * état vide se tiennent bien ensemble, dans les deux thèmes.
 *
 * Les états interactifs sont portés par de vrais signaux plutôt que figés : une vitrine où l'on ne
 * peut pas actionner une bascule ne montre pas la moitié de ce qu'il faut vérifier. Ces valeurs
 * sont des exemples locaux, jamais connectées à l'API.
 */
@Component({
  selector: 'dv-atelier',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BadgeArticle,
    Bascule,
    Bouton,
    Carte,
    Champ,
    MentionsLegales,
    MontantPipe,
    QuotePartPipe,
    Section,
    Segment,
    Tableau,
    Vide,
  ],
  templateUrl: './atelier.html',
})
export class Atelier {
  protected readonly montantExemple = depuisApi('31388.70');
  protected readonly montantAutre = depuisApi('109250');

  protected readonly optionsSituation: readonly OptionSegment[] = [
    { valeur: 'marie', libelle: 'Marié' },
    { valeur: 'pacse', libelle: 'Pacsé' },
    { valeur: 'celibataire', libelle: 'Célibataire' },
  ];
  protected readonly optionsDroit: readonly OptionSegment[] = [
    { valeur: 'pleine_propriete', libelle: 'Pleine propriété' },
    { valeur: 'usufruit', libelle: 'Usufruit' },
    { valeur: 'nue_propriete', libelle: 'Nue-propriété' },
  ];

  protected readonly situation = signal('marie');
  protected readonly droit = signal('pleine_propriete');
  protected readonly marie = signal(true);
  protected readonly donation = signal(false);
  protected readonly nu = signal(false);
}
