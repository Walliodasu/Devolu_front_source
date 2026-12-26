import {
  ApplicationConfig,
  ErrorHandler,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';

import { environment } from '../environments/environment';
import { empreinteCorpsInterceptor } from './core/api/empreinte-corps';
import { problemeInterceptor } from './core/api/probleme.interceptor';
import { JournalErreurs } from './core/journal/journal-erreurs';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    ...(environment.production ? [{ provide: ErrorHandler, useClass: JournalErreurs }] : []),
    // `ng new --zoneless` (v21) n'installe plus zone.js mais n'ajoute pas non plus ce provider
    // explicite dans le squelette généré — sans lui, la stratégie de détection de changement
    // n'est jamais réellement configurée. Ajouté ici plutôt que supposé implicite.
    provideZonelessChangeDetection(),
    provideRouter(routes),
    provideHttpClient(
      withInterceptors([
        problemeInterceptor,
        ...(environment.empreinteCorps ? [empreinteCorpsInterceptor] : []),
      ]),
    ),
  ],
};
