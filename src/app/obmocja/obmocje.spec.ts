import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { NaslovObmocja, Obmocje as ObmocjeDto } from '../api/obmocja';
import { napakePrestreznik } from '../jedro/napake';
import { StanjeKarte } from '../jedro/stanje-karte';
import { Obmocje } from './obmocje';

const OSNOVA = '/api/obmocja/v1/obmocja/o-1';
const OBMOCJE: ObmocjeDto = {
  id: 'o-1',
  ime: 'Center',
  lik: { tip: 'KROG', sredisce: { lat: 46.2, lon: 15.4 }, polmer: 100 },
  povrsina: 31416,
  steviloNaslovov: 2,
  steviloIzbranih: 2,
  ustvarjeno: '2026-12-24T18:00:00Z',
};
const naslov = (id: string, delno: Partial<NaslovObmocja>): NaslovObmocja => ({
  id,
  naselje: 'Šentjur',
  ulica: 'Mestni trg',
  stevilka: 1,
  dodatek: null,
  postnaStevilka: '3230',
  posta: 'Šentjur',
  lat: 46.2,
  lon: 15.4,
  stanovanja: [],
  tehnologija: 'TM: COAX',
  akos: null,
  izbran: true,
  ...delno,
});

describe('Obmocje', () => {
  let fixture: ComponentFixture<Obmocje>;
  let http: HttpTestingController;
  const besedilo = () => (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');
  const gumb = (oznaka: string) =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      `button[aria-label="${oznaka}"]`,
    )!;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([napakePrestreznik])),
        provideHttpClientTesting(),
      ],
    });
    fixture = TestBed.createComponent(Obmocje);
    fixture.componentRef.setInput('id', 'o-1');
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });
  afterEach(() => http.verify());

  const nalozi = async (naslovi: NaslovObmocja[]) => {
    http.expectOne(OSNOVA).flush(OBMOCJE);
    http.expectOne(`${OSNOVA}/naslovi`).flush(naslovi);
    await fixture.whenStable();
  };

  it('naslove razdeli po ulicah in jih pošlje zemljevidu', async () => {
    await nalozi([
      naslov('a', { stanovanja: [1, 2, 3] }),
      naslov('b', { ulica: null, stevilka: 7 }),
    ]);
    const ulice = [...(fixture.nativeElement as HTMLElement).querySelectorAll('h2')].map((h) =>
      h.textContent!.trim().replace(/\s+/g, ' '),
    );
    expect(ulice).toEqual(['Mestni trg 1', 'Šentjur 1']);
    expect(besedilo()).toContain('2 naslova, od tega 1 blok');
    expect(TestBed.inject(StanjeKarte).naslovi().length).toBe(2);
  });

  it('odstranjen naslov takoj prečrta in izbor shrani', async () => {
    await nalozi([naslov('a', {}), naslov('b', { stevilka: 2 })]);
    gumb('Odstrani Mestni trg 2').click();
    await fixture.whenStable();
    expect(besedilo()).toContain('1 naslov, od tega 0 blokov. Odstranjenih: 1.');
    const zahteva = http.expectOne(`${OSNOVA}/naslovi/b`);
    expect(zahteva.request.method).toBe('PATCH');
    expect(zahteva.request.body).toEqual({ izbran: false });
    zahteva.flush(naslov('b', { stevilka: 2, izbran: false }));
    await fixture.whenStable();
    expect(gumb('Vrni Mestni trg 2')).toBeTruthy();
  });

  it('ob napaki storitve naslov vrne v izbor in pove, kaj je narobe', async () => {
    await nalozi([naslov('a', {})]);
    gumb('Odstrani Mestni trg 1').click();
    http.expectOne(`${OSNOVA}/naslovi/a`).flush('', { status: 502, statusText: 'Bad Gateway' });
    await fixture.whenStable();
    expect(gumb('Odstrani Mestni trg 1')).toBeTruthy();
    expect(besedilo()).toContain('Storitev obmocja ne odgovarja');
  });

  it('prazno območje ponudi novo risanje', async () => {
    await nalozi([]);
    expect(besedilo()).toContain('V tem območju ni naslovov.');
  });
});
