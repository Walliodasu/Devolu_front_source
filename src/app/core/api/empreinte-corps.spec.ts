import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { EN_TETE_EMPREINTE, empreinteCorpsInterceptor, empreinteSha256 } from './empreinte-corps';
import { ConversationApi, ConversationRequest } from './sse-conversation';

describe('empreinte du corps (signature CloudFront vers Lambda)', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([empreinteCorpsInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    vi.unstubAllGlobals();
    environment.empreinteCorps = false;
  });

  it('calcule un SHA-256 en hexadécimal (vecteur de test du NIST)', async () => {
    expect(await empreinteSha256('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('un POST HttpClient porte l’empreinte du texte réellement envoyé, accents compris', async () => {
    http.post('/v1/simulation', { libelle: 'décès' }).subscribe();
    const requete = await vi.waitFor(() => httpMock.expectOne('/v1/simulation'));

    expect(requete.request.headers.get(EN_TETE_EMPREINTE)).toBe(
      await empreinteSha256('{"libelle":"décès"}'),
    );
    requete.flush({});
  });

  it('un GET n’en porte pas', () => {
    http.get('/v1/referentiel/regles').subscribe();
    const requete = httpMock.expectOne('/v1/referentiel/regles');

    expect(requete.request.headers.has(EN_TETE_EMPREINTE)).toBe(false);
    requete.flush({});
  });

  it.each([true, false])('la conversation (fetch) suit le réglage : %s', async (active) => {
    environment.empreinteCorps = active;
    const mockFetch = vi.fn().mockReturnValue(new Promise<Response>(() => undefined));
    vi.stubGlobal('fetch', mockFetch);

    TestBed.inject(ConversationApi)
      .ouvrir({ defunt: 'paul' } as ConversationRequest)
      .subscribe();
    await vi.waitFor(() => expect(mockFetch).toHaveBeenCalled());

    const init = mockFetch.mock.calls[0][1] as RequestInit;
    const empreinte = (init.headers as Record<string, string>)[EN_TETE_EMPREINTE];
    expect(empreinte).toBe(active ? await empreinteSha256(init.body as string) : undefined);
  });
});
