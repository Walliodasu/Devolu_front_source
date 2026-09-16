import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/**
 * La coquille applicative : identité du produit, les quatre destinations, le pied de page qui
 * rappelle ce que cet outil n'est pas.
 *
 * Elle cadre la page à une largeur de document (`max-w-4xl`) plutôt que de laisser le contenu
 * courir sur toute la largeur d'un écran large, mais ne pose **aucune marge intérieure verticale
 * ni horizontale sur le contenu** : chaque écran garde la sienne. C'est délibéré — les écrans de
 * `features/` se centrent et se marginent déjà eux-mêmes, et une marge ajoutée ici s'additionnerait
 * à la leur au lieu de la remplacer, au détriment de la largeur utile sur petit écran.
 *
 * Le lien d'évitement en tête de document n'est pas une coquetterie : la navigation est persistante
 * et précède le contenu de chaque page, donc sans lui un utilisateur au clavier retraverse quatre
 * onglets à chaque changement d'écran.
 */
@Component({
  selector: 'dv-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: { class: 'flex min-h-dvh flex-col' },
})
export class App {}
