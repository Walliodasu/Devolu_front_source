import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Un habillage cohérent pour un `<table>` natif projeté (`<thead>`/`<tbody>` restent écrits par
 * l'appelant — ce composant ne connaît jamais la forme des données, uniquement la présentation).
 * Les règles visuelles vivent dans `styles.css` (`.dv-tableau table/th/td`), pas en `::ng-deep`
 * ici : un `<table>` projeté par `<ng-content>` échappe à l'encapsulation de vues de toute façon,
 * `::ng-deep` n'y ajouterait rien qu'une dépréciation.
 *
 * `relative` : les libellés `sr-only` (position absolue) des montants projetés se plaçaient sinon
 * par rapport à la page, hors du conteneur défilant — la page débordait de 300 px à 390 px de
 * large (vérification indépendante).
 */
@Component({
  selector: 'dv-tableau',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dv-tableau relative overflow-x-auto">
      <ng-content />
    </div>
  `,
})
export class Tableau {}
