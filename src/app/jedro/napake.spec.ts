import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NapakaApi, napakePrestreznik } from './napake';

describe('prestreznik napak', () => {
  let http: HttpClient;
  let streznik: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([napakePrestreznik])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    streznik = TestBed.inject(HttpTestingController);
  });
  afterEach(() => streznik.verify());

  const napaka = (url: string, telo: string | object, status: number, moznosti: object = {}) => {
    let ujeta: unknown;
    http.get(url, moznosti).subscribe({ error: (e) => (ujeta = e) });
    streznik.expectOne(url).flush(telo, { status, statusText: 'Napaka' });
    return ujeta as NapakaApi;
  };

  it('prebere Problem Details in napake polj', () => {
    const e = napaka(
      '/api/obmocja/v1/obmocja',
      {
        type: 'about:blank',
        title: 'Neveljavni podatki',
        status: 422,
        detail: 'Vpiši ime.',
        errors: [{ pointer: '#/ime', detail: 'Vpiši ime.' }],
      },
      422,
    );
    expect(e).toBeInstanceOf(NapakaApi);
    expect(e).toMatchObject({
      status: 422,
      naslov: 'Neveljavni podatki',
      opis: 'Vpiši ime.',
      storitev: 'obmocja',
    });
    expect(e.zaPolje('#/ime')).toBe('Vpiši ime.');
    expect(e.zaPolje('#/lik')).toBeNull();
  });

  it('Problem Details prebere tudi, ko pričakujemo besedilo CSV', () => {
    const e = napaka(
      '/api/izvozi/v1/datoteke',
      JSON.stringify({ type: 'about:blank', title: 'Neveljavni podatki', status: 422 }),
      422,
      { responseType: 'text' },
    );
    expect(e.naslov).toBe('Neveljavni podatki');
  });

  it('pove, katera storitev ne odgovarja', () => {
    const e = napaka('/api/prikljucki/v1/uvozi', '<html>502 Bad Gateway</html>', 502, {
      responseType: 'text',
    });
    expect(e.naslov).toBe('Storitev prikljucki ne odgovarja');
  });
});
