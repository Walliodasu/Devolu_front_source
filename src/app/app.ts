import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/**
 * Navigation minimale entre les écrans du POC — sans elle, `/` (et tout écran) ne laisse aucun
 * moyen d'atteindre les autres routes autrement qu'en tapant l'URL à la main (constaté : page
 * blanche perçue comme un bug alors que `/` ne correspondait simplement à aucune route avant
 * l'ajout de la redirection dans `app.routes.ts`).
 */
@Component({
  selector: 'dv-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {}
