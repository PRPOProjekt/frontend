import {
  HttpErrorResponse,
  HttpHeaders,
  HttpInterceptorFn,
  HttpResponse,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { from, of, switchMap, throwError, timer } from 'rxjs';
import { Nastavitve } from '../jedro/nastavitve';
import { API, storitevIzNaslova } from '../jedro/storitve';
import type { PoskusniStreznik } from './streznik';

let streznik: Promise<PoskusniStreznik> | null = null;

/**
 * Zahteve za storitve, ki so v config.json označene kot poskusne, odgovori strežnik v brskalniku.
 * Koda in podatki se naložijo šele ob prvi taki zahtevi, zato v produkciji ne povečajo aplikacije.
 */
export const poskusniPrestreznik: HttpInterceptorFn = (zahteva, naprej) => {
  const storitev = storitevIzNaslova(zahteva.url);
  if (!storitev || !inject(Nastavitve).vrednosti().poskusno[storitev]) return naprej(zahteva);

  streznik ??= import('./streznik').then((m) => new m.PoskusniStreznik());
  const pot = zahteva.url.slice(zahteva.url.indexOf(API[storitev]) + API[storitev].length);
  return from(streznik).pipe(
    switchMap((s) =>
      timer(180).pipe(switchMap(() => of(s.obdelaj(storitev, zahteva.method, pot, zahteva.body)))),
    ),
    switchMap(({ status, telo, glave }) => {
      const headers = new HttpHeaders(glave ?? {});
      return status < 400
        ? of(new HttpResponse({ status, body: structuredClone(telo), headers, url: zahteva.url }))
        : throwError(
            () => new HttpErrorResponse({ status, error: telo, headers, url: zahteva.url }),
          );
    }),
  );
};
