import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import type { NapakaPolja, Problem } from '../api/obmocja';
import { Storitev, storitevIzNaslova } from './storitve';

/** Ena oblika napake za ves frontend. Nastane iz Problem Details (RFC 9457). */
export class NapakaApi extends Error {
  constructor(
    readonly status: number,
    readonly naslov: string,
    readonly opis: string,
    readonly polja: NapakaPolja[] = [],
    readonly storitev: Storitev | null = null,
  ) {
    super(opis || naslov);
    this.name = 'NapakaApi';
  }

  /** Sporočilo za polje obrazca, na primer '#/ime'. */
  zaPolje(kazalec: string): string | null {
    return this.polja.find((p) => p.pointer === kazalec)?.detail ?? null;
  }
}

export function vNapakoApi(e: HttpErrorResponse, url: string): NapakaApi {
  const storitev = storitevIzNaslova(url);
  const problem = preberiProblem(e.error);
  if (problem) {
    return new NapakaApi(
      e.status,
      problem.title,
      problem.detail ?? '',
      problem.errors ?? [],
      storitev,
    );
  }
  // Brez telesa Problem Details odgovori posrednik: storitev ne teče ali je preobremenjena.
  if (
    e.status === 0 ||
    e.status === 500 ||
    e.status === 502 ||
    e.status === 503 ||
    e.status === 504
  ) {
    return new NapakaApi(
      e.status,
      `Storitev ${storitev ?? ''} ne odgovarja`.replace('  ', ' '),
      'Počakaj nekaj sekund in poskusi znova.',
      [],
      storitev,
    );
  }
  if (e.status === 404) {
    return new NapakaApi(404, 'Tega ni več', 'Vir ne obstaja ali je bil izbrisan.', [], storitev);
  }
  return new NapakaApi(e.status, 'Zahteva ni uspela', `Koda ${e.status}.`, [], storitev);
}

function preberiProblem(telo: unknown): Problem | null {
  let vrednost = telo;
  // Pri odgovoru, ki ga beremo kot besedilo (CSV), pride tudi napaka kot besedilo.
  if (typeof vrednost === 'string') {
    try {
      vrednost = JSON.parse(vrednost);
    } catch {
      return null;
    }
  }
  const p = vrednost as Problem | null;
  return p && typeof p === 'object' && typeof p.title === 'string' ? p : null;
}

export const napakePrestreznik: HttpInterceptorFn = (zahteva, naprej) =>
  naprej(zahteva).pipe(
    catchError((e: unknown) =>
      throwError(() => (e instanceof HttpErrorResponse ? vNapakoApi(e, zahteva.url) : e)),
    ),
  );
