import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import localeSl from '@angular/common/locales/sl';
import {
  ApplicationConfig,
  LOCALE_ID,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { napakePrestreznik } from './jedro/napake';
import { Nastavitve } from './jedro/nastavitve';
import { poskusniPrestreznik } from './poskusno/prestreznik';

registerLocaleData(localeSl);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    // Vrstni red je pomemben: napake prevede zunanji, poskusni strežnik odgovarja notranji.
    provideHttpClient(withInterceptors([napakePrestreznik, poskusniPrestreznik])),
    provideAppInitializer(() => inject(Nastavitve).nalozi()),
    { provide: LOCALE_ID, useValue: 'sl' },
  ],
};
