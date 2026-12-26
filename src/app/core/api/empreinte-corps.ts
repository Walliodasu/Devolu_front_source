import { HttpInterceptorFn } from '@angular/common/http';
import { from, switchMap } from 'rxjs';

/**
 * Empreinte SHA-256 du corps, exigée par AWS sur toute requête POST en production.
 *
 * L'API n'est pas joignable directement : CloudFront signe chaque requête avant de la transmettre
 * à Lambda (dépôt `Devolu_infra`, `services/site.tf`). Cette signature couvre le corps, mais
 * CloudFront ne le lit pas : c'est au navigateur d'en fournir l'empreinte. Sans elle, Lambda
 * répond 403.
 *
 * Désactivé en développement (`environment.empreinteCorps`) : l'appel y est inter-origines, et le
 * backend n'autorise que l'en-tête `Content-Type`.
 */
export const EN_TETE_EMPREINTE = 'x-amz-content-sha256';

export async function empreinteSha256(corps: string): Promise<string> {
  const octets = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(corps));
  return Array.from(new Uint8Array(octets), (octet) => octet.toString(16).padStart(2, '0')).join(
    '',
  );
}

export const empreinteCorpsInterceptor: HttpInterceptorFn = (requete, suivant) => {
  // `serializeBody()` rend exactement le texte qu'Angular enverra, donc celui qu'AWS vérifiera.
  const corps = requete.serializeBody();
  if (typeof corps !== 'string') return suivant(requete);
  return from(empreinteSha256(corps)).pipe(
    switchMap((empreinte) =>
      suivant(requete.clone({ setHeaders: { [EN_TETE_EMPREINTE]: empreinte } })),
    ),
  );
};
