import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface LienNavigation {
  readonly chemin: string;
  readonly libelle: string;
}

/**
 * La coquille applicative : identité du produit, navigation, pied de page.
 *
 * Elle ne fixe **aucune** largeur de contenu : chaque écran choisit la sienne (la saisie a besoin
 * de place pour le formulaire *et* l'arbre, la conversation se lit mieux dans une colonne
 * étroite). Une largeur imposée ici s'appliquait à tous — et la saisie tenait dans 896 px sur un
 * écran de 1 440, constaté à la première capture d'écran réelle.
 *
 * L'onglet actif se signale par `aria-current="page"` (posé par `RouterLinkActive`) et se stylise
 * par la variante `aria-[current=page]:`. Une classe basculée par `routerLinkActive` ne suffisait
 * pas : elle entrait en concurrence avec `border-transparent` sur la même propriété, et c'est
 * l'ordre d'émission du CSS — pas l'ordre des classes — qui tranchait, en faveur de la mauvaise.
 * L'onglet actif était invisible sur tous les écrans.
 *
 * L'atelier du design system n'est plus dans la navigation principale : c'est un outil de
 * développement, pas une destination pour quelqu'un qui simule une succession. Il reste
 * accessible depuis le pied de page.
 */
@Component({
  selector: 'dv-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: { class: 'flex min-h-dvh flex-col' },
})
export class App {
  protected readonly liens: readonly LienNavigation[] = [
    { chemin: '/cas', libelle: 'Décrire le cas' },
    { chemin: '/resultat', libelle: 'Résultat' },
    { chemin: '/conversation', libelle: 'Conversation guidée' },
  ];
}
