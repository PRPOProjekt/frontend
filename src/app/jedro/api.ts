import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import type { GoogleTabela, NovIzvoz } from '../api/izvozi';
import type { Uvoz as UvozNaslovov } from '../api/naslovi';
import type { NaslovObmocja, NovoObmocje, Obmocje } from '../api/obmocja';
import type { Uvoz as UvozPrikljuckov } from '../api/prikljucki';
import { API } from './storitve';

/** Pisanje v storitve. Branje je v komponentah, z httpResource. */
@Service()
export class Api {
  private readonly http = inject(HttpClient);

  ustvariObmocje(novo: NovoObmocje) {
    return this.http.post<Obmocje>(`${API.obmocja}/obmocja`, novo);
  }
  izbrisiObmocje(id: string) {
    return this.http.delete<void>(`${API.obmocja}/obmocja/${id}`);
  }
  spremeniIzbor(obmocjeId: string, naslovId: string, izbran: boolean) {
    return this.http.patch<NaslovObmocja>(
      `${API.obmocja}/obmocja/${obmocjeId}/naslovi/${naslovId}`,
      { izbran },
    );
  }
  ustvariGoogleTabelo(zeton: string, izvoz: NovIzvoz) {
    return this.http.post<GoogleTabela>(`${API.izvozi}/google-tabele`, izvoz, {
      headers: { 'Google-Access-Token': zeton },
    });
  }
  pripraviCsv(izvoz: NovIzvoz) {
    return this.http.post(`${API.izvozi}/datoteke`, izvoz, {
      responseType: 'text',
      headers: { Accept: 'text/csv, application/problem+json' },
    });
  }
  zacniUvoz(storitev: 'naslovi' | 'prikljucki', obcina: string) {
    return this.http.post<UvozNaslovov | UvozPrikljuckov>(`${API[storitev]}/uvozi`, { obcina });
  }
}
